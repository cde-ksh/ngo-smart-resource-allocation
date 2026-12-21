from pydantic import BaseModel, Field, model_validator
from typing import Optional, Literal


UrgencyLevel = Literal["low", "medium", "high", "critical"]
RequestStatus = Literal["pending", "assigned", "completed", "cancelled"]


class RequestCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1)
    urgency: UrgencyLevel = "high"
    volunteers_required: Optional[int] = Field(None, ge=1)
    required_skills: str = Field(..., min_length=1, max_length=200)
    district: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: Optional[str] = Field(None, max_length=500)
    ngo_id: Optional[int] = None

    @model_validator(mode="after")
    def require_count_for_non_urgent(self):
        if self.urgency in ("low", "medium") and self.volunteers_required is None:
            raise ValueError(
                "Number of people required must be specified for low and medium priority missions."
            )
        return self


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
    image_url: Optional[str] = Field(None, max_length=500)
    ngo_id: Optional[int] = None
