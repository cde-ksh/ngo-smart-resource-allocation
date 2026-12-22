from sqlalchemy import Column, String, Text, Integer, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql import func
from ..database import Base


class FieldReports(Base):
    __tablename__ = "field_reports"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    request_id = Column(Integer, ForeignKey("ngo_requests.id"), nullable=True)
    volunteer_id = Column(Integer, ForeignKey("volunteers.id"), nullable=True)

    beneficiaries_helped = Column(Integer, nullable=False)
    notes = Column(Text, nullable=True)
    proof_verified = Column(Boolean, nullable=False, default=False)
    proof_label = Column(String(255), nullable=True)
    proof_image_url = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    submitted_at = Column(TIMESTAMP, nullable=False, server_default=func.now())

    request = relationship("Requests", back_populates="field_reports")
