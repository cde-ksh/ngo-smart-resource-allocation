from app.services.allocation_service import (
    MAX_DISTANCE,
    parse_skills,
    score_volunteer_for_request,
)


def match_volunteers(request, volunteers):
    """
    Rank only genuinely favourable volunteers for a mission:
    - known coordinates within MAX_DISTANCE km
    - at least 1 matched skill
    Uses the shared weighted scoring function so preview matches
    auto-allocation exactly.
    """
    results = []
    req_skills = parse_skills(getattr(request, "required_skills", None))

    for v in volunteers:
        scored = score_volunteer_for_request(
            v,
            request,
            req_skills=req_skills,
            allow_unskilled_urgent=False,
        )
        if scored is None:
            continue

        # Only recommend nearby volunteers with real skill overlap
        if (
            scored.get("missing_coords")
            or scored["distance_km"] > MAX_DISTANCE
            or scored["matched_skills"] < 1
        ):
            continue

        active_tasks = getattr(v, "active_tasks", 0) or 0
        reason_parts = []
        if scored["matched_skills"] > 0:
            reason_parts.append(
                f"{scored['matched_skills']} skill match"
                + ("es" if scored["matched_skills"] > 1 else "")
            )
        if scored.get("missing_coords"):
            reason_parts.append("location unknown")
        elif scored["distance_km"] < 10:
            reason_parts.append(f"nearby ({scored['distance_km']} km)")
        else:
            reason_parts.append(f"{scored['distance_km']} km away")
        if scored["transport_bonus"] > 0:
            reason_parts.append("transport ready")
        if active_tasks == 0:
            reason_parts.append("low workload")
        else:
            reason_parts.append(f"{active_tasks} active task" + ("s" if active_tasks > 1 else ""))
        if scored["experience_bonus"] > 0:
            reason_parts.append("experienced")
        reason = " • ".join(reason_parts) if reason_parts else "available volunteer"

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
            "matched_skills": scored["matched_skills"],
            "distance_km": scored["distance_km"],
            "transport_bonus": scored["transport_bonus"],
            "experience_bonus": scored["experience_bonus"],
            "workload_penalty": scored["workload_penalty"],
            "urgency_multiplier": scored["urgency_multiplier"],
            "reason": reason,
            "score": scored["score"],
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    return results
