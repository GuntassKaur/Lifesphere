import uuid
from datetime import date, datetime, timezone
from typing import Any, List, Optional
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from utils.database import Base


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    memory_event_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("memory_events.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    entry_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    chapter: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    # User-saved readable content (never overwrites original_ocr_text)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    original_ocr_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ai_draft_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    tags_json: Mapped[Optional[List[str]]] = mapped_column(JSONB, nullable=True)
    suggested_reminders_json: Mapped[Optional[List[Any]]] = mapped_column(JSONB, nullable=True)

    # Preserved original uploaded scan (PDF or image)
    source_file_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    source_storage_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    source_mime_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    source_file_size: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_checksum: Mapped[Optional[str]] = mapped_column(String(128), index=True, nullable=True)

    processing_status: Mapped[str] = mapped_column(String(32), default="MANUAL", nullable=False)
    processing_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ai_generated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
