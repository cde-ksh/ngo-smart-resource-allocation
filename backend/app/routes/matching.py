from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.services.matching import match_volunteers
from app.models.requests import Requests
from app.models.volunteers import Volunteers

router = APIRouter()

@router.get("/match-volunteers/{request_id}")
def match(request_id: int, db: Session = Depends(get_db)):
    request = db.query(Requests).filter(
        Requests.id == request_id
    ).first()
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")

    volunteers = db.query(Volunteers).all()
    return match_volunteers(request, volunteers)
