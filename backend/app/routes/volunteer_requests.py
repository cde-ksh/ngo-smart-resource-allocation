import base64
import json
import os
import shutil
import subprocess
import urllib.error
import urllib.request
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.requests import Requests
from app.models.volunteer_requests import VolunteerRequests
from app.models.volunteers import Volunteers
from app.schemas.volunteer_requests import (
    VolunteerRequestCreate,
    VolunteerRequestReview,
)
from app.utils.auth import require_role
from app.utils.events import broadcast_event

router = APIRouter(
    prefix="/volunteer-requests",
    tags=["Volunteer Requests"],
)

_UPLOADS_DIR = (
    "/tmp/uploads"
    if os.getenv("VERCEL")
    else os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "uploads",
    )
)
_MAX_MEDIA_BYTES = 100 * 1024 * 1024  # 100 MB
_CHUNK_SIZE = 1024 * 1024  # 1 MB

_ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
_ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v", ".mkv", ".ogv"}
_ALLOWED_AUDIO_EXTS = {".mp3", ".webm", ".wav", ".ogg", ".m4a", ".mp4"}


async def _stream_upload_to_disk(file: UploadFile, target_path: str, max_bytes: int) -> int:
    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    total = 0
    try:
        with open(target_path, "wb") as out:
            while True:
                chunk = await file.read(_CHUNK_SIZE)
                if not chunk:
                    break
                total += len(chunk)
                if total > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"File exceeds {max_bytes // (1024 * 1024)} MB limit",
                    )
                out.write(chunk)
    except Exception:
        if os.path.exists(target_path):
            os.remove(target_path)
        raise
    return total


def _parse_media(raw: str | None) -> list[dict]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _serialize(row: VolunteerRequests, volunteer_name: str | None = None) -> dict:
    return {
        "id": row.id,
        "volunteer_id": row.volunteer_id,
        "volunteer_name": volunteer_name,
        "request_type": row.request_type,
        "title": row.title,
        "description": row.description,
        "urgency": row.urgency,
        "district": row.district,
        "state": row.state,
        "address": row.address,
        "latitude": row.latitude,
        "longitude": row.longitude,
        "required_skills": row.required_skills,
        "items_needed": row.items_needed,
        "volunteers_needed": row.volunteers_needed,
        "media_urls": _parse_media(row.media_urls),
        "voice_audio_url": row.voice_audio_url,
        "voice_transcript": row.voice_transcript,
        "status": row.status,
        "reviewed_by_ngo_id": row.reviewed_by_ngo_id,
        "review_note": row.review_note,
        "created_at": row.created_at,
    }


@router.post("/upload-media")
async def upload_request_media(
    file: UploadFile = File(...),
    _user: dict = Depends(require_role("volunteer", "ngo")),
):
    original_name = file.filename or "upload"
    ext = os.path.splitext(original_name)[1].lower()
    ctype = (file.content_type or "").lower()

    if ext in _ALLOWED_IMAGE_EXTS or ctype.startswith("image/"):
        media_type = "image"
        save_ext = ext if ext in _ALLOWED_IMAGE_EXTS else ".jpg"
    elif ext in _ALLOWED_VIDEO_EXTS or ctype.startswith("video/"):
        media_type = "video"
        save_ext = ext if ext in _ALLOWED_VIDEO_EXTS else ".mp4"
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Please upload an image (JPG/PNG/WebP/GIF) or video (MP4/WebM/MOV).",
        )

    filename = f"vreq_{uuid.uuid4().hex}{save_ext}"
    target_path = os.path.join(_UPLOADS_DIR, filename)
    await _stream_upload_to_disk(file, target_path, _MAX_MEDIA_BYTES)

    return {
        "url": f"/uploads/{filename}",
        "type": media_type,
        "name": original_name,
    }


_MIME_BY_EXT = {
    ".mp3": "audio/mp3",
    ".webm": "audio/webm",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
}


from dotenv import load_dotenv

