from pydantic import BaseModel, Field
from typing import Optional


class FieldReportCreate(BaseModel):
    request_id: Optional[int] = None
    volunteer_id: Optional[int] = None
    beneficiaries_helped: int = Field(..., ge=0)
    notes: Optional[str] = None
    proof_verified: bool = False
    proof_label: Optional[str] = None
    proof_image_url: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    mark_completed: bool = False
