from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.fulfillment import mark_fulfilled
from app.utils.events import broadcast_event

router = APIRouter()

@router.post("/mark-fulfilled/{request_id}")
def fulfill(request_id: int, db: Session = Depends(get_db)):
    result = mark_fulfilled(db, request_id)
    broadcast_event("missions_updated")
    return result