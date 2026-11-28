import uuid
import datetime
from typing import List, Optional
from pydantic import BaseModel

class TimelineItem(BaseModel):
    id: uuid.UUID
    type: str # "memory_event", "document", "photo"
    title: str
    description: Optional[str] = None
    date: datetime.datetime
    location: Optional[str] = None
    file_url: Optional[str] = None
    category: Optional[str] = None

class TimelineResponse(BaseModel):
    items: List[TimelineItem]
    total_count: int

class MemoryEventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    event_date: Optional[datetime.datetime] = None
    city: Optional[str] = None
    country: Optional[str] = None

class MemoryEventResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: Optional[str] = None
    event_date: datetime.datetime
    city: Optional[str] = None
    country: Optional[str] = None
    created_at: datetime.datetime

    class Config:
        from_attributes = True
