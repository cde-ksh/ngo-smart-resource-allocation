import re
from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Optional, Literal

PHONE_REGEX = re.compile(r"^\+?[0-9]{10,15}$")


def _clean_optional_phone(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = re.sub(r"[\s\-()]+", "", v.strip())
    if not cleaned:
        return None
    if not PHONE_REGEX.match(cleaned):
        raise ValueError("Invalid phone number. Must contain 10 to 15 digits (optional leading +).")
    return cleaned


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
    address: Optional[str] = Field(None, max_length=500)
    contact_name: Optional[str] = Field(None, max_length=150)
    contact_phone: Optional[str] = Field(None, max_length=20)
    mission_category: Optional[str] = Field(None, max_length=100)
    start_datetime: Optional[str] = Field(None, max_length=50)
    estimated_duration: Optional[str] = Field(None, max_length=100)
    is_immediate: Optional[bool] = True
    transport_requirement: Optional[str] = Field(None, max_length=100)
    equipment_needed: Optional[str] = Field(None, max_length=500)
    safety_notes: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: Optional[str] = Field(None, max_length=500)
    ngo_id: Optional[int] = None

    @field_validator("contact_phone")
    @classmethod
    def check_contact_phone(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional_phone(v)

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
    address: Optional[str] = Field(None, max_length=500)
    contact_name: Optional[str] = Field(None, max_length=150)
    contact_phone: Optional[str] = Field(None, max_length=20)
    mission_category: Optional[str] = Field(None, max_length=100)
    start_datetime: Optional[str] = Field(None, max_length=50)
    estimated_duration: Optional[str] = Field(None, max_length=100)
    is_immediate: Optional[bool] = None
    transport_requirement: Optional[str] = Field(None, max_length=100)
    equipment_needed: Optional[str] = Field(None, max_length=500)
    safety_notes: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: Optional[RequestStatus] = None
    is_fulfilled: Optional[bool] = None
    image_url: Optional[str] = Field(None, max_length=500)
    ngo_id: Optional[int] = None

    @field_validator("contact_phone")
    @classmethod
    def check_contact_phone(cls, v: Optional[str]) -> Optional[str]:
        return _clean_optional_phone(v)
