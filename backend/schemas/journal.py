import uuid
from datetime import date, datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class JournalSuggestedReminder(BaseModel):
    title: str
    due_date: str  # YYYY-MM-DD
    reason: Optional[str] = None


class JournalEntryCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    entry_date: date
    chapter: Optional[str] = Field(default="Reflections", max_length=120)
    content: str = Field(..., min_length=1, max_length=50000)
    tags: List[str] = Field(default_factory=list)


class JournalEntryUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    entry_date: Optional[date] = None
    chapter: Optional[str] = Field(None, max_length=120)
    content: Optional[str] = Field(None, min_length=1, max_length=50000)
    tags: Optional[List[str]] = None


class JournalEntryResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    memory_event_id: Optional[uuid.UUID] = None
    title: str
    entry_date: date
    chapter: Optional[str] = None
    content: str
    original_ocr_text: Optional[str] = None
    ai_draft_text: Optional[str] = None
    summary: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    suggested_reminders: List[JournalSuggestedReminder] = Field(default_factory=list)
    source_file_url: Optional[str] = None
    source_mime_type: Optional[str] = None
    processing_status: str
    processing_error: Optional[str] = None
    ai_generated: bool = False
    created_at: datetime
    updated_at: datetime


class OnThisDayItem(BaseModel):
    id: uuid.UUID
    type: str  # "journal_entry" | "memory_event" | "photo" | "document"
    year: int
    date: str
    title: str
    description: Optional[str] = None
    file_url: Optional[str] = None
    navigation_target: str


class OnThisDayResponse(BaseModel):
    month: int
    day: int
    years: List[int] = Field(default_factory=list)
    items: List[OnThisDayItem] = Field(default_factory=list)
