from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.services.allocation_service import (
    allocate_volunteers_to_request,
    apply_volunteer_assignment,
    get_assigned_volunteer_ids_for_request,
    score_volunteer_for_request,
)
from app.utils.events import broadcast_event
from app.utils.auth import require_role

router = APIRouter(
    prefix="/allocation",
    tags=["Smart Allocation"]
)


class AllocationRequest(BaseModel):
    volunteer_ids: Optional[list[int]] = None


@router.post("/{request_id}")
def smart_allocate(
    request_id: int,
    payload: Optional[AllocationRequest] = Body(default=None),
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    req = db.query(Requests).filter(Requests.id == request_id).first()
    if not req:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Request not found"
        )
    if req.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only allocate volunteers to requests created by your NGO",
        )

    # Atomic explicit allocation when the NGO confirms specific/swapped volunteers
    if payload and payload.volunteer_ids is not None:
        unique_ids = list(dict.fromkeys(payload.volunteer_ids))
        if not unique_ids:
            return {"message": "No volunteers selected", "allocated_volunteers": []}
        if req.status in ("completed", "cancelled"):
            raise HTTPException(
                status_code=400,
                detail=f"Cannot allocate to a {req.status} request",
            )
        already_assigned = get_assigned_volunteer_ids_for_request(req.id, db)
        required = req.volunteers_required or 1
        remaining = max(0, required - len(already_assigned))
        if len(unique_ids) > remaining:
            raise HTTPException(
                status_code=400,
                detail=f"Only {remaining} volunteer slot(s) remain for this mission",
            )

        vols = (
            db.query(Volunteers)
            .filter(Volunteers.id.in_(unique_ids))
            .with_for_update()
            .all()
        )
        vols_by_id = {v.id: v for v in vols}
        allocated = []
        try:
            for vid in unique_ids:
                vol = vols_by_id.get(vid)
                if not vol:
                    raise HTTPException(status_code=404, detail=f"Volunteer #{vid} not found")
                if (
                    vol.id in already_assigned
                    or not vol.availability
                    or vol.assigned_request_id is not None
                    or (vol.active_tasks or 0) > 0
                ):
                    raise HTTPException(
                        status_code=400,
                        detail=f"{vol.name} is no longer available",
                    )
                scored = score_volunteer_for_request(vol, req, allow_unskilled_urgent=True)
                apply_volunteer_assignment(vol, req, db)
                allocated.append({
                    "id": vol.id,
                    "name": vol.name,
                    "location": f"{vol.district}, {vol.state}",
                    "score": scored["score"] if scored else 0,
                    "distance_km": scored["distance_km"] if scored else None,
                    "matched_skills": scored["matched_skills"] if scored else 0,
                    "reason": "Confirmed by NGO",
                })
            db.commit()
        except Exception:
            db.rollback()
            raise

        broadcast_event("missions_updated")
        return {
            "message": f"Allocated {len(allocated)} volunteer(s) successfully",
            "allocated_volunteers": allocated,
        }

    allocated = allocate_volunteers_to_request(request_id, db)

    if allocated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Request not found"
        )

    if len(allocated) == 0:
        return {
            "message": "No suitable volunteers found",
            "allocated_volunteers": []
        }

    broadcast_event("missions_updated")

    return {
        "message": "Smart volunteer allocation completed",
        "allocated_volunteers": [
            {
                "id": item["volunteer"].id,
                "name": item["volunteer"].name,
                "location": f"{item['volunteer'].district}, {item['volunteer'].state}",
                "score": item["score"],
                "distance_km": item["distance"],
                "matched_skills": item["matched_skills"],
                "reason": item["reason"]
            }
            for item in allocated
        ]
    }