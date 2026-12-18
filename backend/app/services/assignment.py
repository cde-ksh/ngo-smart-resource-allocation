from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.models.assignments import VolunteerAssignments
from app.services.allocation_service import MAX_TASKS, apply_volunteer_assignment


def assign_volunteer(
    db: Session,
    request_id: int,
    volunteer_id: int
):
    # =====================================
    # GET REQUEST
    # =====================================

    request = (
        db.query(Requests)
        .filter(Requests.id == request_id)
        .first()
    )

    if not request:
        raise HTTPException(
            status_code=404,
            detail="Request not found"
        )

    # =====================================
    # CHECK REQUEST STATUS
    # =====================================

    if request.status == "completed":
        raise HTTPException(
            status_code=400,
            detail="Request already completed"
        )

    if request.status == "cancelled":
        raise HTTPException(
            status_code=400,
            detail="Request is cancelled"
        )

    # =====================================
    # GET VOLUNTEER
    # =====================================

    volunteer = (
        db.query(Volunteers)
        .filter(Volunteers.id == volunteer_id)
        .first()
    )

    if not volunteer:
        raise HTTPException(
            status_code=404,
            detail="Volunteer not found"
        )

    # =====================================
    # CHECK IF VOLUNTEER ALREADY ASSIGNED
    # =====================================

    already_assigned = (
        db.query(VolunteerAssignments)
        .filter(
            VolunteerAssignments.volunteer_id == volunteer.id,
            VolunteerAssignments.request_id == request.id,
            VolunteerAssignments.status == "active",
        )
        .first()
    )
    if already_assigned or volunteer.assigned_request_id == request.id:
        raise HTTPException(
            status_code=400,
            detail="Volunteer already assigned to this request"
        )

    if not volunteer.availability or (volunteer.active_tasks or 0) >= MAX_TASKS:
        raise HTTPException(
            status_code=400,
            detail="Volunteer is currently unavailable"
        )

    # =====================================
    # ASSIGN VOLUNTEER
    # =====================================

    apply_volunteer_assignment(volunteer, request, db)

    db.commit()
    db.refresh(request)
    db.refresh(volunteer)

    # =====================================
    # RESPONSE
    # =====================================

    return {
        "message": "Volunteer assigned successfully",
        "request_id": request.id,
        "volunteer_id": volunteer.id,
        "request_status": request.status
    }