from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.assignment import assign_volunteer
from app.utils.events import broadcast_event
from app.utils.auth import require_role

router = APIRouter()

@router.post("/assign/{request_id}/{volunteer_id}")
def assign(
    request_id: int,
    volunteer_id: int,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    result = assign_volunteer(db, request_id, volunteer_id)
    broadcast_event("missions_updated")
    return result