from sqlalchemy import Column, Integer, ForeignKey, Enum
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql import func
from ..database import Base


class VolunteerAssignments(Base):
    __tablename__ = "volunteer_assignments"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    volunteer_id = Column(Integer, ForeignKey("volunteers.id"), nullable=False)
    request_id = Column(Integer, ForeignKey("ngo_requests.id"), nullable=False)
    status = Column(
        Enum("active", "completed", name="assignment_status"),
        nullable=False,
        default="active",
    )
    assigned_at = Column(TIMESTAMP, nullable=False, server_default=func.now())
