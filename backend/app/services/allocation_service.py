import os
from datetime import datetime, timezone
from math import radians, sin, cos, sqrt, atan2
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.volunteers import Volunteers
from app.models.requests import Requests
from app.models.assignments import VolunteerAssignments
from app.services.data_loader import population_map, rainfall_map


# =====================================
# CONFIG (configurable via env vars)
# =====================================

def _env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


WEIGHTS = {
    "skill": _env_float("WEIGHT_SKILL", 10),
    "distance": _env_float("WEIGHT_DISTANCE", 1),
    "experience": _env_float("WEIGHT_EXPERIENCE", 3),
    "workload": _env_float("WEIGHT_WORKLOAD", 5),
    "population": _env_float("WEIGHT_POPULATION", 1),
    "rainfall": _env_float("WEIGHT_RAINFALL", 1),
}

URGENCY_WEIGHT = {
    "low": _env_float("URGENCY_LOW", 1),
    "medium": _env_float("URGENCY_MEDIUM", 1.5),
    "high": _env_float("URGENCY_HIGH", 2),
    "critical": _env_float("URGENCY_CRITICAL", 3),
}

MATCH_WEIGHTS = {
    "skill": _env_float("MATCH_WEIGHT_SKILL", 50),
    "availability": _env_float("MATCH_WEIGHT_AVAILABILITY", 20),
    "distance": _env_float("MATCH_WEIGHT_DISTANCE", 0.6),
    "transport": _env_float("MATCH_WEIGHT_TRANSPORT", 15),
    "experience": _env_float("MATCH_WEIGHT_EXPERIENCE", 2),
    "workload": _env_float("MATCH_WEIGHT_WORKLOAD", 10),
}

RECOMMEND_URGENCY_BONUS = {
    "critical": _env_float("RECOMMEND_URGENCY_CRITICAL", 30),
    "high": _env_float("RECOMMEND_URGENCY_HIGH", 20),
    "medium": _env_float("RECOMMEND_URGENCY_MEDIUM", 10),
    "low": _env_float("RECOMMEND_URGENCY_LOW", 0),
}

MAX_DISTANCE = _env_float("MAX_DISTANCE_KM", 50)  # KM
MAX_TASKS = int(_env_float("MAX_TASKS_PER_VOLUNTEER", 3))


# =====================================
# HELPER: DISTANCE CALCULATION
# =====================================

def calculate_distance(lat1, lon1, lat2, lon2):
    """
    Haversine formula for distance in KM
    """

    if None in [lat1, lon1, lat2, lon2]:
        return MAX_DISTANCE

    earth_radius = 6371

    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)

    a = (
        sin(dlat / 2) ** 2
        + cos(radians(lat1))
        * cos(radians(lat2))
        * sin(dlon / 2) ** 2
    )

    c = 2 * atan2(sqrt(a), sqrt(1 - a))

    return earth_radius * c


# =====================================
# HELPER: VOLUNTEER SCORE
# =====================================

def parse_skills(raw_skills: str | None) -> list[str]:
    return [
        skill.strip().lower()
        for skill in (raw_skills or "").split(",")
        if skill.strip()
    ]


SKILL_SYNONYMS = {
    "medical": {"medical", "first aid", "doctor", "nurse", "paramedic", "healthcare"},
    "rescue": {"rescue", "search", "evacuation", "swimming", "disaster"},
    "food": {"food", "cooking", "water", "ration", "nutrition"},
    "logistics": {"logistics", "transport", "driving", "delivery", "supply"},
    "shelter": {"shelter", "tent", "construction", "carpentry"},
}


def _skills_match(req_skill: str, vol_skill: str) -> bool:
    if req_skill in vol_skill or vol_skill in req_skill:
        return True
    for group in SKILL_SYNONYMS.values():
        if any(term in req_skill for term in group) and any(
            term in vol_skill for term in group
        ):
            return True
    return False


def count_matched_skills(req_skills: list[str], volunteer_skills: list[str]) -> int:
    return sum(
        1
        for rs in req_skills
        if any(_skills_match(rs, vs) for vs in volunteer_skills)
    )


