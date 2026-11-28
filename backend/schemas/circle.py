import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class CircleMemberResponse(BaseModel):
    id: uuid.UUID
    circle_id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    invite_email: str
    display_name: str
    role: str
    invite_status: str
    expires_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PendingInvitationResponse(BaseModel):
    id: uuid.UUID
    circle_id: uuid.UUID
    circle_name: str
    circle_category: str
    invite_email: str
    display_name: str
    invite_status: str
    expires_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CircleCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    category: str = Field("Family", max_length=50)
    privacy: str = Field("Circle Members", max_length=50)


class CircleInviteRequest(BaseModel):
    invite_email: EmailStr
    display_name: Optional[str] = Field(None, max_length=120)


class CircleResponse(BaseModel):
    id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    description: Optional[str] = None
    category: str
    privacy: str
    created_at: datetime
    updated_at: datetime
    members: List[CircleMemberResponse] = []

    class Config:
        from_attributes = True
