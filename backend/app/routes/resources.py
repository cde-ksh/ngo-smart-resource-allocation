from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.resources import Resources, ResourceAllocations
from app.models.requests import Requests
from app.schemas.resources import ResourceCreate, ResourceUpdate, ResourceAllocateRequest
from app.utils.auth import require_role
from app.utils.events import broadcast_event

router = APIRouter(prefix="/resources", tags=["Resources"])


@router.get("/")
def list_resources(db: Session = Depends(get_db)):
    return db.query(Resources).order_by(Resources.id.desc()).all()


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_resource(
    payload: ResourceCreate,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    item = Resources(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    return item


@router.put("/{resource_id}")
def update_resource(
    resource_id: int,
    payload: ResourceUpdate,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    item = db.query(Resources).filter(Resources.id == resource_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    return item


@router.delete("/{resource_id}")
def delete_resource(
    resource_id: int,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    item = db.query(Resources).filter(Resources.id == resource_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")
    db.query(ResourceAllocations).filter(
        ResourceAllocations.resource_id == resource_id
    ).delete(synchronize_session=False)
    db.delete(item)
    db.commit()
    broadcast_event("missions_updated")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{resource_id}/allocate/{request_id}")
def allocate_resource_to_request(
    resource_id: int,
    request_id: int,
    payload: ResourceAllocateRequest,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo")),
):
    item = db.query(Resources).filter(Resources.id == resource_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")

    req = db.query(Requests).filter(Requests.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")

    if item.quantity < payload.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient stock: only {item.quantity} {item.unit} available",
        )

    item.quantity -= payload.quantity
    allocation = ResourceAllocations(
        resource_id=item.id,
        request_id=req.id,
        quantity_allocated=payload.quantity,
    )
    db.add(allocation)
    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    return {
        "message": f"Allocated {payload.quantity} {item.unit} of {item.name} to {req.title}",
        "resource": item,
    }


@router.get("/allocations")
def list_resource_allocations(db: Session = Depends(get_db)):
    return db.query(ResourceAllocations).order_by(ResourceAllocations.id.desc()).all()
