from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.allocation_service import MAX_TASKS
from app.services.matching import match_volunteers
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.utils.auth import require_role

router = APIRouter()

@router.get("/match-volunteers/{request_id}")
def match(
    request_id: int,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    request = db.query(Requests).filter(
        Requests.id == request_id
    ).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")

    volunteers = (
        db.query(Volunteers)
        .filter(
            Volunteers.availability == True,
            Volunteers.assigned_request_id == None,
            (Volunteers.active_tasks == None) | (Volunteers.active_tasks < MAX_TASKS),
        )
        .all()
    )
    return match_volunteers(request, volunteers)
