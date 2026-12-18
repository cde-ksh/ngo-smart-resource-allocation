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


class NGOOut(BaseModel):
    id: int
    organization_name: str
    email: str
    location: Optional[str] = None
    website: Optional[str] = None
    status: str
    token: Optional[str] = None

    model_config = {"from_attributes": True}
