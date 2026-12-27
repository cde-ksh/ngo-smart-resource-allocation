from sqlalchemy import Column, String, Text, Integer
from sqlalchemy.orm import relationship
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql import func
from ..database import Base


class NGOs(Base):
    __tablename__ = "ngos"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    organization_name = Column(String(200), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    location = Column(String(255), nullable=True, default="New Delhi, India")
    website = Column(String(255), nullable=True)
    phone = Column(String(30), nullable=True)
    registration_number = Column(String(100), nullable=True)
    focus_area = Column(String(200), nullable=True)
    address = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    logo_url = Column(String(500), nullable=True)
    status = Column(String(50), nullable=False, default="Verified Provider")
    created_at = Column(TIMESTAMP, nullable=False, server_default=func.now())

    requests = relationship("Requests", back_populates="ngo")
