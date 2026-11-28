import uuid
from datetime import datetime, timezone
from typing import Optional, TYPE_CHECKING
from sqlalchemy import ForeignKey, String, Text, DateTime, Enum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from utils.database import Base
from models.enums import ReminderType, ReminderStatus

if TYPE_CHECKING:
    from models.user import User
    from models.document import Document


class Reminder(Base):
    __tablename__ = "reminders"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )
    
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )
    
    # Nullable link to source document (e.g. warranty card or bill invoice)
    document_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("documents.id", ondelete="SET NULL"),
        index=True,
        nullable=True
    )
    
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Classification and description
    reminder_type: Mapped[str] = mapped_column(
        String(50),
        default="custom",
        index=True,
        nullable=False
    )
    
    # Expiry/trigger deadline
    due_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
        nullable=False
    )
    
    # Tracking state
    status: Mapped[str] = mapped_column(
        String(20),
        default="pending",
        index=True,
        nullable=False
    )
    
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="reminders")
    document: Mapped[Optional["Document"]] = relationship("Document", back_populates="reminders")

    def __repr__(self) -> str:
        return f"<Reminder id={self.id} title={self.title} status={self.status} due={self.due_date}>"
