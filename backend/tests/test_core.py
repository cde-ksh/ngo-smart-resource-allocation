import sys
import os
import unittest
from types import SimpleNamespace

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.utils.auth import (
    clear_revoked_tokens,
    create_access_token,
    revoke_access_token,
    verify_access_token,
)
from app.routes.volunteers import _serialize_volunteer
from app.services.allocation_service import (
    MATCH_WEIGHTS,
    RECOMMEND_URGENCY_BONUS,
    URGENCY_WEIGHT,
    WEIGHTS,
    calculate_distance,
    count_matched_skills,
    parse_skills,
    score_volunteer_for_request,
)
from app.services.matching import match_volunteers


class TestAuthAndRevocation(unittest.TestCase):
    def setUp(self):
        clear_revoked_tokens()

    def test_token_roundtrip_and_jti(self):
        token = create_access_token(42, "volunteer")
        payload = verify_access_token(token)
        self.assertIsNotNone(payload)
        self.assertEqual(payload["sub"], 42)
        self.assertEqual(payload["role"], "volunteer")
        self.assertTrue(payload.get("jti"))

    def test_revoked_token_is_rejected(self):
        token = create_access_token(7, "ngo")
        self.assertIsNotNone(verify_access_token(token))
        self.assertTrue(revoke_access_token(token))
        self.assertIsNone(verify_access_token(token))
        # Revoking twice returns False since it's already invalid
        self.assertFalse(revoke_access_token(token))

    def test_tampered_token_is_rejected(self):
        token = create_access_token(1, "ngo")
        self.assertIsNone(verify_access_token(token + "x"))


class TestVolunteerContactScoping(unittest.TestCase):
    def _make_volunteer(self):
        return SimpleNamespace(
            id=10,
            name="Aarav Sharma",
            phone="9876543210",
            email="aarav@example.com",
            address="12 MG Road, New Delhi",
            skills="First Aid, Medical Aid",
            role="Medical Volunteer",
            availability=True,
            registered=None,
            state="Delhi",
            district="New Delhi",
            transport="Own 2-Wheeler (Bike)",
            latitude=28.6139,
            longitude=77.2090,
            active_tasks=0,
            completed_tasks=3,
            assigned_request_id=None,
        )

    def test_contact_included_for_authorized_viewer(self):
        data = _serialize_volunteer(self._make_volunteer(), include_contact=True)
        self.assertEqual(data["email"], "aarav@example.com")
        self.assertEqual(data["phone"], "9876543210")
        self.assertEqual(data["address"], "12 MG Road, New Delhi")

    def test_contact_redacted_for_other_volunteer(self):
        data = _serialize_volunteer(self._make_volunteer(), include_contact=False)
        self.assertIsNone(data["email"])
        self.assertIsNone(data["phone"])
        self.assertIsNone(data["address"])
        self.assertEqual(data["name"], "Aarav Sharma")
        self.assertEqual(data["skills"], "First Aid, Medical Aid")


