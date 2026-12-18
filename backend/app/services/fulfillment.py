from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.models.assignments import VolunteerAssignments


def mark_fulfilled(
    db: Session,
    request_id: int
):
    # =====================================
    # FETCH REQUEST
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
    # ALREADY COMPLETED CHECK
    # =====================================

    if request.status == "cancelled":
        raise HTTPException(
            status_code=400,
            detail="Cannot fulfill a cancelled request"
        )

    if request.is_fulfilled:
        raise HTTPException(
            status_code=400,
            detail="Request already fulfilled"
        )

    try:
        # =====================================
        # UPDATE REQUEST STATUS
        # =====================================

        request.is_fulfilled = True
        request.status = "completed"

        # =====================================
        # RELEASE ASSIGNED VOLUNTEERS
        # =====================================

        active_rows = (
            db.query(VolunteerAssignments)
            .filter(
                VolunteerAssignments.request_id == request.id,
                VolunteerAssignments.status == "active",
            )
            .all()
        )
        volunteer_ids = {row.volunteer_id for row in active_rows}
        for row in active_rows:
            row.status = "completed"

        assigned_volunteers = (
            db.query(Volunteers)
            .filter(
                (Volunteers.assigned_request_id == request.id)
                | (Volunteers.id.in_(volunteer_ids) if volunteer_ids else False)
            )
            .all()
        )

        for volunteer in assigned_volunteers:
            current_tasks = getattr(volunteer, "active_tasks", 0) or 0
            if current_tasks > 0:
                volunteer.active_tasks = current_tasks - 1

            volunteer.availability = True

            next_active = (
                db.query(VolunteerAssignments)
                .filter(
                    VolunteerAssignments.volunteer_id == volunteer.id,
                    VolunteerAssignments.status == "active",
                    VolunteerAssignments.request_id != request.id,
                )
                .first()
            )
            volunteer.assigned_request_id = next_active.request_id if next_active else None

            completed = getattr(volunteer, "completed_tasks", 0) or 0
            volunteer.completed_tasks = completed + 1

        db.commit()

    except Exception as e:
        db.rollback()
        raise e

    db.refresh(request)

    return {
        "message": "Request marked as fulfilled",
        "request_id": request.id,
        "status": request.status,
        "released_volunteers": len(assigned_volunteers)
    }