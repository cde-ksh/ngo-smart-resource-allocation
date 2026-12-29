import re
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.resources import Resources, ResourceAllocations, RequestSupplyNeeds
from app.models.requests import Requests
from app.schemas.resources import (
    ResourceCreate,
    ResourceUpdate,
    ResourceAllocateRequest,
    SupplyNeedCreate,
)
from app.utils.auth import require_role
from app.utils.events import broadcast_event

router = APIRouter(prefix="/resources", tags=["Resources"])

CATEGORY_KEYWORDS = {
    "food": {"food", "rice", "water", "meal", "ration", "nutrition", "hungry", "grain", "drink", "clean water", "sanitation"},
    "medicines": {"medical", "medicine", "first aid", "triage", "health", "doctor", "nurse", "hospital", "injury", "clinic"},
    "clothing": {"cloth", "clothes", "clothing", "blanket", "jacket", "warm", "apparel", "garment"},
    "shelter": {"shelter", "tent", "housing", "tarp", "camp", "roof", "bed", "evacuation"},
    "essentials": {"water", "hygiene", "kit", "supply", "essential", "aid", "sanitation", "rescue"},
}

URGENCY_POINTS = {
    "critical": 45,
    "high": 30,
    "medium": 15,
    "low": 5,
}


def _tokenize_terms(text: str | None) -> list[str]:
    return [
        t for t in re.split(r"[^a-z0-9]+", (text or "").lower())
        if len(t) >= 3
    ]


def _term_matched_positively(text: str, term: str) -> bool:
    escaped = re.escape(term)
    pattern = rf"\b{escaped}\b"
    matches = list(re.finditer(pattern, text))
    if not matches:
        return False
    neg_before = re.compile(r"\b(?:no|not|without|don't\s+need|do\s+not\s+need|exclude)\s+(?:\w+\s+)?$")
    neg_after = re.compile(r"^\s+(?:is\s+|are\s+)?(?:not\s+(?:required|needed)|unnecessary)\b")
    for m in matches:
        before = text[max(0, m.start() - 32):m.start()]
        after = text[m.end():m.end() + 32]
        if neg_before.search(before) or neg_after.search(after):
            continue
        return True
    return False


def _score_request_for_resource(
    resource: Resources,
    req: Requests,
    supply_need: RequestSupplyNeeds | None = None,
) -> dict:
    req_title = (req.title or "").lower()
    req_desc = (req.description or "").lower()
    req_skills = (req.required_skills or "").lower()
    combined_req = f"{req_title} {req_desc} {req_skills}"

    score = 0
    matched_terms: list[str] = []
    reasons: list[str] = []

    # 1. Supply name keyword matches extracted from request title / description / needs
    name_terms = set(_tokenize_terms(resource.name))
    name_matches = sorted(
        term for term in name_terms if _term_matched_positively(combined_req, term)
    )
    if name_matches:
        score += min(len(name_matches), 4) * 60
        matched_terms.extend(name_matches)
        reasons.append(f"Name match: {', '.join(name_matches)}")

    # 2. Category / requirement synonym matches
    cat_keywords = CATEGORY_KEYWORDS.get((resource.category or "").lower(), set())
    cat_matches = sorted(
        kw for kw in cat_keywords
        if _term_matched_positively(combined_req, kw) and kw not in matched_terms
    )
    if cat_matches:
        score += min(len(cat_matches), 4) * 25
        matched_terms.extend(cat_matches)
        reasons.append(f"Need match: {', '.join(cat_matches[:3])}")

    # 3. Urgency priority
    urgency_key = (req.urgency or "medium").lower()
    urgency_pts = URGENCY_POINTS.get(urgency_key, 10)
    score += urgency_pts
    reasons.append(f"{urgency_key.capitalize()} urgency (+{urgency_pts})")

    # 4. Location match (district / state)
    res_dist = (resource.district or "").strip().lower()
    res_state = (resource.state or "").strip().lower()
    req_dist = (req.district or "").strip().lower()
    req_state = (req.state or "").strip().lower()
    if res_dist and req_dist and res_dist == req_dist:
        score += 20
        reasons.append("Same district")
    elif res_state and req_state and res_state == req_state:
        score += 10
        reasons.append("Same state")

    # 5. Request scale
    vol_req = int(req.volunteers_required or 0)
    if vol_req > 0:
        score += min(vol_req, 10) * 2

    # 6. Structured supply-demand tracking
    remaining_needed = None
    quantity_needed = None
    quantity_fulfilled = None
    if supply_need is not None:
        quantity_needed = int(supply_need.quantity_needed or 0)
        quantity_fulfilled = int(supply_need.quantity_fulfilled or 0)
        remaining_needed = max(0, quantity_needed - quantity_fulfilled)
        if remaining_needed > 0:
            score += 40
            reasons.append(
                f"Needs {remaining_needed} more {supply_need.unit} ({supply_need.category})"
            )
        else:
            reasons.append("Supply need already fulfilled")

    return {
        "request_id": req.id,
        "title": req.title,
        "description": req.description,
        "required_skills": req.required_skills,
        "urgency": req.urgency,
        "status": req.status,
        "district": req.district,
        "state": req.state,
        "volunteers_required": vol_req,
        "quantity_needed": quantity_needed,
        "quantity_fulfilled": quantity_fulfilled,
        "remaining_needed": remaining_needed,
        "score": round(score, 1),
        "matched_terms": matched_terms,
        "reason": " • ".join(reasons),
    }


