from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.requests import Requests
from app.services.fulfillment import mark_fulfilled
from app.utils.events import broadcast_event
from app.utils.auth import require_role

router = APIRouter()

@router.post("/mark-fulfilled/{request_id}")
def fulfill(
    request_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    req = db.query(Requests).filter(Requests.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    if req.ngo_id is not None and req.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only fulfill requests created by your NGO",
        )
    result = mark_fulfilled(db, request_id)
    broadcast_event("missions_updated")
    return result