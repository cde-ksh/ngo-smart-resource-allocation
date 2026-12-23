from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.requests import Requests
from app.services.assignment import assign_volunteer
from app.utils.events import broadcast_event
from app.utils.auth import require_role

router = APIRouter()

@router.post("/assign/{request_id}/{volunteer_id}")
def assign(
    request_id: int,
    volunteer_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo", "volunteer")),
):
    if user.get("role") == "volunteer" and user.get("sub") != volunteer_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Volunteers can only assign themselves",
        )
    if user.get("role") == "ngo":
        req = db.query(Requests).filter(Requests.id == request_id).first()
        if not req:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
        if req.ngo_id is not None and req.ngo_id != user.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only assign volunteers to requests created by your NGO",
            )
    result = assign_volunteer(db, request_id, volunteer_id)
    broadcast_event("missions_updated")
    return result