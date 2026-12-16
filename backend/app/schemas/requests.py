from pydantic import BaseModel, Field
from typing import Optional, Literal


UrgencyLevel = Literal["low", "medium", "high", "critical"]
RequestStatus = Literal["pending", "assigned", "completed", "cancelled"]


class RequestCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1)
    urgency: UrgencyLevel = "high"
    volunteers_required: int = Field(..., ge=1)
    required_skills: str = Field(..., min_length=1, max_length=200)
    district: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ngo_id: Optional[int] = None


class RequestUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, min_length=1)
    urgency: Optional[UrgencyLevel] = None
    volunteers_required: Optional[int] = Field(None, ge=1)
    required_skills: Optional[str] = Field(None, min_length=1, max_length=200)
    district: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: Optional[RequestStatus] = None
    is_fulfilled: Optional[bool] = None
    ngo_id: Optional[int] = None
