import uuid
import datetime
from typing import Optional
from pydantic import BaseModel
from decimal import Decimal

class PhotoResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    event_id: Optional[uuid.UUID] = None
    title: Optional[str] = None
    file_url: str
    storage_path: Optional[str] = None
    mime_type: Optional[str] = None
    file_size: Optional[int] = None
    checksum: Optional[str] = None
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None
    location: Optional[str] = None
    captured_date: Optional[datetime.datetime] = None
    caption: Optional[str] = None
    metadata_json: Optional[dict] = None
    created_at: datetime.datetime
    updated_at: Optional[datetime.datetime] = None

    class Config:
        from_attributes = True

class PhotoUploadResponse(BaseModel):
    photo_id: uuid.UUID
    file_url: str
    storage_path: str
    captured_date: Optional[datetime.datetime] = None
    location: Optional[str] = None
    event_id: Optional[uuid.UUID] = None

class PhotoAnalysisResponse(BaseModel):
    photo_id: uuid.UUID
    caption: str
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None
    captured_date: Optional[datetime.datetime] = None
    event_id: Optional[uuid.UUID] = None
    event_title: Optional[str] = None
