from sqlalchemy import Column, String, Text, Integer, Float, Boolean, Enum, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql import func
from ..database import Base


class Requests(Base):
    __tablename__ = "ngo_requests"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)

    district = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    address = Column(String(500), nullable=True)
    contact_name = Column(String(150), nullable=True)
    contact_phone = Column(String(20), nullable=True)
    mission_category = Column(String(100), nullable=True)
    start_datetime = Column(String(50), nullable=True)
    estimated_duration = Column(String(100), nullable=True)
    is_immediate = Column(Boolean, nullable=False, default=True)
    transport_requirement = Column(String(100), nullable=True)
    equipment_needed = Column(String(500), nullable=True)
    safety_notes = Column(Text, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    image_url = Column(String(500), nullable=True)

    urgency = Column(
        Enum("low", "medium", "high", "critical", name="urgency_levels"),
        nullable=False,
        default="high",
    )

    required_skills = Column(String(200), nullable=False)
    volunteers_required = Column(Integer, nullable=False)

    requested_at = Column(TIMESTAMP, nullable=False, server_default=func.now())

    status = Column(
        Enum("pending", "assigned", "completed", "cancelled", name="request_status"),
        nullable=False,
        default="pending",
    )

    is_fulfilled = Column(Boolean, nullable=False, default=False)
    assigned_at = Column(TIMESTAMP, nullable=True)

    ngo_id = Column(Integer, ForeignKey("ngos.id"), nullable=True)

    volunteers = relationship("Volunteers", back_populates="request")
    ngo = relationship("NGOs", back_populates="requests")
    field_reports = relationship("FieldReports", back_populates="request")
