from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.field_reports import FieldReports
from app.models.ngos import NGOs
from app.models.requests import Requests
from app.models.volunteers import Volunteers
from app.routes.ngos import _hash_password


def seed_database_if_empty() -> None:
    """Populate initial demo NGOs, volunteers, requests, and field reports if the DB is empty."""
    db: Session = SessionLocal()
    try:
        has_data = (
            db.query(NGOs.id).first() is not None
            or db.query(Volunteers.id).first() is not None
            or db.query(Requests.id).first() is not None
        )
        if has_data:
            return

        ngos = [
            NGOs(
                organization_name="ImpactSync Global Relief",
                email="admin@impactsync.org",
                password_hash=_hash_password("admin123"),
                location="New Delhi, India",
                website="https://impactsync.org",
                status="Verified",
            ),
            NGOs(
                organization_name="Sahayata Disaster Response",
                email="contact@sahayata.org",
                password_hash=_hash_password("sahayata123"),
                location="Mumbai, India",
                website="https://sahayata.org",
                status="Verified",
            ),
        ]
        db.add_all(ngos)
        db.flush()

        volunteers = [
            Volunteers(
                name="Aarav Sharma",
                phone="+91-9810011223",
                email="aarav.sharma@volunteer.org",
                address="Connaught Place, New Delhi",
                skills="Medical Aid, First Aid, Emergency Triage",
                role="Medical Responder",
                availability=True,
                transport="Car",
                state="Delhi",
                district="New Delhi",
                latitude=28.6139,
                longitude=77.2090,
                active_tasks=0,
                completed_tasks=4,
            ),
            Volunteers(
                name="Priya Nair",
                phone="+91-9820022334",
                email="priya.nair@volunteer.org",
                address="Andheri West, Mumbai",
                skills="Food Distribution, Logistics, Shelter Setup",
                role="Logistics Coordinator",
                availability=True,
                transport="Van",
                state="Maharashtra",
                district="Mumbai",
                latitude=19.0760,
                longitude=72.8777,
                active_tasks=0,
                completed_tasks=6,
            ),
            Volunteers(
                name="Rohan Verma",
                phone="+91-9830033445",
                email="rohan.verma@volunteer.org",
                address="Sector 18, Noida",
                skills="Search & Rescue, Water Purification, Medical Aid",
                role="Rescue Specialist",
                availability=True,
                transport="Bike",
                state="Uttar Pradesh",
                district="Noida",
                latitude=28.5355,
                longitude=77.3910,
                active_tasks=0,
                completed_tasks=3,
            ),
            Volunteers(
                name="Ananya Iyer",
                phone="+91-9840044556",
                email="ananya.iyer@volunteer.org",
                address="Indiranagar, Bengaluru",
                skills="Medical Aid, Counseling, Supply Chain",
                role="Field Medic",
                availability=True,
                transport="Car",
                state="Karnataka",
                district="Bengaluru",
                latitude=12.9716,
                longitude=77.5946,
                active_tasks=0,
                completed_tasks=5,
            ),
            Volunteers(
                name="Vikram Rathore",
                phone="+91-9850055667",
                email="vikram.rathore@volunteer.org",
                address="MI Road, Jaipur",
                skills="Food Distribution, Water Purification, Transport",
                role="Supply Driver",
                availability=True,
                transport="Truck",
                state="Rajasthan",
                district="Jaipur",
                latitude=26.9124,
                longitude=75.7873,
                active_tasks=0,
                completed_tasks=2,
            ),
            Volunteers(
                name="Meera Krishnan",
                phone="+91-9860066778",
                email="meera.krishnan@volunteer.org",
                address="Adyar, Chennai",
                skills="Flood Rescue, First Aid, Shelter Setup",
                role="Emergency Responder",
                availability=True,
                transport="Boat / Van",
                state="Tamil Nadu",
                district="Chennai",
                latitude=13.0827,
                longitude=80.2707,
                active_tasks=0,
                completed_tasks=7,
            ),
        ]
        db.add_all(volunteers)
        db.flush()

        requests = [
            Requests(
                title="Yamuna Floodplain Medical & Triage Camp",
                description="Urgent medical kits, first aid, and emergency triage needed for 300 displaced families.",
                district="New Delhi",
                state="Delhi",
                address="Near Yamuna Floodplain Camp, Sector 4",
                contact_name="Dr. Rajesh Mehta",
                contact_phone="+919811223344",
                mission_category="Medical Camp",
                estimated_duration="8 hours",
                transport_requirement="NGO Provides Transport",
                equipment_needed="First-aid kit, gloves, flashlight, ID proof",
                safety_notes="Waterlogged terrain; wear waterproof boots.",
                latitude=28.6304,
                longitude=77.2500,
                urgency="critical",
                required_skills="Medical Aid, First Aid",
                volunteers_required=2,
                status="pending",
                is_fulfilled=False,
                ngo_id=ngos[0].id,
            ),
            Requests(
                title="Mumbai Coastal Shelter & Food Relief",
                description="Cooked meals, dry rations, and temporary tarpaulin shelters required for low-lying wards.",
                district="Mumbai",
                state="Maharashtra",
                address="Low-lying Ward Shelter, Kurla West",
                contact_name="Sunita Rao",
                contact_phone="+919876501234",
                mission_category="Food Distribution",
                estimated_duration="6 hours",
                transport_requirement="Any / Public Transit Accessible",
                equipment_needed="Gloves, water bottle, ID proof",
                safety_notes="Heavy lifting of ration sacks; shaded camp provided.",
                latitude=19.0400,
                longitude=72.8500,
                urgency="high",
                required_skills="Food Distribution, Shelter Setup",
                volunteers_required=2,
                status="pending",
                is_fulfilled=False,
                ngo_id=ngos[1].id,
            ),
            Requests(
                title="Noida Clean Water & Sanitation Drive",
                description="Deploy water purification tablets and hygiene kits to flood-affected sectors.",
                district="Noida",
                state="Uttar Pradesh",
                address="Community Hall, Sector 18",
                contact_name="Amit Verma",
                contact_phone="+919810099887",
                mission_category="Disaster Relief",
                estimated_duration="4 hours",
                transport_requirement="Own 2-Wheeler (Bike)",
                equipment_needed="Sanitizer, mask, ID proof",
                safety_notes="Carry extra drinking water; uneven paths in affected sectors.",
                latitude=28.5700,
                longitude=77.3500,
                urgency="high",
                required_skills="Water Purification, Search & Rescue",
                volunteers_required=1,
                status="pending",
                is_fulfilled=False,
                ngo_id=ngos[0].id,
            ),
            Requests(
                title="Chennai Monsoon Evacuation Support",
                description="Assist elderly residents with evacuation and basic first aid in Adyar basin.",
                district="Chennai",
                state="Tamil Nadu",
                address="Adyar Basin Relief Center",
                contact_name="Priya Krishnan",
                contact_phone="+919840112233",
                mission_category="Disaster Relief",
                estimated_duration="5 hours",
                transport_requirement="NGO Provides Transport",
                equipment_needed="Raincoat, flashlight, first-aid pouch",
                safety_notes="Heavy rain advisory; stay in buddy pairs.",
                latitude=13.0100,
                longitude=80.2500,
                urgency="medium",
                required_skills="Flood Rescue, First Aid",
                volunteers_required=1,
                status="completed",
                is_fulfilled=True,
                ngo_id=ngos[0].id,
            ),
        ]
        db.add_all(requests)
        db.flush()

        reports = [
            FieldReports(
                request_id=requests[3].id,
                volunteer_id=volunteers[5].id,
                beneficiaries_helped=145,
                notes="Evacuated 145 residents to community shelter and distributed 60 first-aid kits.",
                proof_verified=True,
                proof_label="Verified GPS + Field Photo",
                latitude=13.0100,
                longitude=80.2500,
            ),
        ]
        db.add_all(reports)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
