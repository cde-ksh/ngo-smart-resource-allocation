from sqlalchemy import Column, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func

from app.database import Base


class VolunteerRequests(Base):
    __tablename__ = "volunteer_requests"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    volunteer_id = Column(Integer, ForeignKey("volunteers.id"), nullable=False, index=True)
    request_type = Column(
        Enum("mission", "requirement", name="volunteer_request_types"),
        nullable=False,
        default="mission",
    )
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    urgency = Column(
        Enum("low", "medium", "high", "critical", name="volunteer_request_urgencies"),
        nullable=True,
        default=None,
    )
    district = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    address = Column(String(300), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    required_skills = Column(String(300), nullable=True)
    items_needed = Column(String(500), nullable=True)
    volunteers_needed = Column(Integer, nullable=True, default=None)
    media_urls = Column(Text, nullable=True)
    voice_audio_url = Column(String(500), nullable=True)
    voice_transcript = Column(Text, nullable=True)
    status = Column(
        Enum("pending", "approved", "rejected", name="volunteer_request_statuses"),
        nullable=False,
        default="pending",
    )
    reviewed_by_ngo_id = Column(Integer, ForeignKey("ngos.id"), nullable=True)
    review_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