class TestMatchingAndWeights(unittest.TestCase):
    def test_weights_config_present(self):
        for key in ("skill", "distance", "experience", "workload"):
            self.assertIn(key, WEIGHTS)
        for key in ("skill", "availability", "distance", "transport", "workload"):
            self.assertIn(key, MATCH_WEIGHTS)
        self.assertGreater(URGENCY_WEIGHT["critical"], URGENCY_WEIGHT["low"])

    def test_skill_synonym_matching(self):
        req = parse_skills("Medical Aid, Food Distribution")
        vol = parse_skills("First Aid, Cooking")
        self.assertEqual(count_matched_skills(req, vol), 2)

    def test_distance_calculation(self):
        # Same point should be 0 km
        self.assertAlmostEqual(calculate_distance(28.6, 77.2, 28.6, 77.2), 0.0, places=3)
        # Missing coordinates falls back to MAX_DISTANCE
        self.assertEqual(calculate_distance(None, 77.2, 28.6, 77.2), 50.0)

    def test_match_volunteers_factors_distance_transport_workload_urgency(self):
        request_high = SimpleNamespace(
            required_skills="First Aid",
            urgency="critical",
            transport_requirement="Own 4-Wheeler (Car)",
            latitude=28.6139,
            longitude=77.2090,
        )
        request_low = SimpleNamespace(
            required_skills="First Aid",
            urgency="low",
            transport_requirement="Own 4-Wheeler (Car)",
            latitude=28.6139,
            longitude=77.2090,
        )
        near_idle_car = SimpleNamespace(
            id=1,
            name="Near Idle Car",
            skills="First Aid",
            district="New Delhi",
            state="Delhi",
            transport="Own 4-Wheeler (Car)",
            availability=True,
            active_tasks=0,
            assigned_request_id=None,
            latitude=28.6200,
            longitude=77.2100,
        )
        far_busy_foot = SimpleNamespace(
            id=2,
            name="Farther Busy Foot",
            skills="First Aid",
            district="Gurugram",
            state="Haryana",
            transport="Public Transit",
            availability=True,
            active_tasks=2,
            assigned_request_id=None,
            latitude=28.4595,
            longitude=77.0266,
        )

        ranked_high = match_volunteers(request_high, [far_busy_foot, near_idle_car])
        ranked_low = match_volunteers(request_low, [far_busy_foot, near_idle_car])

        self.assertEqual(ranked_high[0]["volunteer"]["id"], 1)
        self.assertGreater(ranked_high[0]["score"], ranked_high[1]["score"])
        self.assertGreater(ranked_high[0]["transport_bonus"], ranked_high[1]["transport_bonus"])
        self.assertGreater(ranked_high[1]["workload_penalty"], ranked_high[0]["workload_penalty"])
        self.assertGreater(ranked_high[0]["score"], ranked_low[0]["score"])

    def test_preview_and_allocation_scores_match_exactly(self):
        req = SimpleNamespace(
            required_skills="Medical Aid",
            urgency="high",
            district="New Delhi",
            transport_requirement="Own 2-Wheeler (Bike)",
            latitude=28.6139,
            longitude=77.2090,
        )
        vol = SimpleNamespace(
            id=5,
            name="Priya",
            skills="First Aid",
            district="New Delhi",
            state="Delhi",
            transport="Own 2-Wheeler (Bike)",
            availability=True,
            active_tasks=1,
            completed_tasks=4,
            assigned_request_id=None,
            latitude=28.6200,
            longitude=77.2100,
        )
        preview = match_volunteers(req, [vol])[0]
        direct = score_volunteer_for_request(vol, req)
        self.assertEqual(preview["score"], direct["score"])
        self.assertEqual(preview["distance_km"], direct["distance_km"])
        self.assertEqual(preview["transport_bonus"], direct["transport_bonus"])
        self.assertEqual(preview["experience_bonus"], direct["experience_bonus"])

    def test_missing_coords_flagged_and_recommendation_urgency(self):
        req = SimpleNamespace(
            required_skills="Medical Aid",
            urgency="critical",
            district="Delhi",
            transport_requirement="",
            latitude=28.6139,
            longitude=77.2090,
        )
        vol_no_coords = SimpleNamespace(
            id=9,
            name="No Coords",
            skills="Medical Aid",
            district="Delhi",
            state="Delhi",
            transport="",
            availability=True,
            active_tasks=0,
            completed_tasks=0,
            assigned_request_id=None,
            latitude=None,
            longitude=None,
        )
        scored = score_volunteer_for_request(vol_no_coords, req)
        self.assertTrue(scored["missing_coords"])
        self.assertGreater(
            RECOMMEND_URGENCY_BONUS["critical"],
            RECOMMEND_URGENCY_BONUS["low"],
        )

    def test_far_or_unskilled_volunteers_excluded_from_recommendations(self):
        req = SimpleNamespace(
            required_skills="Flood Rescue, Medical Aid",
            urgency="critical",
            district="East Delhi",
            transport_requirement="",
            latitude=28.6279,
            longitude=77.2947,
        )
        local_match = SimpleNamespace(
            id=1,
            name="Local Match",
            skills="Flood Rescue",
            district="Noida",
            state="Uttar Pradesh",
            transport="Bike",
            availability=True,
            active_tasks=0,
            completed_tasks=2,
            assigned_request_id=None,
            latitude=28.5355,
            longitude=77.3910,
        )
        far_match = SimpleNamespace(
            id=2,
            name="Kochi Match",
            skills="Flood Rescue, Medical Aid",
            district="Kochi",
            state="Kerala",
            transport="Car",
            availability=True,
            active_tasks=0,
            completed_tasks=8,
            assigned_request_id=None,
            latitude=9.9312,
            longitude=76.2673,
        )
        local_unskilled = SimpleNamespace(
            id=3,
            name="Local Unskilled",
            skills="Counseling",
            district="New Delhi",
            state="Delhi",
            transport="Car",
            availability=True,
            active_tasks=0,
            completed_tasks=5,
            assigned_request_id=None,
            latitude=28.6139,
            longitude=77.2090,
        )
        no_coords = SimpleNamespace(
            id=4,
            name="No Coords",
            skills="Flood Rescue",
            district="Delhi",
            state="Delhi",
            transport="Car",
            availability=True,
            active_tasks=0,
            completed_tasks=1,
            assigned_request_id=None,
            latitude=None,
            longitude=None,
        )

        ranked = match_volunteers(req, [far_match, local_unskilled, no_coords, local_match])
        self.assertEqual([r["volunteer"]["id"] for r in ranked], [1])


if __name__ == "__main__":
    unittest.main()
