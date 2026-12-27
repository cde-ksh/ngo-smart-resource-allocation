from pydantic import BaseModel, Field, field_validator
from typing import Optional


class NGORegister(BaseModel):
    organization_name: str = Field(..., min_length=1, max_length=200)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)
    location: str = Field(..., min_length=1, max_length=200)
    website: str = Field(..., min_length=1, max_length=255)
    phone: str = Field(..., min_length=1, max_length=30)
    registration_number: str = Field(..., min_length=1, max_length=100)
    focus_area: str = Field(..., min_length=1, max_length=200)
    address: str = Field(..., min_length=1, max_length=500)
    description: str = Field(..., min_length=1)

    @field_validator(
        "organization_name",
        "email",
        "location",
        "website",
        "phone",
        "registration_number",
        "focus_area",
        "address",
        "description",
    )
    @classmethod
    def check_not_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required and cannot be blank.")
        return cleaned


class NGOLogin(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)


class NGOUpdate(BaseModel):
    organization_name: Optional[str] = Field(None, min_length=1, max_length=200)
    email: Optional[str] = Field(None, min_length=3, max_length=255)
    location: Optional[str] = Field(None, max_length=200)
    website: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=30)
    registration_number: Optional[str] = Field(None, max_length=100)
    focus_area: Optional[str] = Field(None, max_length=200)
    address: Optional[str] = Field(None, max_length=500)
    description: Optional[str] = None
    logo_url: Optional[str] = Field(None, max_length=500)


class NGOOut(BaseModel):
    id: int
    organization_name: str
    email: Optional[str] = None
    location: Optional[str] = None
    website: Optional[str] = None
    phone: Optional[str] = None
    registration_number: Optional[str] = None
    focus_area: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None
    logo_url: Optional[str] = None
    status: str
    token: Optional[str] = None

    model_config = {"from_attributes": True}
