from app.services.allocation_service import (
    MATCH_WEIGHTS,
    MAX_DISTANCE,
    URGENCY_WEIGHT,
    calculate_distance,
    count_matched_skills,
    parse_skills,
)


def _has_own_transport(transport: str | None) -> bool:
    t = (transport or "").strip().lower()
    if not t:
        return False
    return any(
        term in t
        for term in ("2-wheeler", "two-wheeler", "bike", "4-wheeler", "car", "van", "vehicle")
    )


def _transport_bonus(request, volunteer) -> float:
    req_t = (getattr(request, "transport_requirement", None) or "").strip().lower()
    vol_has_vehicle = _has_own_transport(getattr(volunteer, "transport", None))

    if not req_t or "any" in req_t or "public transit" in req_t or "ngo provides" in req_t:
        return MATCH_WEIGHTS["transport"] * 0.5 if vol_has_vehicle else 0.0
    if vol_has_vehicle:
        return MATCH_WEIGHTS["transport"]
    return 0.0


def match_volunteers(request, volunteers):
    """
    Rank volunteers for a mission using configurable weighted scoring:
    skills, availability, Haversine distance, transport compatibility,
    active workload penalty, and urgency multiplier.
    """
    results = []
    req_skills = parse_skills(request.required_skills)
    urgency = (getattr(request, "urgency", "medium") or "medium").strip().lower()
    urgency_multiplier = URGENCY_WEIGHT.get(urgency, 1)

    for v in volunteers:
        vol_skills = parse_skills(v.skills)
        matched_count = count_matched_skills(req_skills, vol_skills)

        # Skills
        score = matched_count * MATCH_WEIGHTS["skill"]

        # Availability
        is_free = bool(v.availability and v.assigned_request_id is None)
        if is_free:
            score += MATCH_WEIGHTS["availability"]

        # Skip candidates with neither skill match nor free availability
        if score <= 0:
            continue

        # Haversine distance bonus
        distance_km = calculate_distance(
            getattr(v, "latitude", None),
            getattr(v, "longitude", None),
            getattr(request, "latitude", None),
            getattr(request, "longitude", None),
        )
        distance_bonus = max(0.0, MAX_DISTANCE - distance_km) * MATCH_WEIGHTS["distance"]
        score += distance_bonus

        # Transport compatibility bonus
        transport_bonus = _transport_bonus(request, v)
        score += transport_bonus

        # Workload penalty
        active_tasks = getattr(v, "active_tasks", 0) or 0
        workload_penalty = active_tasks * MATCH_WEIGHTS["workload"]
        score = max(0.0, score - workload_penalty)

        # Urgency multiplier
        score = round(score * urgency_multiplier, 2)

        results.append({
            "volunteer": {
                "id": v.id,
                "name": v.name,
                "skills": v.skills,
                "district": v.district,
                "state": v.state,
                "transport": v.transport,
                "availability": v.availability,
                "active_tasks": active_tasks,
                "assigned_request_id": v.assigned_request_id,
            },
            "matched_skills": matched_count,
            "distance_km": round(distance_km, 2),
            "transport_bonus": round(transport_bonus, 2),
            "workload_penalty": round(workload_penalty, 2),
            "urgency_multiplier": urgency_multiplier,
            "score": score,
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    return results