def _transcribe_audio_with_gemini(audio_path: str, mime_type: str, language: str = "en-IN") -> tuple[str | None, str | None]:
    """Transcribe audio via Gemini REST API using stdlib urllib (zero extra packages)."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        env_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            ".env",
        )
        load_dotenv(env_path, override=False)
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None, "GEMINI_API_KEY is not configured"

    with open(audio_path, "rb") as f:
        audio_b64 = base64.b64encode(f.read()).decode("ascii")

    lang_label = "Hindi" if language.lower().startswith("hi") else "English (India)"
    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": (
                            f"Transcribe the spoken audio accurately. Primary language hint: {lang_label} "
                            "(preserve mixed Hindi/English words naturally if spoken). "
                            "Return ONLY the transcript text with no labels or extra commentary."
                        )
                    },
                    {
                        "inline_data": {
                            "mime_type": mime_type,
                            "data": audio_b64,
                        }
                    },
                ]
            }
        ]
    }
    body = json.dumps(payload).encode("utf-8")

    last_err = None
    for model in ("gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            candidates = data.get("candidates") or []
            if candidates:
                parts = (candidates[0].get("content") or {}).get("parts") or []
                text = " ".join(p.get("text", "") for p in parts if p.get("text")).strip()
                if text:
                    return text, None
            last_err = "Empty transcription response"
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")[:240]
            last_err = f"Gemini HTTP {exc.code}: {err_body}"
        except Exception as exc:
            last_err = str(exc)

    return None, last_err


@router.post("/upload-audio")
async def upload_request_audio(
    file: UploadFile = File(...),
    language: str = Form("en-IN"),
    _user: dict = Depends(require_role("volunteer", "ngo")),
):
    original_name = file.filename or "voice.webm"
    ext = os.path.splitext(original_name)[1].lower()
    ctype = (file.content_type or "").lower()

    if ext not in _ALLOWED_AUDIO_EXTS and not ctype.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format. Please record or upload MP3, WebM, WAV, OGG, or M4A audio.",
        )

    save_ext = ext if ext in _ALLOWED_AUDIO_EXTS else ".webm"
    raw_filename = f"voice_{uuid.uuid4().hex}{save_ext}"
    raw_path = os.path.join(_UPLOADS_DIR, raw_filename)
    await _stream_upload_to_disk(file, raw_path, _MAX_MEDIA_BYTES)

    final_filename = raw_filename
    final_path = raw_path
    final_ext = save_ext

    # Convert to MP3 automatically when ffmpeg is installed
    if save_ext != ".mp3" and shutil.which("ffmpeg"):
        mp3_filename = f"voice_{uuid.uuid4().hex}.mp3"
        mp3_path = os.path.join(_UPLOADS_DIR, mp3_filename)
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", raw_path, "-codec:a", "libmp3lame", "-qscale:a", "4", mp3_path],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            os.remove(raw_path)
            final_filename = mp3_filename
            final_path = mp3_path
            final_ext = ".mp3"
        except Exception:
            if os.path.exists(mp3_path):
                os.remove(mp3_path)

    mime_type = _MIME_BY_EXT.get(final_ext, "audio/webm")
    transcript, transcribe_error = _transcribe_audio_with_gemini(
        final_path, mime_type=mime_type, language=language
    )

    return {
        "url": f"/uploads/{final_filename}",
        "format": final_ext.lstrip("."),
        "transcript": transcript,
        "transcribe_error": transcribe_error,
    }


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_volunteer_request(
    payload: VolunteerRequestCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("volunteer")),
):
    vol = db.query(Volunteers).filter(Volunteers.id == user.get("sub")).first()
    if not vol:
        raise HTTPException(status_code=404, detail="Volunteer not found")

    data = payload.model_dump()
    if (
        data["request_type"] == "requirement"
        and not (data.get("items_needed") or "").strip()
        and not (data.get("description") or "").strip()
        and not (data.get("voice_transcript") or "").strip()
    ):
        raise HTTPException(
            status_code=400,
            detail="Please describe the items/requirements needed (by typing or voice)",
        )

    item = VolunteerRequests(
        volunteer_id=vol.id,
        request_type=data["request_type"],
        title=data["title"].strip(),
        description=(data.get("description") or "").strip() or None,
        urgency=data.get("urgency") or None,
        district=(data.get("district") or "").strip() or None,
        state=(data.get("state") or "").strip() or None,
        address=(data.get("address") or "").strip() or None,
        latitude=data.get("latitude"),
        longitude=data.get("longitude"),
        required_skills=(data.get("required_skills") or "").strip() or None,
        items_needed=(data.get("items_needed") or "").strip() or None,
        volunteers_needed=data.get("volunteers_needed"),
        media_urls=json.dumps(data["media_urls"]) if data.get("media_urls") else None,
        voice_audio_url=(data.get("voice_audio_url") or "").strip() or None,
        voice_transcript=(data.get("voice_transcript") or "").strip() or None,
        status="pending",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    return _serialize(item, volunteer_name=vol.name)


@router.get("/")
def list_volunteer_requests(
    status_filter: str | None = None,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("volunteer", "ngo")),
):
    query = db.query(VolunteerRequests)
    # Volunteers see their own submissions; ALL NGOs see ALL volunteer requests
    if user.get("role") == "volunteer":
        query = query.filter(VolunteerRequests.volunteer_id == user.get("sub"))
    if status_filter in ("pending", "approved", "rejected"):
        query = query.filter(VolunteerRequests.status == status_filter)

    rows = query.order_by(VolunteerRequests.created_at.desc(), VolunteerRequests.id.desc()).all()
    vol_ids = {r.volunteer_id for r in rows}
    names_by_id = {}
    if vol_ids:
        for vid, vname in (
            db.query(Volunteers.id, Volunteers.name)
            .filter(Volunteers.id.in_(vol_ids))
            .all()
        ):
            names_by_id[vid] = vname

    return [_serialize(r, volunteer_name=names_by_id.get(r.volunteer_id)) for r in rows]


@router.patch("/{request_id}/review")
def review_volunteer_request(
    request_id: int,
    payload: VolunteerRequestReview,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    item = db.query(VolunteerRequests).filter(VolunteerRequests.id == request_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Volunteer request not found")

    item.status = payload.status
    item.reviewed_by_ngo_id = user.get("sub")
    item.review_note = (payload.review_note or "").strip() or None

    promoted_mission_id = None
    if payload.status == "approved" and payload.promote_to_mission:
        mission = Requests(
            title=item.title,
            description=(
                item.description
                or item.voice_transcript
                or item.items_needed
                or "Proposed by field volunteer"
            ),
            district=item.district,
            state=item.state,
            address=item.address,
            latitude=item.latitude,
            longitude=item.longitude,
            urgency=item.urgency or "medium",
            required_skills=item.required_skills,
            volunteers_required=item.volunteers_needed or 1,
            status="pending",
            is_fulfilled=False,
            ngo_id=user.get("sub"),
        )
        db.add(mission)
        db.flush()
        promoted_mission_id = mission.id

    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    vol = db.query(Volunteers).filter(Volunteers.id == item.volunteer_id).first()
    result = _serialize(item, volunteer_name=vol.name if vol else None)
    if promoted_mission_id is not None:
        result["promoted_mission_id"] = promoted_mission_id
    return result


@router.delete("/{request_id}")
def delete_volunteer_request(
    request_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("volunteer")),
):
    item = db.query(VolunteerRequests).filter(VolunteerRequests.id == request_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Volunteer request not found")
    if item.volunteer_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only withdraw your own requests",
        )
    if item.status != "pending":
        raise HTTPException(
            status_code=400,
            detail="Only pending requests can be withdrawn",
        )
    db.delete(item)
    db.commit()
    broadcast_event("missions_updated")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