def apply_volunteer_assignment(
    volunteer: Volunteers,
    request: Requests,
    db: Session | None = None,
) -> None:
    volunteer.active_tasks = (getattr(volunteer, "active_tasks", 0) or 0) + 1
    if volunteer.active_tasks >= MAX_TASKS:
        volunteer.availability = False
    volunteer.assigned_request_id = request.id
    request.is_fulfilled = False
    request.status = "assigned"
    if request.assigned_at is None:
        request.assigned_at = datetime.now(timezone.utc)
    if db is not None:
        existing = (
            db.query(VolunteerAssignments)
            .filter(
                VolunteerAssignments.volunteer_id == volunteer.id,
                VolunteerAssignments.request_id == request.id,
                VolunteerAssignments.status == "active",
            )
            .first()
        )
        if not existing:
            db.add(
                VolunteerAssignments(
                    volunteer_id=volunteer.id,
                    request_id=request.id,
                    status="active",
                )
            )


def has_own_transport(transport: str | None) -> bool:
    t = (transport or "").strip().lower()
    if not t:
        return False
    return any(
        term in t
        for term in ("2-wheeler", "two-wheeler", "bike", "4-wheeler", "car", "van", "vehicle")
    )


def transport_bonus(request, volunteer) -> float:
    req_t = (getattr(request, "transport_requirement", None) or "").strip().lower()
    vol_has_vehicle = has_own_transport(getattr(volunteer, "transport", None))

    if not req_t or "any" in req_t or "public transit" in req_t or "ngo provides" in req_t:
        return MATCH_WEIGHTS["transport"] * 0.5 if vol_has_vehicle else 0.0
    if vol_has_vehicle:
        return MATCH_WEIGHTS["transport"]
    return 0.0


def get_assigned_volunteer_ids_for_request(request_id: int, db: Session) -> set[int]:
    active_rows = (
        db.query(VolunteerAssignments.volunteer_id)
        .filter(
            VolunteerAssignments.request_id == request_id,
            VolunteerAssignments.status == "active",
        )
        .all()
    )
    assigned_ids = {row[0] for row in active_rows}
    legacy_rows = (
        db.query(Volunteers.id)
        .filter(Volunteers.assigned_request_id == request_id)
        .all()
    )
    assigned_ids.update(row[0] for row in legacy_rows)
    return assigned_ids


def score_volunteer_for_request(
    volunteer,
    request,
    req_skills: list[str] | None = None,
    allow_unskilled_urgent: bool = True,
) -> dict | None:
    """
    Unified volunteer scoring used by both quick-match preview
    (GET /match-volunteers/{id}) and auto-allocation (POST /allocation/{id}).

    Factors: matched skills, availability, Haversine distance, transport
    compatibility, capped experience bonus, active workload penalty
    (clamped >= 0), and urgency multiplier.
    """
    if req_skills is None:
        req_skills = parse_skills(getattr(request, "required_skills", None))

    volunteer_skills = parse_skills(getattr(volunteer, "skills", None))
    matched_skills = count_matched_skills(req_skills, volunteer_skills)

    urgency = (getattr(request, "urgency", "medium") or "medium").strip().lower()
    if (
        allow_unskilled_urgent
        and matched_skills == 0
        and urgency not in ("high", "critical")
    ):
        return None

    is_free = bool(getattr(volunteer, "availability", False) and getattr(volunteer, "assigned_request_id", None) is None)
    base_skill_avail = matched_skills * MATCH_WEIGHTS["skill"] + (
        MATCH_WEIGHTS["availability"] if is_free else 0.0
    )
    if base_skill_avail <= 0:
        return None

    v_lat = getattr(volunteer, "latitude", None)
    v_lon = getattr(volunteer, "longitude", None)
    r_lat = getattr(request, "latitude", None)
    r_lon = getattr(request, "longitude", None)
    missing_coords = None in (v_lat, v_lon, r_lat, r_lon)

    distance = calculate_distance(v_lat, v_lon, r_lat, r_lon)
    distance_bonus = (
        0.0
        if missing_coords
        else max(0.0, MAX_DISTANCE - distance) * MATCH_WEIGHTS["distance"]
    )

    t_bonus = transport_bonus(request, volunteer)

    completed_tasks = getattr(volunteer, "completed_tasks", 0) or 0
    experience_bonus = min(completed_tasks, 10) * MATCH_WEIGHTS["experience"]

    active_tasks = getattr(volunteer, "active_tasks", 0) or 0
    workload_penalty = active_tasks * MATCH_WEIGHTS["workload"]

    # Clamp to >= 0 before applying urgency multiplier so negative scores
    # are never amplified downward.
    raw_score = max(
        0.0,
        base_skill_avail + distance_bonus + t_bonus + experience_bonus - workload_penalty,
    )

    urgency_multiplier = URGENCY_WEIGHT.get(urgency, 1)
    final_score = round(raw_score * urgency_multiplier, 2)

    # Context metadata kept for descriptive reasons (constant per request,
    # so intentionally excluded from per-volunteer ranking math).
    district = (getattr(request, "district", "") or "").strip().lower()
    population = population_map.get(district, 0)
    rainfall = rainfall_map.get(district, 0)

    return {
        "score": final_score,
        "distance_km": round(distance, 2),
        "matched_skills": matched_skills,
        "transport_bonus": round(t_bonus, 2),
        "experience_bonus": round(experience_bonus, 2),
        "workload_penalty": round(workload_penalty, 2),
        "urgency_multiplier": urgency_multiplier,
        "missing_coords": missing_coords,
        "population": population,
        "rainfall": rainfall,
    }


