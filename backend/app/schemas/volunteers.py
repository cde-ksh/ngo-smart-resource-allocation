from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class VolunteerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    phone: str = Field(..., min_length=1, max_length=20)
    email: Optional[str] = None
    address: Optional[str] = None
    skills: str = Field(..., min_length=1, max_length=1000)
    role: Optional[str] = None
    availability: Optional[bool] = True
    registered: Optional[datetime] = None
    state: Optional[str] = None
    district: Optional[str] = None
    transport: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class VolunteerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    phone: Optional[str] = Field(None, min_length=1, max_length=20)
    email: Optional[str] = None
    address: Optional[str] = None
    skills: Optional[str] = Field(None, min_length=1, max_length=1000)
    role: Optional[str] = None
    availability: Optional[bool] = None
    state: Optional[str] = None
    district: Optional[str] = None
    transport: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class VolunteerLoginRequest(BaseModel):
    email: str = Field(..., min_length=1)
    name: Optional[str] = None
