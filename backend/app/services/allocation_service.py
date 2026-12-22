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
    "workload": _env_float("MATCH_WEIGHT_WORKLOAD", 10),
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


def calculate_volunteer_score(
    volunteer,
    request,
    req_skills
):
    score = 0

    volunteer_skills = parse_skills(volunteer.skills)

    # ---------------------------------
    # SKILL MATCHING
    # ---------------------------------

    matched_skills = count_matched_skills(req_skills, volunteer_skills)

    if matched_skills == 0 and getattr(request, "urgency", "medium") not in ("high", "critical"):
        return None

    score += matched_skills * WEIGHTS["skill"]

    # ---------------------------------
    # DISTANCE SCORE
    # ---------------------------------

    distance = calculate_distance(
        volunteer.latitude,
        volunteer.longitude,
        request.latitude,
        request.longitude,
    )

    distance_score = max(
        0,
        (MAX_DISTANCE - distance)
    )

    score += distance_score * WEIGHTS["distance"]

    # ---------------------------------
    # EXPERIENCE SCORE
    # ---------------------------------

    completed_tasks = getattr(
        volunteer,
        "completed_tasks",
        0
    )

    score += completed_tasks * WEIGHTS["experience"]

    # ---------------------------------
    # WORKLOAD PENALTY
    # ---------------------------------

    active_tasks = getattr(
        volunteer,
        "active_tasks",
        0
    )

    score -= active_tasks * WEIGHTS["workload"]

    # ---------------------------------
    # CONTEXT SCORE
    # ---------------------------------

    district = (
        getattr(request, "district", "") or ""
    ).strip().lower()

    population = population_map.get(
        district,
        0
    )

    rainfall = rainfall_map.get(
        district,
        0
    )

    if population > 10_000_000:
        score += 15 * WEIGHTS["population"]
    elif population > 1_000_000:
        score += 10 * WEIGHTS["population"]
    elif population > 500_000:
        score += 5 * WEIGHTS["population"]

    if rainfall > 200:
        score += 15 * WEIGHTS["rainfall"]
    elif rainfall > 100:
        score += 10 * WEIGHTS["rainfall"]
    elif rainfall > 50:
        score += 5 * WEIGHTS["rainfall"]

    # ---------------------------------
    # URGENCY MULTIPLIER
    # ---------------------------------

    urgency_multiplier = URGENCY_WEIGHT.get(
        request.urgency,
        1
    )

    score *= urgency_multiplier

    return (
        score,
        distance,
        matched_skills,
        population,
        rainfall,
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

    req_skills = parse_skills(request.required_skills)

    # ---------------------------------
    # FETCH AVAILABLE VOLUNTEERS
    # ---------------------------------

    available_volunteers = (
        db.query(Volunteers)
        .filter(
            Volunteers.availability == True,
            Volunteers.assigned_request_id == None,
        )
        .all()
    )

    scored_volunteers = []
    fallback_volunteers = []

    # ---------------------------------
    # SINGLE-PASS SCORING
    # ---------------------------------

    for volunteer in available_volunteers:

        active_tasks = getattr(
            volunteer,
            "active_tasks",
            0
        ) or 0

        # skip overloaded volunteers
        if active_tasks >= MAX_TASKS:
            continue

        result = calculate_volunteer_score(
            volunteer,
            request,
            req_skills
        )

        if result is None:
            continue

        (
            score,
            distance,
            matched_skills,
            population,
            rainfall,
        ) = result

        # collect out-of-range candidates in case no nearby volunteers qualify
        if distance > MAX_DISTANCE:
            fallback_volunteers.append({
                "volunteer": volunteer,
                "score": round(score, 2),
                "distance": round(distance, 2),
                "matched_skills": matched_skills,
                "reason": "fallback allocation",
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
            "score": round(score, 2),
            "distance": round(distance, 2),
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

    selected = scored_volunteers[:required]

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
    completed_tasks = getattr(volunteer, "completed_tasks", 0) or 0

    recommendations = []

    for req in open_requests:
        req_skills = parse_skills(req.required_skills)
        matched_skills = count_matched_skills(req_skills, volunteer_skills)

        # 1. Skills (highest priority)
        skill_score = matched_skills * 100

        # 2. Location (district / state)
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

        # 3. Distance
        distance = calculate_distance(
            volunteer.latitude,
            volunteer.longitude,
            req.latitude,
            req.longitude,
        )
        distance_score = max(0.0, MAX_DISTANCE - distance) * 0.5

        # 4. Experience (lowest priority)
        experience_score = min(completed_tasks, 20) * 0.25

        total_score = round(
            skill_score + location_score + distance_score + experience_score, 2
        )

        reasons = []
        if matched_skills > 0:
            reasons.append(f"{matched_skills} skill match(es)")
        if location_match == "district":
            reasons.append("Same district")
        elif location_match == "state":
            reasons.append("Same state")
        if distance < MAX_DISTANCE:
            reasons.append(f"{round(distance, 1)} km away")
        if completed_tasks > 0:
            reasons.append(f"{completed_tasks} completed task(s)")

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
