from datetime import date
from typing import Optional, Literal
from pydantic import BaseModel, Field


ResourceCategory = Literal["food", "medicines", "clothing", "shelter", "essentials"]


class ResourceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    category: ResourceCategory = "essentials"
    quantity: int = Field(..., ge=0)
    unit: str = Field("units", min_length=1, max_length=50)
    batch_code: Optional[str] = Field(None, max_length=100)
    expiry_date: Optional[date] = None
    storage_hub: Optional[str] = Field(None, max_length=200)
    low_stock_threshold: Optional[int] = Field(None, ge=0)
    district: Optional[str] = None
    state: Optional[str] = None
    ngo_id: Optional[int] = None


class ResourceUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    category: Optional[ResourceCategory] = None
    quantity: Optional[int] = Field(None, ge=0)
    unit: Optional[str] = Field(None, min_length=1, max_length=50)
    batch_code: Optional[str] = Field(None, max_length=100)
    expiry_date: Optional[date] = None
    storage_hub: Optional[str] = Field(None, max_length=200)
    low_stock_threshold: Optional[int] = Field(None, ge=0)
    district: Optional[str] = None
    state: Optional[str] = None


class ResourceAllocateRequest(BaseModel):
    quantity: int = Field(..., gt=0)


class SupplyNeedCreate(BaseModel):
    category: ResourceCategory = "food"
    quantity_needed: int = Field(..., gt=0)
    unit: str = Field("units", min_length=1, max_length=50)
