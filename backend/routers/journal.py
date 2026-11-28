import uuid
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from models.user import User
from schemas.journal import (
    JournalEntryCreate,
    JournalEntryResponse,
    JournalEntryUpdate,
    OnThisDayResponse,
)
from services.journal_service import JournalService
from utils.database import get_db
from utils.deps import get_current_user

router = APIRouter(prefix="/journal", tags=["Memory Book & Journal"])


@router.get("", response_model=List[JournalEntryResponse], status_code=200)
def list_journal_entries(
    chapter: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return JournalService.list_entries(user_id=current_user.id, db=db, chapter=chapter, search=search)


@router.get("/on-this-day", response_model=OnThisDayResponse, status_code=200)
def get_on_this_day(
    month: Optional[int] = Query(None, ge=1, le=12),
    day: Optional[int] = Query(None, ge=1, le=31),
    current_year: Optional[int] = Query(None, ge=1900, le=2200),
    tz_offset_minutes: int = Query(0, ge=-840, le=840, description="Client timezone offset in minutes from UTC"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    local_now = datetime.now(timezone.utc) + timedelta(minutes=tz_offset_minutes)
    eff_month = month or local_now.month
    eff_day = day or local_now.day
    eff_year = current_year or local_now.year

    # Validate calendar month/day (allow Feb 29 for leap-day entries)
    try:
        date(2024 if (eff_month == 2 and eff_day == 29) else eff_year, eff_month, eff_day)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid month/day combination.")

    return JournalService.get_on_this_day(
        user_id=current_user.id,
        month=eff_month,
        day=eff_day,
        current_year=eff_year,
        db=db,
    )


@router.get("/{entry_id}", response_model=JournalEntryResponse, status_code=200)
def get_journal_entry(
    entry_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return JournalService.get_entry(entry_id=entry_id, user_id=current_user.id, db=db)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))
    except PermissionError as pe:
        raise HTTPException(status_code=403, detail=str(pe))


@router.post("", response_model=JournalEntryResponse, status_code=201)
def create_journal_entry(
    payload: JournalEntryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return JournalService.create_entry(user_id=current_user.id, payload=payload, db=db)


@router.post("/upload", response_model=JournalEntryResponse, status_code=201)
async def upload_handwritten_journal_page(
    file: UploadFile = File(..., description="PDF, PNG, JPG, or JPEG handwritten journal page under 10MB"),
    entry_date: Optional[date] = Form(None),
    chapter: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        file_bytes = await file.read()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to read uploaded file: {str(exc)}")

    try:
        return JournalService.upload_handwritten_page(
            user_id=current_user.id,
            file_bytes=file_bytes,
            filename=file.filename or "journal_page",
            content_type=file.content_type or "application/octet-stream",
            entry_date=entry_date,
            chapter=chapter,
            db=db,
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except RuntimeError as re_err:
        raise HTTPException(status_code=500, detail=str(re_err))


@router.post("/{entry_id}/reprocess", response_model=JournalEntryResponse, status_code=200)
def reprocess_journal_entry(
    entry_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return JournalService.reprocess_entry(entry_id=entry_id, user_id=current_user.id, db=db)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))
    except PermissionError as pe:
        raise HTTPException(status_code=403, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))


@router.patch("/{entry_id}", response_model=JournalEntryResponse, status_code=200)
def update_journal_entry(
    entry_id: uuid.UUID,
    payload: JournalEntryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return JournalService.update_entry(entry_id=entry_id, user_id=current_user.id, payload=payload, db=db)
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))
    except PermissionError as pe:
        raise HTTPException(status_code=403, detail=str(pe))


@router.delete("/{entry_id}", status_code=200)
def delete_journal_entry(
    entry_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        JournalService.delete_entry(entry_id=entry_id, user_id=current_user.id, db=db)
        return {"status": "deleted", "id": str(entry_id)}
    except LookupError as le:
        raise HTTPException(status_code=404, detail=str(le))
    except PermissionError as pe:
        raise HTTPException(status_code=403, detail=str(pe))