@router.get("/")
def list_resources(
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    return db.query(Resources).order_by(Resources.id.desc()).all()


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_resource(
    payload: ResourceCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    data = payload.model_dump()
    data["ngo_id"] = user.get("sub")
    item = Resources(**data)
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
    user: dict = Depends(require_role("ngo")),
):
    item = (
        db.query(Resources)
        .filter(Resources.id == resource_id)
        .with_for_update()
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")
    if item.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only modify supplies owned by your NGO",
        )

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
    user: dict = Depends(require_role("ngo")),
):
    item = (
        db.query(Resources)
        .filter(Resources.id == resource_id)
        .with_for_update()
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")
    if item.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete supplies owned by your NGO",
        )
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
    user: dict = Depends(require_role("ngo")),
):
    item = (
        db.query(Resources)
        .filter(Resources.id == resource_id)
        .with_for_update()
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")

    if item.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only allocate supplies owned by your NGO",
        )

    req = db.query(Requests).filter(Requests.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")

    if req.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only allocate supplies to requests created by your NGO",
        )

    if req.status in ("completed", "cancelled") or req.is_fulfilled:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot allocate supplies to a {req.status} request",
        )

    if item.expiry_date and item.expiry_date < date.today():
        raise HTTPException(
            status_code=400,
            detail=f"Cannot allocate expired stock (expired on {item.expiry_date})",
        )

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

    # Update structured supply-demand fulfillment if tracked for this request
    need = (
        db.query(RequestSupplyNeeds)
        .filter(
            RequestSupplyNeeds.request_id == req.id,
            RequestSupplyNeeds.category == item.category,
        )
        .first()
    )
    if need:
        need.quantity_fulfilled = (need.quantity_fulfilled or 0) + payload.quantity
    db.commit()
    db.refresh(item)
    broadcast_event("missions_updated")
    return {
        "message": f"Allocated {payload.quantity} {item.unit} of {item.name} to {req.title}",
        "resource": item,
    }


@router.get("/{resource_id}/recommendations")
def get_resource_recommendations(
    resource_id: int,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    item = db.query(Resources).filter(Resources.id == resource_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Resource not found")

    open_requests = (
        db.query(Requests)
        .filter(
            Requests.ngo_id == user.get("sub"),
            Requests.status.notin_(["completed", "cancelled"]),
            Requests.is_fulfilled == False,
        )
        .all()
    )

    needs_rows = (
        db.query(RequestSupplyNeeds)
        .filter(RequestSupplyNeeds.category == item.category)
        .all()
    )
    needs_by_req = {n.request_id: n for n in needs_rows}

    ranked = []
    for req in open_requests:
        need = needs_by_req.get(req.id)
        scored = _score_request_for_resource(item, req, need)
        # Skip already-fulfilled supply needs and zero-relevance missions
        if scored["remaining_needed"] == 0:
            continue
        has_unfulfilled_need = (
            scored["remaining_needed"] is not None and scored["remaining_needed"] > 0
        )
        if not scored["matched_terms"] and not has_unfulfilled_need:
            continue
        ranked.append(scored)
    ranked.sort(key=lambda r: r["score"], reverse=True)

    return {
        "resource": item,
        "recommendations": ranked,
    }


@router.get("/needs/{request_id}")
def get_request_supply_needs(
    request_id: int,
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    return (
        db.query(RequestSupplyNeeds)
        .filter(RequestSupplyNeeds.request_id == request_id)
        .all()
    )


@router.post("/needs/{request_id}", status_code=status.HTTP_201_CREATED)
def add_request_supply_need(
    request_id: int,
    payload: SupplyNeedCreate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    req = db.query(Requests).filter(Requests.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.ngo_id != user.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update supply needs for requests created by your NGO",
        )

    existing = (
        db.query(RequestSupplyNeeds)
        .filter(
            RequestSupplyNeeds.request_id == request_id,
            RequestSupplyNeeds.category == payload.category,
        )
        .first()
    )
    if existing:
        existing.quantity_needed = payload.quantity_needed
        existing.unit = payload.unit
        db.commit()
        db.refresh(existing)
        broadcast_event("missions_updated")
        return existing

    need = RequestSupplyNeeds(
        request_id=request_id,
        category=payload.category,
        quantity_needed=payload.quantity_needed,
        unit=payload.unit,
    )
    db.add(need)
    db.commit()
    db.refresh(need)
    broadcast_event("missions_updated")
    return need


@router.get("/allocations")
def list_resource_allocations(
    db: Session = Depends(get_db),
    _user: dict = Depends(require_role("ngo", "volunteer")),
):
    return db.query(ResourceAllocations).order_by(ResourceAllocations.id.desc()).all()
