import os
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.field_reports import FieldReports
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.schemas.field_reports import FieldReportCreate
from app.services.fulfillment import mark_fulfilled
from app.utils.auth import require_role
from app.utils.events import broadcast_event

router = APIRouter(
    prefix="/field-reports",
    tags=["Field Reports"],
)


@router.post("/upload-image")
async def upload_field_report_image(
    file: UploadFile = File(...),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed: JPG, JPEG, PNG, WEBP.",
        )
    content = await file.read()
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image must be 50 MB or smaller.",
        )
    uploads_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "uploads",
    )
    os.makedirs(uploads_dir, exist_ok=True)
    filename = f"proof-{uuid.uuid4().hex}{ext}"
    with open(os.path.join(uploads_dir, filename), "wb") as f:
        f.write(content)
    return {"proof_image_url": f"/uploads/{filename}"}


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_field_report(
    payload: FieldReportCreate,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    req = None
    if payload.request_id is not None:
        req = db.query(Requests).filter(Requests.id == payload.request_id).first()
        if not req:
            raise HTTPException(status_code=404, detail="Request not found")

    if payload.volunteer_id is not None:
        vol = db.query(Volunteers).filter(Volunteers.id == payload.volunteer_id).first()
        if not vol:
            raise HTTPException(status_code=404, detail="Volunteer not found")

    report = FieldReports(
        request_id=payload.request_id,
        volunteer_id=payload.volunteer_id,
        beneficiaries_helped=payload.beneficiaries_helped,
        notes=payload.notes,
        proof_verified=payload.proof_verified,
        proof_label=payload.proof_label,
        proof_image_url=payload.proof_image_url,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    fulfillment_result = None
    if payload.mark_completed and req is not None:
        if not req.is_fulfilled and req.status != "cancelled":
            fulfillment_result = mark_fulfilled(db, req.id)
    broadcast_event("missions_updated")

    return {
        "status": "success",
        "data": report,
        "fulfillment": fulfillment_result,
    }


@router.get("/")
def list_field_reports(db: Session = Depends(get_db)):
    reports = (
        db.query(FieldReports)
        .options(joinedload(FieldReports.request))
        .order_by(FieldReports.submitted_at.desc(), FieldReports.id.desc())
        .all()
    )
    results = []
    for report in reports:
        results.append({
            "id": report.id,
            "request_id": report.request_id,
            "request_title": report.request.title if report.request else None,
            "volunteer_id": report.volunteer_id,
            "beneficiaries_helped": report.beneficiaries_helped,
            "notes": report.notes,
            "proof_verified": report.proof_verified,
            "proof_label": report.proof_label,
            "proof_image_url": report.proof_image_url,
            "latitude": report.latitude,
            "longitude": report.longitude,
            "submitted_at": report.submitted_at,
        })
    return results
