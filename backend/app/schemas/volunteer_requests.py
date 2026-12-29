from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class MediaItem(BaseModel):
    url: str
    type: Literal["image", "video"]
    name: Optional[str] = None


class VolunteerRequestCreate(BaseModel):
    request_type: Literal["mission", "requirement"] = "mission"
    title: str = Field(..., min_length=3, max_length=200)
    description: Optional[str] = Field(None, max_length=4000)
    urgency: Optional[Literal["low", "medium", "high", "critical"]] = None
    district: Optional[str] = Field(None, max_length=100)
    state: Optional[str] = Field(None, max_length=100)
    address: Optional[str] = Field(None, max_length=300)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    required_skills: Optional[str] = Field(None, max_length=300)
    items_needed: Optional[str] = Field(None, max_length=500)
    volunteers_needed: Optional[int] = Field(None, ge=1, le=500)
    media_urls: Optional[list[MediaItem]] = None
    voice_audio_url: Optional[str] = Field(None, max_length=500)
    voice_transcript: Optional[str] = Field(None, max_length=10000)


class VolunteerRequestReview(BaseModel):
    status: Literal["approved", "rejected"]
    review_note: Optional[str] = Field(None, max_length=1000)
    promote_to_mission: bool = False


class VolunteerRequestOut(BaseModel):
    id: int
    volunteer_id: int
    volunteer_name: Optional[str] = None
    request_type: str
    title: str
    description: Optional[str] = None
    urgency: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    required_skills: Optional[str] = None
    items_needed: Optional[str] = None
    volunteers_needed: Optional[int] = None
    media_urls: list[MediaItem] = []
    voice_audio_url: Optional[str] = None
    voice_transcript: Optional[str] = None
    status: str
    reviewed_by_ngo_id: Optional[int] = None
    review_note: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
