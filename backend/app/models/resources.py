from sqlalchemy import Column, String, Integer, ForeignKey, Enum, Date
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql import func
from ..database import Base


class Resources(Base):
    __tablename__ = "resources"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    name = Column(String(200), nullable=False)
    category = Column(
        Enum("food", "medicines", "clothing", "shelter", "essentials", name="resource_categories"),
        nullable=False,
        default="essentials",
    )
    quantity = Column(Integer, nullable=False, default=0)
    unit = Column(String(50), nullable=False, default="units")
    batch_code = Column(String(100), nullable=True)
    expiry_date = Column(Date, nullable=True)
    storage_hub = Column(String(200), nullable=True)
    low_stock_threshold = Column(Integer, nullable=True)
    district = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    ngo_id = Column(Integer, ForeignKey("ngos.id"), nullable=True)
    updated_at = Column(TIMESTAMP, nullable=False, server_default=func.now(), onupdate=func.now())


class ResourceAllocations(Base):
    __tablename__ = "resource_allocations"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    resource_id = Column(Integer, ForeignKey("resources.id"), nullable=False)
    request_id = Column(Integer, ForeignKey("ngo_requests.id"), nullable=False)
    quantity_allocated = Column(Integer, nullable=False)
    allocated_at = Column(TIMESTAMP, nullable=False, server_default=func.now())


class RequestSupplyNeeds(Base):
    __tablename__ = "request_supply_needs"

    id = Column(Integer, primary_key=True, autoincrement=True, nullable=False)
    request_id = Column(Integer, ForeignKey("ngo_requests.id"), nullable=False)
    category = Column(
        Enum("food", "medicines", "clothing", "shelter", "essentials", name="supply_need_categories"),
        nullable=False,
        default="essentials",
    )
    quantity_needed = Column(Integer, nullable=False, default=1)
    quantity_fulfilled = Column(Integer, nullable=False, default=0)
    unit = Column(String(50), nullable=False, default="units")