def calculate_volunteer_score(
    volunteer,
    request,
    req_skills
):
    scored = score_volunteer_for_request(
        volunteer,
        request,
        req_skills=req_skills,
        allow_unskilled_urgent=True,
    )
    if scored is None:
        return None
    return (
        scored["score"],
        scored["distance_km"],
        scored["matched_skills"],
        scored["population"],
        scored["rainfall"],
    )


# =====================================
# MAIN FUNCTION
# =====================================

def allocate_volunteers_to_request(
    request_id: int,
    db: Session
):
    # ---------------------------------
    # FETCH REQUEST
    # ---------------------------------

    request = (
        db.query(Requests)
        .filter(Requests.id == request_id)
        .first()
    )

    if not request:
        return None

    if request.status in ("completed", "cancelled"):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot allocate to a {request.status} request"
        )

    required = (
        request.volunteers_required or 1
    )

    already_assigned_ids = get_assigned_volunteer_ids_for_request(request_id, db)
    remaining_needed = max(0, required - len(already_assigned_ids))
    if remaining_needed == 0:
        return []

    req_skills = parse_skills(request.required_skills)

    # ---------------------------------
    # FETCH AVAILABLE VOLUNTEERS
    # (allows multi-tasking up to MAX_TASKS while excluding anyone
    # already actively assigned to this same request)
    # ---------------------------------

    available_volunteers = (
        db.query(Volunteers)
        .filter(
            Volunteers.availability == True,
            Volunteers.assigned_request_id == None,
            (Volunteers.active_tasks == None) | (Volunteers.active_tasks == 0),
        )
        .all()
    )

    scored_volunteers = []
    fallback_volunteers = []

    # ---------------------------------
    # SINGLE-PASS SCORING
    # ---------------------------------

    for volunteer in available_volunteers:
        if volunteer.id in already_assigned_ids:
            continue

        active_tasks = getattr(
            volunteer,
            "active_tasks",
            0
        ) or 0

        # skip overloaded volunteers
        if active_tasks >= MAX_TASKS:
            continue

        scored = score_volunteer_for_request(
            volunteer,
            request,
            req_skills=req_skills,
            allow_unskilled_urgent=True,
        )

        if scored is None:
            continue

        score = scored["score"]
        distance = scored["distance_km"]
        matched_skills = scored["matched_skills"]
        population = scored["population"]
        rainfall = scored["rainfall"]
        missing_coords = scored["missing_coords"]

        # collect out-of-range or unknown-location candidates in case
        # no nearby verified volunteers qualify
        if missing_coords or distance > MAX_DISTANCE:
            fallback_volunteers.append({
                "volunteer": volunteer,
                "score": score,
                "distance": distance,
                "matched_skills": matched_skills,
                "reason": "fallback allocation (location unknown)"
                if missing_coords
                else "fallback allocation",
            })
            continue

        # ---------------------------------
        # REASON GENERATION
        # ---------------------------------

        reason = []

        if matched_skills > 0:
            reason.append(
                f"{matched_skills} skill match"
            )

        if distance < 10:
            reason.append("nearby")

        if scored["transport_bonus"] > 0:
            reason.append("transport ready")

        if active_tasks == 0:
            reason.append("low workload")

        if population > 1_000_000:
            reason.append(
                "high population area"
            )

        if rainfall > 100:
            reason.append("heavy rainfall")

        final_reason = (
            " + ".join(reason)
            if reason
            else "general allocation"
        )

        scored_volunteers.append({
            "volunteer": volunteer,
            "score": score,
            "distance": distance,
            "matched_skills": matched_skills,
            "reason": final_reason,
        })

    # ---------------------------------
    # FALLBACK LOGIC
    # (relaxed distance filter)
    # ---------------------------------

    if not scored_volunteers:
        scored_volunteers = fallback_volunteers

    # ---------------------------------
    # SORT + SELECT TOP VOLUNTEERS
    # ---------------------------------

    scored_volunteers.sort(
        key=lambda x: x["score"],
        reverse=True
    )

    selected = scored_volunteers[:remaining_needed]

    if not selected:
        return []

    allocated = []

    # ---------------------------------
    # FINAL ASSIGNMENT
    # ---------------------------------

    try:
        for item in selected:
            volunteer = item["volunteer"]

            if not volunteer.availability:
                continue

            apply_volunteer_assignment(volunteer, request, db)
            allocated.append(item)

        db.commit()

    except Exception as e:
        db.rollback()
        raise e

    # refresh updated objects
    for item in allocated:
        db.refresh(item["volunteer"])

    db.refresh(request)

    return allocated


