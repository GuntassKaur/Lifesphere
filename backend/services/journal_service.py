import logging
import uuid
from datetime import date, datetime, time, timezone
from typing import Any, Dict, List, Optional, Tuple
from pydantic import BaseModel, Field
from google.genai import types
from sqlalchemy import extract, func
from sqlalchemy.orm import Session

from models.document import Document
from models.journal import JournalEntry
from models.memory_event import MemoryEvent
from models.photo import Photo
from schemas.journal import (
    JournalEntryCreate,
    JournalEntryResponse,
    JournalEntryUpdate,
    JournalSuggestedReminder,
    OnThisDayItem,
    OnThisDayResponse,
)
from services.gemini_service import get_gemini_client
from services.ocr_service import OcrService
from services.storage_service import StorageService
from utils.config import GEMINI_MODEL

logger = logging.getLogger(__name__)


class _GeminiJournalExtraction(BaseModel):
    suggested_title: Optional[str] = Field(None, description="Concise journal entry title grounded in the text")
    cleaned_draft: str = Field(..., description="Cleaned, readable transcription preserving the author's meaning")
    summary: Optional[str] = Field(None, description="1-2 sentence summary grounded strictly in the text")
    tags: List[str] = Field(default_factory=list, description="Up to 5 relevant short tags")
    extracted_date: Optional[str] = Field(None, description="Entry date YYYY-MM-DD only if explicitly written")
    suggested_reminders: List[JournalSuggestedReminder] = Field(
        default_factory=list,
        description="Reminders ONLY if an explicit future date/task is clearly written in the text",
    )


def _refresh_signed_url(storage_path: Optional[str], fallback_url: Optional[str], user_id: uuid.UUID) -> Optional[str]:
    if not storage_path:
        return fallback_url
    try:
        signed = StorageService.create_signed_url(storage_path, user_id=user_id, expires_in=3600)
        return signed or fallback_url
    except Exception:
        return fallback_url


def _serialize_entry(j: JournalEntry) -> JournalEntryResponse:
    url = _refresh_signed_url(j.source_storage_path, j.source_file_url, j.user_id)
    raw_rems = j.suggested_reminders_json or []
    rems: List[JournalSuggestedReminder] = []
    for item in raw_rems:
        if isinstance(item, dict) and item.get("title") and item.get("due_date"):
            rems.append(JournalSuggestedReminder(title=str(item["title"]), due_date=str(item["due_date"]), reason=item.get("reason")))
    return JournalEntryResponse(
        id=j.id,
        user_id=j.user_id,
        memory_event_id=j.memory_event_id,
        title=j.title,
        entry_date=j.entry_date,
        chapter=j.chapter,
        content=j.content,
        original_ocr_text=j.original_ocr_text,
        ai_draft_text=j.ai_draft_text,
        summary=j.summary,
        tags=list(j.tags_json or []),
        suggested_reminders=rems,
        source_file_url=url,
        source_mime_type=j.source_mime_type,
        processing_status=j.processing_status,
        processing_error=j.processing_error,
        ai_generated=bool(j.ai_generated),
        created_at=j.created_at,
        updated_at=j.updated_at,
    )


