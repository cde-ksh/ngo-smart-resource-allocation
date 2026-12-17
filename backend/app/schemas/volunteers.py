import re
import socket
from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
PHONE_REGEX = re.compile(r"^\+?[0-9]{10,15}$")


def validate_phone_value(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = re.sub(r"[\s\-()]+", "", value.strip())
    if not PHONE_REGEX.match(cleaned):
        raise ValueError(
            "Invalid phone number. Must contain 10 to 15 digits (optional leading +)."
        )
    return cleaned


def validate_email_value(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if ".." in cleaned or not EMAIL_REGEX.match(cleaned):
        raise ValueError("Invalid email address format.")
    return cleaned.lower()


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

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2 or not re.match(r"^[a-zA-Z\s.'-]+$", cleaned):
            raise ValueError("Please enter a valid full name (at least 2 letters).")
        return cleaned

    @field_validator("district", "state")
    @classmethod
    def check_location_fields(cls, v: Optional[str]) -> Optional[str]:
        if v is None or len(v.strip()) < 2 or not re.match(r"^[a-zA-Z\s.'-]+$", v.strip()):
            raise ValueError("Please enter a valid district and state (at least 2 letters).")
        return v.strip()

    @field_validator("address")
    @classmethod
    def check_address(cls, v: Optional[str]) -> Optional[str]:
        if v is None or len(v.strip()) < 5:
            raise ValueError("Please enter a valid address (at least 5 characters).")
        return v.strip()

    @field_validator("skills")
    @classmethod
    def check_skills(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Please enter at least one valid skill.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        return validate_phone_value(v)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: Optional[str]) -> Optional[str]:
        return validate_email_value(v)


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

    @field_validator("name")
    @classmethod
    def check_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2 or not re.match(r"^[a-zA-Z\s.'-]+$", cleaned):
            raise ValueError("Please enter a valid full name (at least 2 letters).")
        return cleaned

    @field_validator("district", "state")
    @classmethod
    def check_location_fields(cls, v: Optional[str]) -> Optional[str]:
        if v is None or len(v.strip()) < 2 or not re.match(r"^[a-zA-Z\s.'-]+$", v.strip()):
            raise ValueError("Please enter a valid district and state (at least 2 letters).")
        return v.strip()

    @field_validator("address")
    @classmethod
    def check_address(cls, v: Optional[str]) -> Optional[str]:
        if v is None or len(v.strip()) < 5:
            raise ValueError("Please enter a valid address (at least 5 characters).")
        return v.strip()

    @field_validator("skills")
    @classmethod
    def check_skills(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Please enter at least one valid skill.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: Optional[str]) -> Optional[str]:
        return validate_phone_value(v)

    @field_validator("email")
    @classmethod
    def check_email(cls, v: Optional[str]) -> Optional[str]:
        return validate_email_value(v)


class VolunteerLoginRequest(BaseModel):
    email: str = Field(..., min_length=1)
    name: Optional[str] = None

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        validated = validate_email_value(v)
        if not validated:
            raise ValueError("Email is required.")
        return validated
