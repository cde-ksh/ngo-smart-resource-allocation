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
