import uuid
from typing import List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
import datetime
from models.document import Document
from models.photo import Photo
from models.memory_event import MemoryEvent
from models.journal import JournalEntry
from schemas.timeline import TimelineItem, TimelineResponse, MemoryEventCreate

class TimelineService:
    @staticmethod
    def get_timeline(
        user_id: uuid.UUID,
        db: Session,
        year: Optional[int] = None,
        month: Optional[int] = None,
        category: Optional[str] = None,
        search: Optional[str] = None
    ) -> TimelineResponse:
        """
        Gathers memory events, documents, and photos chronologically,
        applying filters (year, month, category type) and search string terms.
        """
        timeline_items: List[TimelineItem] = []

        # 1. Query Memory Events
        event_query = db.query(MemoryEvent).filter(
            MemoryEvent.user_id == user_id,
            MemoryEvent.deleted_at == None
        )
        if year:
            event_query = event_query.filter(func.extract('year', MemoryEvent.event_date) == year)
        if month:
            event_query = event_query.filter(func.extract('month', MemoryEvent.event_date) == month)
        if search:
            event_query = event_query.filter(
                (MemoryEvent.title.ilike(f"%{search}%")) | 
                (MemoryEvent.description.ilike(f"%{search}%"))
            )

        # 1b. Query Journal Entries (and avoid duplicating their linked MemoryEvents)
        journal_query = db.query(JournalEntry).filter(
            JournalEntry.user_id == user_id,
            JournalEntry.deleted_at == None,
        )
        if year:
            journal_query = journal_query.filter(func.extract("year", JournalEntry.entry_date) == year)
        if month:
            journal_query = journal_query.filter(func.extract("month", JournalEntry.entry_date) == month)
        if search:
            journal_query = journal_query.filter(
                JournalEntry.title.ilike(f"%{search}%")
                | JournalEntry.content.ilike(f"%{search}%")
                | JournalEntry.summary.ilike(f"%{search}%")
            )
        journals = journal_query.all()
        journal_mem_ids = {j.memory_event_id for j in journals if j.memory_event_id}
        for j in journals:
            j_dt = datetime.datetime.combine(j.entry_date, datetime.time(12, 0), tzinfo=datetime.timezone.utc)
            timeline_items.append(
                TimelineItem(
                    id=j.id,
                    type="journal",
                    title=j.title,
                    description=(j.summary or j.content)[:280],
                    date=j_dt,
                    category=j.chapter or "Journal",
                )
            )

        events = event_query.all()
        for e in events:
            if e.id in journal_mem_ids:
                continue
            # Map memory event
            e_date = e.event_date or e.created_at
            timeline_items.append(
                TimelineItem(
                    id=e.id,
                    type="memory_event",
                    title=e.title,
                    description=e.description,
                    date=e_date,
                    location=f"{e.city or ''}, {e.country or ''}".strip(", "),
                    category="Memory"
                )
            )

        # 2. Query Documents
        doc_query = db.query(Document).filter(
            Document.user_id == user_id,
            Document.deleted_at == None
        )
        if year:
            doc_query = doc_query.filter(func.extract('year', Document.upload_date) == year)
        if month:
            doc_query = doc_query.filter(func.extract('month', Document.upload_date) == month)
        if category:
            doc_query = doc_query.filter(Document.document_type == category)
        if search:
            doc_query = doc_query.filter(
                (Document.title.ilike(f"%{search}%")) |
                (Document.extracted_text.ilike(f"%{search}%"))
            )

        documents = doc_query.all()
        for d in documents:
            doc_cat = d.document_type.value if hasattr(d.document_type, "value") else str(d.document_type)
            timeline_items.append(
                TimelineItem(
                    id=d.id,
                    type="document",
                    title=d.title,
                    description=d.summary,
                    date=d.upload_date,
                    category=doc_cat,
                    file_url=d.file_url
                )
            )

        # 3. Query Photos
        photo_query = db.query(Photo).filter(
            Photo.user_id == user_id,
            Photo.deleted_at == None
        )
        effective_photo_date = func.coalesce(Photo.captured_date, Photo.created_at)
        if year:
            photo_query = photo_query.filter(func.extract('year', effective_photo_date) == year)
        if month:
            photo_query = photo_query.filter(func.extract('month', effective_photo_date) == month)
        if search:
            photo_query = photo_query.filter(
                Photo.location.ilike(f"%{search}%") | Photo.caption.ilike(f"%{search}%")
            )

        photos = photo_query.all()
        for p in photos:
            p_date = p.captured_date or p.created_at
            timeline_items.append(
                TimelineItem(
                    id=p.id,
                    type="photo",
                    title=f"Photo in {p.location or 'Vault'}",
                    description=p.caption,
                    date=p_date,
                    location=p.location,
                    file_url=p.file_url,
                    category="Photo"
                )
            )

        # Sort combined timeline items chronologically (latest first)
        timeline_items.sort(key=lambda x: x.date, reverse=True)

        return TimelineResponse(
            items=timeline_items,
            total_count=len(timeline_items)
        )

    @staticmethod
    def create_memory_event(
        user_id: uuid.UUID,
        payload: MemoryEventCreate,
        db: Session
    ) -> MemoryEvent:
        event_dt = payload.event_date or datetime.datetime.now(datetime.timezone.utc)
        event = MemoryEvent(
            user_id=user_id,
            title=payload.title.strip(),
            description=payload.description,
            event_date=event_dt,
            city=payload.city,
            country=payload.country,
        )
        db.add(event)
        db.commit()
        db.refresh(event)
        return event

    @staticmethod
    def delete_memory_event(
        event_id: uuid.UUID,
        user_id: uuid.UUID,
        db: Session
    ) -> bool:
        event = db.query(MemoryEvent).filter(
            MemoryEvent.id == event_id,
            MemoryEvent.deleted_at == None
        ).first()
        if not event:
            raise ValueError(f"Memory event with ID {event_id} not found.")
        if event.user_id != user_id:
            raise PermissionError("Not authorized to delete this memory event.")
        event.deleted_at = datetime.datetime.now(datetime.timezone.utc)
        db.commit()
        return True