def _run_gemini_journal_cleanup(ocr_text: str) -> Tuple[Optional[_GeminiJournalExtraction], Optional[str]]:
    """
    Runs Gemini handwriting transcription cleanup strictly grounded in ocr_text.
    Returns (parsed_extraction, error_message). Never raises on external API failure.
    """
    try:
        client = get_gemini_client()
    except Exception as exc:
        return None, f"Gemini AI unavailable: {str(exc)}"

    system_instruction = (
        "You are a personal journal transcription assistant.\n"
        "STRICT RULES:\n"
        "1. Clean up OCR typos and line breaks into a readable journal draft, preserving the author's exact voice.\n"
        "2. NEVER invent events, emotions, people, locations, or dates that are not explicitly in the source text.\n"
        "3. Only include extracted_date (YYYY-MM-DD) or suggested_reminders if explicitly written in the text.\n"
        "4. Return valid JSON matching the schema."
    )
    prompt = f"Source OCR transcription:\n\n{ocr_text[:12000]}"
    cfg = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=0.0,
        response_mime_type="application/json",
        response_schema=_GeminiJournalExtraction,
    )
    last_err = None
    for model_name in list(dict.fromkeys([GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.5-flash"])):
        try:
            resp = client.models.generate_content(model=model_name, contents=prompt, config=cfg)
            if resp and resp.text:
                return _GeminiJournalExtraction.model_validate_json(resp.text), None
        except Exception as exc:
            last_err = exc
            logger.warning("Journal Gemini cleanup failed on %s: %s", model_name, type(exc).__name__)

    err_str = str(last_err or "Unknown Gemini error")
    if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str.upper():
        return None, "Gemini API quota exceeded (429 RESOURCE_EXHAUSTED). Original OCR text preserved for manual editing."
    return None, f"Gemini AI processing failed ({type(last_err).__name__ if last_err else 'Error'}). Original OCR text preserved for manual editing."


def _sync_memory_event(j: JournalEntry, db: Session) -> None:
    ev_dt = datetime.combine(j.entry_date, time(12, 0), tzinfo=timezone.utc)
    if j.memory_event_id:
        ev = db.query(MemoryEvent).filter(MemoryEvent.id == j.memory_event_id, MemoryEvent.deleted_at == None).first()
        if ev:
            ev.title = j.title
            ev.description = (j.summary or j.content)[:1000]
            ev.event_date = ev_dt
            return
    ev = MemoryEvent(
        user_id=j.user_id,
        title=j.title,
        description=(j.summary or j.content)[:1000],
        event_date=ev_dt,
    )
    db.add(ev)
    db.flush()
    j.memory_event_id = ev.id


class JournalService:
    @classmethod
    def list_entries(
        cls,
        user_id: uuid.UUID,
        db: Session,
        chapter: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[JournalEntryResponse]:
        q = db.query(JournalEntry).filter(
            JournalEntry.user_id == user_id,
            JournalEntry.deleted_at == None,
        )
        if chapter and chapter.strip().lower() != "all":
            q = q.filter(JournalEntry.chapter == chapter.strip())
        if search and search.strip():
            pat = f"%{search.strip()}%"
            q = q.filter(
                JournalEntry.title.ilike(pat)
                | JournalEntry.content.ilike(pat)
                | JournalEntry.summary.ilike(pat)
                | JournalEntry.original_ocr_text.ilike(pat)
            )
        rows = q.order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc()).all()
        return [_serialize_entry(r) for r in rows]

    @classmethod
    def get_entry(cls, entry_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> JournalEntryResponse:
        j = db.query(JournalEntry).filter(JournalEntry.id == entry_id, JournalEntry.deleted_at == None).first()
        if not j:
            raise LookupError("Journal entry not found.")
        if j.user_id != user_id:
            raise PermissionError("Not authorized to access this journal entry.")
        return _serialize_entry(j)

    @classmethod
    def create_entry(cls, user_id: uuid.UUID, payload: JournalEntryCreate, db: Session) -> JournalEntryResponse:
        clean_tags = [t.strip() for t in payload.tags if t and t.strip()][:10]
        j = JournalEntry(
            user_id=user_id,
            title=payload.title.strip(),
            entry_date=payload.entry_date,
            chapter=(payload.chapter or "Reflections").strip() or "Reflections",
            content=payload.content.strip(),
            tags_json=clean_tags,
            processing_status="MANUAL",
            ai_generated=False,
        )
        db.add(j)
        db.flush()
        _sync_memory_event(j, db)
        db.commit()
        db.refresh(j)
        return _serialize_entry(j)

    @classmethod
    def update_entry(
        cls,
        entry_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: JournalEntryUpdate,
        db: Session,
    ) -> JournalEntryResponse:
        j = db.query(JournalEntry).filter(JournalEntry.id == entry_id, JournalEntry.deleted_at == None).first()
        if not j:
            raise LookupError("Journal entry not found.")
        if j.user_id != user_id:
            raise PermissionError("Not authorized to modify this journal entry.")

        if payload.title is not None:
            j.title = payload.title.strip()
        if payload.entry_date is not None:
            j.entry_date = payload.entry_date
        if payload.chapter is not None:
            j.chapter = payload.chapter.strip() or "Reflections"
        if payload.content is not None:
            # Never overwrites j.original_ocr_text
            j.content = payload.content.strip()
        if payload.tags is not None:
            j.tags_json = [t.strip() for t in payload.tags if t and t.strip()][:10]

        _sync_memory_event(j, db)
        db.commit()
        db.refresh(j)
        return _serialize_entry(j)

    @classmethod
    def delete_entry(cls, entry_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> None:
        j = db.query(JournalEntry).filter(JournalEntry.id == entry_id, JournalEntry.deleted_at == None).first()
        if not j:
            raise LookupError("Journal entry not found.")
        if j.user_id != user_id:
            raise PermissionError("Not authorized to delete this journal entry.")

        now = datetime.now(timezone.utc)
        if j.source_storage_path:
            try:
                StorageService.delete_document(j.source_storage_path, user_id=user_id)
            except Exception:
                pass
        if j.memory_event_id:
            ev = db.query(MemoryEvent).filter(MemoryEvent.id == j.memory_event_id, MemoryEvent.deleted_at == None).first()
            if ev:
                ev.deleted_at = now
        j.deleted_at = now
        db.commit()

    @classmethod
    def upload_handwritten_page(
        cls,
        user_id: uuid.UUID,
        file_bytes: bytes,
        filename: str,
        content_type: str,
        entry_date: Optional[date],
        chapter: Optional[str],
        db: Session,
    ) -> JournalEntryResponse:
        StorageService.validate_file(file_bytes, filename, content_type)
        checksum = StorageService.calculate_checksum(file_bytes)

        # Duplicate prevention per user
        existing = (
            db.query(JournalEntry)
            .filter(
                JournalEntry.user_id == user_id,
                JournalEntry.source_checksum == checksum,
                JournalEntry.deleted_at == None,
            )
            .first()
        )
        if existing:
            return _serialize_entry(existing)

        upload_res = StorageService.upload_document(
            file_bytes=file_bytes,
            filename=filename,
            content_type=content_type,
            user_id=user_id,
        )

        is_pdf = (content_type or "").lower() == "application/pdf" or filename.lower().endswith(".pdf")
        try:
            ocr_text = OcrService.extract_text_from_pdf(file_bytes) if is_pdf else OcrService.extract_text_from_image(file_bytes)
        except Exception as exc:
            raise ValueError(f"OCR text extraction failed: {str(exc)}")

        clean_ocr = (ocr_text or "").strip()
        if not clean_ocr:
            raise ValueError("No readable handwriting or text could be extracted from the uploaded page.")

        parsed, err_msg = _run_gemini_journal_cleanup(clean_ocr)

        resolved_date = entry_date or date.today()
        if parsed and parsed.extracted_date and not entry_date:
            try:
                resolved_date = datetime.strptime(parsed.extracted_date[:10], "%Y-%m-%d").date()
            except ValueError:
                pass

        fallback_title = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").strip() or "Handwritten Journal Page"
        title = (parsed.suggested_title.strip() if parsed and parsed.suggested_title else fallback_title)[:255]
        content = parsed.cleaned_draft.strip() if parsed and parsed.cleaned_draft else clean_ocr
        ai_draft = parsed.cleaned_draft.strip() if parsed and parsed.cleaned_draft else None
        summary = parsed.summary.strip() if parsed and parsed.summary else None
        tags = [t.strip() for t in (parsed.tags if parsed else []) if t and t.strip()][:8]
        rems = [r.model_dump() for r in (parsed.suggested_reminders if parsed else [])]

        j = JournalEntry(
            user_id=user_id,
            title=title,
            entry_date=resolved_date,
            chapter=(chapter or "Handwritten").strip() or "Handwritten",
            content=content,
            original_ocr_text=clean_ocr,
            ai_draft_text=ai_draft,
            summary=summary,
            tags_json=tags,
            suggested_reminders_json=rems,
            source_file_url=upload_res["file_url"],
            source_storage_path=upload_res["storage_path"],
            source_mime_type=upload_res["mime_type"],
            source_file_size=upload_res["file_size"],
            source_checksum=checksum,
            processing_status="COMPLETED" if parsed else "AI_UNAVAILABLE",
            processing_error=err_msg,
            ai_generated=bool(parsed),
        )
        db.add(j)
        db.flush()
        _sync_memory_event(j, db)
        db.commit()
        db.refresh(j)
        return _serialize_entry(j)

    @classmethod
    def reprocess_entry(cls, entry_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> JournalEntryResponse:
        j = db.query(JournalEntry).filter(JournalEntry.id == entry_id, JournalEntry.deleted_at == None).first()
        if not j:
            raise LookupError("Journal entry not found.")
        if j.user_id != user_id:
            raise PermissionError("Not authorized to reprocess this journal entry.")

        source_text = (j.original_ocr_text or j.content or "").strip()
        if not source_text:
            raise ValueError("No source text available to process.")

        parsed, err_msg = _run_gemini_journal_cleanup(source_text)
        if parsed:
            j.ai_draft_text = parsed.cleaned_draft.strip()
            j.summary = parsed.summary.strip() if parsed.summary else j.summary
            if parsed.tags:
                j.tags_json = [t.strip() for t in parsed.tags if t and t.strip()][:8]
            if parsed.suggested_reminders:
                j.suggested_reminders_json = [r.model_dump() for r in parsed.suggested_reminders]
            j.processing_status = "COMPLETED"
            j.processing_error = None
            j.ai_generated = True
        else:
            j.processing_status = "AI_UNAVAILABLE"
            j.processing_error = err_msg

        db.commit()
        db.refresh(j)
        return _serialize_entry(j)

    @classmethod
    def get_on_this_day(
        cls,
        user_id: uuid.UUID,
        month: int,
        day: int,
        current_year: int,
        db: Session,
    ) -> OnThisDayResponse:
        items: List[OnThisDayItem] = []
        years_set = set()

        # 1. Journal Entries from previous years matching month/day
        journals = (
            db.query(JournalEntry)
            .filter(
                JournalEntry.user_id == user_id,
                JournalEntry.deleted_at == None,
                extract("month", JournalEntry.entry_date) == month,
                extract("day", JournalEntry.entry_date) == day,
                extract("year", JournalEntry.entry_date) < current_year,
            )
            .order_by(JournalEntry.entry_date.desc())
            .all()
        )
        journal_mem_ids = {j.memory_event_id for j in journals if j.memory_event_id}
        for j in journals:
            y = j.entry_date.year
            years_set.add(y)
            items.append(
                OnThisDayItem(
                    id=j.id,
                    type="journal_entry",
                    year=y,
                    date=j.entry_date.isoformat(),
                    title=j.title,
                    description=(j.summary or j.content)[:220],
                    file_url=_refresh_signed_url(j.source_storage_path, j.source_file_url, user_id),
                    navigation_target=f"/journal?entry={j.id}",
                )
            )

        # 2. Memory Events (excluding ones that directly mirror a journal entry above)
        events = (
            db.query(MemoryEvent)
            .filter(
                MemoryEvent.user_id == user_id,
                MemoryEvent.deleted_at == None,
                MemoryEvent.event_date != None,
                extract("month", MemoryEvent.event_date) == month,
                extract("day", MemoryEvent.event_date) == day,
                extract("year", MemoryEvent.event_date) < current_year,
            )
            .order_by(MemoryEvent.event_date.desc())
            .all()
        )
        for ev in events:
            if ev.id in journal_mem_ids:
                continue
            y = ev.event_date.year
            years_set.add(y)
            items.append(
                OnThisDayItem(
                    id=ev.id,
                    type="memory_event",
                    year=y,
                    date=ev.event_date.date().isoformat(),
                    title=ev.title,
                    description=(ev.description or "")[:220] or None,
                    navigation_target=f"/timeline?highlight={ev.id}",
                )
            )

        # 3. Photos (captured_date or created_at)
        eff_photo_dt = func.coalesce(Photo.captured_date, Photo.created_at)
        photos = (
            db.query(Photo)
            .filter(
                Photo.user_id == user_id,
                Photo.deleted_at == None,
                extract("month", eff_photo_dt) == month,
                extract("day", eff_photo_dt) == day,
                extract("year", eff_photo_dt) < current_year,
            )
            .all()
        )
        for p in photos:
            p_dt = p.captured_date or p.created_at
            y = p_dt.year
            years_set.add(y)
            items.append(
                OnThisDayItem(
                    id=p.id,
                    type="photo",
                    year=y,
                    date=p_dt.date().isoformat(),
                    title=f"Photo in {p.location}" if p.location else "Memory Photo",
                    description=p.caption,
                    file_url=_refresh_signed_url(p.storage_path, p.file_url, user_id),
                    navigation_target=f"/photos?highlight={p.id}",
                )
            )

        # 4. Associated Documents
        docs = (
            db.query(Document)
            .filter(
                Document.user_id == user_id,
                Document.deleted_at == None,
                extract("month", Document.upload_date) == month,
                extract("day", Document.upload_date) == day,
                extract("year", Document.upload_date) < current_year,
            )
            .all()
        )
        for d in docs:
            y = d.upload_date.year
            years_set.add(y)
            items.append(
                OnThisDayItem(
                    id=d.id,
                    type="document",
                    year=y,
                    date=d.upload_date.date().isoformat(),
                    title=d.title,
                    description=d.summary,
                    file_url=_refresh_signed_url(d.storage_path, d.file_url, user_id),
                    navigation_target=f"/documents?highlight={d.id}",
                )
            )

        items.sort(key=lambda i: (i.year, i.date), reverse=True)
        return OnThisDayResponse(
            month=month,
            day=day,
            years=sorted(years_set, reverse=True),
            items=items,
        )
