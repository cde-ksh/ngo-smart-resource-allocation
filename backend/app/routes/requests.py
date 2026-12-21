import os
import uuid
from fastapi import APIRouter, HTTPException, status, Response, Depends, UploadFile, File
from sqlalchemy import case
from sqlalchemy.orm import Session
from app.models.field_reports import FieldReports
from app.models.ngos import NGOs
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.models.assignments import VolunteerAssignments
from app.models.resources import ResourceAllocations, RequestSupplyNeeds
from app.schemas.requests import RequestCreate, RequestUpdate
from app.database import get_db
from app.services.fulfillment import mark_fulfilled
from app.utils.geocode import get_coordinates
from app.utils.events import broadcast_event
from app.utils.auth import require_role


router = APIRouter(
    prefix="/requests",
    tags=["Requests"]
)


ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 50 * 1024 * 1024
UPLOADS_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "uploads",
)


@router.post("/upload-image")
async def upload_request_image(
    file: UploadFile = File(...),
    _user: dict = Depends(require_role("ngo")),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Allowed: JPG, JPEG, PNG, WEBP.",
        )

    content = await file.read()
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image must be 50 MB or smaller.",
        )

    os.makedirs(UPLOADS_DIR, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOADS_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(content)

    return {"image_url": f"/uploads/{filename}"}


# creating requests
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_requests(
    request: RequestCreate,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    data = request.model_dump()
    if data.get("volunteers_required") is None:
        data["volunteers_required"] = 5 if data.get("urgency") == "critical" else 3

    if data.get("ngo_id") is not None:
        ngo = db.query(NGOs).filter(NGOs.id == data["ngo_id"]).first()
        if not ngo:
            raise HTTPException(status_code=404, detail="NGO not found")

    if (data.get("latitude") is None or data.get("longitude") is None) and (
        data.get("address") or data.get("district") or data.get("state")
    ):
        parts = [data.get("address") or "", data.get("district") or "", data.get("state") or "", "India"]
        full_address = ", ".join(p.strip() for p in parts if p.strip())
        lat, lon = get_coordinates(full_address)
        if data.get("latitude") is None:
            data["latitude"] = lat
        if data.get("longitude") is None:
            data["longitude"] = lon

    new_request = Requests(**data)

    db.add(new_request)
    db.commit()
    db.refresh(new_request)
    broadcast_event("missions_updated")

    return new_request


def _urgency_order():
    return case(
        (Requests.urgency == "critical", 1),
        (Requests.urgency == "high", 2),
        (Requests.urgency == "medium", 3),
        (Requests.urgency == "low", 4),
        else_=5,
    )


# get all requests (prioritized by urgency)
@router.get("/")
def get_requests(db: Session = Depends(get_db)):
    requests = (
        db.query(Requests)
        .order_by(_urgency_order(), Requests.requested_at.desc())
        .all()
    )
    return requests


# search requests (placed before /{id} so it is never shadowed)
@router.get("/search/")
def search_requests(
    q: str = "",
    db: Session = Depends(get_db)
):
    results = (
        db.query(Requests)
        .filter(Requests.title.ilike(f"%{q}%"))
        .order_by(_urgency_order(), Requests.requested_at.desc())
        .all()
    )

    return results


# get requests by id
@router.get("/{id}")
def get_request(id: int, db: Session = Depends(get_db)):
    request = db.query(Requests).filter(Requests.id == id).first()
    if not request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"The request with id {id} is not found"
        )
    return request


@router.delete("/{id}")
def delete_request(
    id: int,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    request = db.query(Requests).filter(Requests.id == id).first()
    if not request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"request with id {id} is not found"
        )

    # Unlink field reports, delete child records, and release assigned volunteers before deleting
    db.query(FieldReports).filter(FieldReports.request_id == id).update(
        {FieldReports.request_id: None}, synchronize_session=False
    )
    db.query(VolunteerAssignments).filter(
        VolunteerAssignments.request_id == id
    ).delete(synchronize_session=False)
    db.query(ResourceAllocations).filter(
        ResourceAllocations.request_id == id
    ).delete(synchronize_session=False)
    db.query(RequestSupplyNeeds).filter(
        RequestSupplyNeeds.request_id == id
    ).delete(synchronize_session=False)
    assigned_volunteers = db.query(Volunteers).filter(
        Volunteers.assigned_request_id == id
    ).all()
    for volunteer in assigned_volunteers:
        volunteer.assigned_request_id = None
        if (volunteer.active_tasks or 0) > 0:
            volunteer.active_tasks = volunteer.active_tasks - 1
        volunteer.availability = True

    db.delete(request)
    db.commit()
    broadcast_event("missions_updated")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# update requests
@router.put("/{id}")
def update_request(
    id: int,
    updated_request: RequestUpdate,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    request = db.query(Requests).filter(
        Requests.id == id
    ).first()

    if not request:
        raise HTTPException(
            status_code=404,
            detail="Request not found"
        )

    update_data = updated_request.model_dump(
        exclude_unset=True
    )

    if update_data.get("ngo_id") is not None:
        ngo = db.query(NGOs).filter(NGOs.id == update_data["ngo_id"]).first()
        if not ngo:
            raise HTTPException(status_code=404, detail="NGO not found")

    should_fulfill = (
        (update_data.get("status") == "completed" or update_data.get("is_fulfilled") is True)
        and not request.is_fulfilled
        and request.status != "completed"
    )

    if (
        any(field in update_data for field in ["district", "state"])
        and "latitude" not in update_data
        and "longitude" not in update_data
    ):
        district = update_data.get("district", request.district) or ""
        state = update_data.get("state", request.state) or ""
        if district or state:
            lat, lon = get_coordinates(f"{district}, {state}, India")
            update_data["latitude"] = lat
            update_data["longitude"] = lon

    for key, value in update_data.items():
        if should_fulfill and key in ("status", "is_fulfilled"):
            continue
        setattr(request, key, value)

    db.commit()
    if should_fulfill:
        mark_fulfilled(db, id)
    db.refresh(request)

    return request
