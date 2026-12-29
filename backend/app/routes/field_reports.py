import os
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.field_reports import FieldReports
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.schemas.field_reports import FieldReportCreate
from app.services.fulfillment import mark_fulfilled
from app.utils.auth import require_role, verify_access_token
from app.utils.events import broadcast_event
from app.utils.uploads import save_validated_image

_optional_bearer = HTTPBearer(auto_error=False)


def _get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
) -> dict | None:
    if not credentials or not credentials.credentials:
        return None
    return verify_access_token(credentials.credentials)

router = APIRouter(
    prefix="/field-reports",
    tags=["Field Reports"],
)


@router.post("/upload-image")
async def upload_field_report_image(
    file: UploadFile = File(...),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    proof_image_url = await save_validated_image(file, prefix="proof")
    return {"proof_image_url": proof_image_url}


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_field_report(
    payload: FieldReportCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    req = None
    if payload.request_id is not None:
        req = db.query(Requests).filter(Requests.id == payload.request_id).first()
        if not req:
            raise HTTPException(status_code=404, detail="Request not found")

    # Prevent volunteer ID spoofing: volunteers always submit as themselves
    volunteer_id = user.get("sub") if user.get("role") == "volunteer" else payload.volunteer_id
    vol = None
    if volunteer_id is not None:
        vol = db.query(Volunteers).filter(Volunteers.id == volunteer_id).first()
        if not vol:
            raise HTTPException(status_code=404, detail="Volunteer not found")

    # Only the owning NGO can mark a mission as fulfilled & release volunteers
    if payload.mark_completed and req is not None:
        if user.get("role") != "ngo":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the owning NGO can mark a mission as fulfilled and release volunteers",
            )
        if req.ngo_id != user.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only fulfill requests created by your NGO",
            )

    report = FieldReports(
        request_id=payload.request_id,
        volunteer_id=volunteer_id,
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
def list_field_reports(
    db: Session = Depends(get_db),
    user: dict | None = Depends(_get_optional_user),
):
    is_authenticated = user is not None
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
            "volunteer_id": report.volunteer_id if is_authenticated else None,
            "beneficiaries_helped": report.beneficiaries_helped,
            "notes": report.notes,
            "proof_verified": report.proof_verified,
            "proof_label": report.proof_label,
            "proof_image_url": report.proof_image_url,
            "latitude": report.latitude if is_authenticated else None,
            "longitude": report.longitude if is_authenticated else None,
            "submitted_at": report.submitted_at,
        })
    return results
