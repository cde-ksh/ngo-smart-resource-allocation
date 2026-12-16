from app.services.allocation_service import parse_skills, count_matched_skills


def match_volunteers(request, volunteers):
    results = []

    req_skills = parse_skills(request.required_skills)

    for v in volunteers:
        vol_skills = parse_skills(v.skills)

        score = 0

        matched_count = count_matched_skills(req_skills, vol_skills)
        if matched_count > 0:
            score += matched_count * 50

        if v.availability and v.assigned_request_id is None:
            score += 20

        if score > 0:
            results.append({
                "volunteer": {
                    "id": v.id,
                    "name": v.name,
                    "skills": v.skills,
                    "district": v.district,
                    "state": v.state,
                    "transport": v.transport,
                    "availability": v.availability,
                    "assigned_request_id": v.assigned_request_id,
                },
                "matched_skills": matched_count,
                "score": score,
            })

    results.sort(
        key=lambda x: x["score"],
        reverse=True,
    )

    return results