# =====================================
# VOLUNTEER-SIDE RECOMMENDATIONS
# =====================================

def recommend_requests_for_volunteer(volunteer_id: int, db: Session):
    """
    Recommend open disaster requests for a volunteer based on:
    1. Skills (highest priority)
    2. Location (district / state match)
    3. Distance (closer is better)
    4. Experience (lowest priority)
    """
    volunteer = db.query(Volunteers).filter(Volunteers.id == volunteer_id).first()
    if not volunteer:
        return None

    open_requests = (
        db.query(Requests)
        .filter(
            Requests.status.notin_(["completed", "cancelled"]),
            Requests.is_fulfilled == False,
        )
        .all()
    )

    volunteer_skills = parse_skills(volunteer.skills)
    vol_district = (volunteer.district or "").strip().lower()
    vol_state = (volunteer.state or "").strip().lower()

    recommendations = []

    for req in open_requests:
        req_skills = parse_skills(req.required_skills)
        matched_skills = count_matched_skills(req_skills, volunteer_skills)

        # 1. Skills (highest priority)
        skill_score = matched_skills * 100

        # 2. Urgency priority
        urgency_key = (req.urgency or "medium").strip().lower()
        urgency_score = RECOMMEND_URGENCY_BONUS.get(urgency_key, 10)

        # 3. Location (district / state)
        req_district = (req.district or "").strip().lower()
        req_state = (req.state or "").strip().lower()
        location_match = None
        location_score = 0
        if vol_district and req_district and vol_district == req_district:
            location_match = "district"
            location_score = 40
        elif vol_state and req_state and vol_state == req_state:
            location_match = "state"
            location_score = 20

        # 4. Distance
        distance = calculate_distance(
            volunteer.latitude,
            volunteer.longitude,
            req.latitude,
            req.longitude,
        )
        distance_score = max(0.0, MAX_DISTANCE - distance) * 0.5

        total_score = round(
            skill_score + urgency_score + location_score + distance_score, 2
        )

        reasons = []
        if matched_skills > 0:
            reasons.append(f"{matched_skills} skill match(es)")
        if urgency_key in ("critical", "high"):
            reasons.append(f"{urgency_key.capitalize()} urgency")
        if location_match == "district":
            reasons.append("Same district")
        elif location_match == "state":
            reasons.append("Same state")
        if distance < MAX_DISTANCE:
            reasons.append(f"{round(distance, 1)} km away")

        recommendations.append({
            "id": req.id,
            "title": req.title,
            "description": req.description,
            "district": req.district,
            "state": req.state,
            "address": req.address,
            "contact_name": req.contact_name,
            "contact_phone": req.contact_phone,
            "mission_category": req.mission_category,
            "start_datetime": req.start_datetime,
            "estimated_duration": req.estimated_duration,
            "is_immediate": req.is_immediate,
            "transport_requirement": req.transport_requirement,
            "equipment_needed": req.equipment_needed,
            "safety_notes": req.safety_notes,
            "latitude": req.latitude,
            "longitude": req.longitude,
            "image_url": req.image_url,
            "urgency": req.urgency,
            "required_skills": req.required_skills,
            "volunteers_required": req.volunteers_required,
            "status": req.status,
            "ngo_id": req.ngo_id,
            "recommendation_score": total_score,
            "matched_skills": matched_skills,
            "location_match": location_match,
            "distance_km": round(distance, 2),
            "reason": " • ".join(reasons) if reasons else "Open disaster request",
        })

    recommendations.sort(key=lambda item: item["recommendation_score"], reverse=True)
    return recommendations
