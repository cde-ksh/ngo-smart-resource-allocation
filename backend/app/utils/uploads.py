import os
import uuid
from fastapi import HTTPException, UploadFile, status

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 50 * 1024 * 1024
CHUNK_SIZE = 1024 * 1024  # 1 MB chunks
UPLOADS_DIR = (
    "/tmp/uploads"
    if os.getenv("VERCEL")
    else os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "uploads",
    )
)


def _matches_image_magic(header: bytes, ext: str) -> bool:
    if ext in {".jpg", ".jpeg"}:
        return header.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP"
    return False


async def save_validated_image(file: UploadFile, prefix: str = "") -> str:
    """
    Validate extension + magic bytes and stream to disk in 1 MB chunks
    up to MAX_IMAGE_BYTES (50 MB). Returns the public /uploads/... URL.
    """
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed: JPG, JPEG, PNG, WEBP.",
        )

    os.makedirs(UPLOADS_DIR, exist_ok=True)
    name_prefix = f"{prefix}-" if prefix else ""
    filename = f"{name_prefix}{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOADS_DIR, filename)

    total = 0
    header = b""
    try:
        with open(filepath, "wb") as out:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break
                if total == 0:
                    header = chunk[:16]
                    if not _matches_image_magic(header, ext):
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail="File contents do not match the declared image format.",
                        )
                total += len(chunk)
                if total > MAX_IMAGE_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Image must be 50 MB or smaller.",
                    )
                out.write(chunk)
        if total == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image file is empty.",
            )
    except HTTPException:
        if os.path.exists(filepath):
            os.remove(filepath)
        raise
    except Exception:
        if os.path.exists(filepath):
            os.remove(filepath)
        raise

    return f"/uploads/{filename}"
