from fastapi import APIRouter, HTTPException, status, Response, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.field_reports import FieldReports
from app.models.volunteers import Volunteers
from app.models.assignments import VolunteerAssignments
from app.database import get_db
from app.schemas.volunteers import (
    VolunteerCreate,
    VolunteerUpdate,
    VolunteerLoginRequest,
)
from app.utils.geocode import get_coordinates
from app.utils.auth import create_access_token, require_role
from app.services.allocation_service import recommend_requests_for_volunteer


def _serialize_volunteer(v: Volunteers, include_contact: bool) -> dict:
    return {
        "id": v.id,
        "name": v.name,
        "phone": v.phone if include_contact else None,
        "email": v.email if include_contact else None,
        "address": v.address if include_contact else None,
        "skills": v.skills,
        "role": v.role,
        "availability": v.availability,
        "registered": v.registered,
        "state": v.state,
        "district": v.district,
        "transport": v.transport,
        "latitude": v.latitude,
        "longitude": v.longitude,
        "active_tasks": v.active_tasks,
        "completed_tasks": v.completed_tasks,
        "assigned_request_id": v.assigned_request_id,
    }


router = APIRouter(
    prefix="/volunteers",
    tags=["Volunteers"]
)


# ---------------- CREATE ---------------- #
@router.post("/")
def create_volunteer(volunteer: VolunteerCreate, db: Session = Depends(get_db)):
    data = volunteer.model_dump()
    if data.get("email") is not None:
        cleaned_email = data["email"].strip()
        data["email"] = cleaned_email if cleaned_email else None

    if data.get("email"):
        existing = db.query(Volunteers).filter(
            func.lower(Volunteers.email) == data["email"].lower()
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A volunteer with this email is already registered"
            )

    if data.get("latitude") is None or data.get("longitude") is None:
        full_address = f"{data.get('district') or ''}, {data.get('state') or ''}, India"
        lat, lon = get_coordinates(full_address)
        if data.get("latitude") is None:
            data["latitude"] = lat
        if data.get("longitude") is None:
            data["longitude"] = lon

    new_volunteer = Volunteers(**data)

    db.add(new_volunteer)
    db.commit()
    db.refresh(new_volunteer)

    return {
        "status": "success",
        "token": create_access_token(new_volunteer.id, "volunteer"),
        "data": new_volunteer
    }


# ---------------- LOGIN ---------------- #
@router.post("/login")
def login_volunteer(payload: VolunteerLoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    volunteer = db.query(Volunteers).filter(
        func.lower(Volunteers.email) == email
    ).first()

    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No volunteer account found for this email. Please register first."
        )

    return {
        "status": "success",
        "token": create_access_token(volunteer.id, "volunteer"),
        "data": volunteer
    }


# ---------------- GET ALL ---------------- #
@router.get("/")
def get_all_volunteers(
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    volunteers = db.query(Volunteers).all()
    is_ngo = user.get("role") == "ngo"
    user_sub = user.get("sub")

    return {
        "status": "success",
        "data": [
            _serialize_volunteer(v, include_contact=is_ngo or v.id == user_sub)
            for v in volunteers
        ],
    }


# ---------------- GET BY ID ---------------- #
@router.get("/{id}")
def get_volunteer(
    id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    volunteer = db.query(Volunteers).filter(Volunteers.id == id).first()

    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Volunteer with id {id} not found"
        )

    include_contact = user.get("role") == "ngo" or user.get("sub") == volunteer.id
    return {
        "status": "success",
        "data": _serialize_volunteer(volunteer, include_contact=include_contact),
    }


# ---------------- ASSIGNMENTS ---------------- #
@router.get("/{id}/assignments")
def get_volunteer_assignments(
    id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    if user.get("role") == "volunteer" and user.get("sub") != id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own assignments",
        )
    volunteer = db.query(Volunteers).filter(Volunteers.id == id).first()
    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Volunteer with id {id} not found",
        )
    rows = (
        db.query(VolunteerAssignments)
        .filter(VolunteerAssignments.volunteer_id == id)
        .order_by(VolunteerAssignments.assigned_at.desc())
        .all()
    )
    return {"status": "success", "data": rows}


# ---------------- RECOMMENDATIONS ---------------- #
@router.get("/{id}/recommendations")
def get_volunteer_recommendations(
    id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    if user.get("role") == "volunteer" and user.get("sub") != id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own recommendations",
        )
    recommendations = recommend_requests_for_volunteer(id, db)
    if recommendations is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Volunteer with id {id} not found"
        )

    return {
        "status": "success",
        "data": recommendations
    }


# ---------------- DELETE ---------------- #
@router.delete("/{id}")
def delete_volunteer(
    id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    if user.get("role") == "volunteer" and user.get("sub") != id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own volunteer profile",
        )

    volunteer = db.query(Volunteers).filter(Volunteers.id == id).first()

    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Volunteer with id {id} not found"
        )

    db.query(FieldReports).filter(FieldReports.volunteer_id == id).update(
        {FieldReports.volunteer_id: None}, synchronize_session=False
    )
    db.query(VolunteerAssignments).filter(
        VolunteerAssignments.volunteer_id == id
    ).delete(synchronize_session=False)
    db.delete(volunteer)
    db.commit()

    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- UPDATE ---------------- #
@router.put("/{id}")
def update_volunteer(
    id: int,
    updated_data: VolunteerUpdate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    if user.get("role") == "volunteer" and user.get("sub") != id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own volunteer profile",
        )

    volunteer = db.query(Volunteers).filter(Volunteers.id == id).first()

    if not volunteer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Volunteer not found"
        )

    update_dict = updated_data.model_dump(exclude_unset=True)

    if "email" in update_dict and update_dict["email"] is not None:
        cleaned_email = update_dict["email"].strip()
        update_dict["email"] = cleaned_email if cleaned_email else None
        if update_dict["email"]:
            existing = db.query(Volunteers).filter(
                func.lower(Volunteers.email) == update_dict["email"].lower(),
                Volunteers.id != id,
            ).first()
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email is already in use by another volunteer"
                )

    # recalc coordinates if location changes and explicit coords weren't given
    if (
        any(field in update_dict for field in ["address", "district", "state"])
        and "latitude" not in update_dict
        and "longitude" not in update_dict
    ):
        parts = [
            update_dict.get("address", volunteer.address) or "",
            update_dict.get("district", volunteer.district) or "",
            update_dict.get("state", volunteer.state) or "",
            "India",
        ]
        full_address = ", ".join(p for p in parts if p)
        lat, lon = get_coordinates(full_address)
        if lat is not None and lon is not None:
            update_dict["latitude"] = lat
            update_dict["longitude"] = lon

    for key, value in update_dict.items():
        setattr(volunteer, key, value)

    db.commit()
    db.refresh(volunteer)

    return {
        "status": "success",
        "token": create_access_token(volunteer.id, "volunteer"),
        "data": volunteer
    }
