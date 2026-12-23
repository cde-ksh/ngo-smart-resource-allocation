from pydantic import BaseModel, Field
from typing import Optional


class NGORegister(BaseModel):
    organization_name: str = Field(..., min_length=1, max_length=200)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)
    location: Optional[str] = "New Delhi, India"
    website: Optional[str] = None


class NGOLogin(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1)


class NGOUpdate(BaseModel):
    organization_name: Optional[str] = Field(None, min_length=1, max_length=200)
    email: Optional[str] = Field(None, min_length=3, max_length=255)
    location: Optional[str] = Field(None, max_length=200)
    website: Optional[str] = Field(None, max_length=255)
    logo_url: Optional[str] = Field(None, max_length=500)


class NGOOut(BaseModel):
    id: int
    organization_name: str
    email: Optional[str] = None
    location: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    status: str
    token: Optional[str] = None

    model_config = {"from_attributes": True}
