from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.models.assignments import VolunteerAssignments
from app.services.allocation_service import (
    apply_volunteer_assignment,
    get_assigned_volunteer_ids_for_request,
)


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

    already_assigned_ids = get_assigned_volunteer_ids_for_request(request.id, db)
    if volunteer.id in already_assigned_ids or volunteer.assigned_request_id == request.id:
        raise HTTPException(
            status_code=400,
            detail="Volunteer already assigned to this request"
        )

    required = request.volunteers_required or 1
    if len(already_assigned_ids) >= required:
        raise HTTPException(
            status_code=400,
            detail="This mission is already fully staffed"
        )

    if (
        not volunteer.availability
        or volunteer.assigned_request_id is not None
        or (volunteer.active_tasks or 0) > 0
    ):
        raise HTTPException(
            status_code=400,
            detail="Volunteer is currently unavailable or already assigned to another mission"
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