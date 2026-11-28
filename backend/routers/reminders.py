import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from models.reminder import Reminder
from models.document import Document
from schemas.reminder import ReminderCreate, ReminderUpdate, ReminderResponse
from services.reminder_service import ReminderService
from models.enums import ReminderStatus

router = APIRouter(
    prefix="/reminders",
    tags=["Reminders"]
)

@router.get("", response_model=List[ReminderResponse], status_code=200)
def get_reminders(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    status_filter: Optional[ReminderStatus] = Query(None, alias="status", description="Filter status (pending, triggered, completed, snoozed)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Fetch all active reminders for the authenticated user, optionally filtering by status.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's reminders."
        )
    try:
        return ReminderService.get_reminders(user_id=current_user.id, db=db, status=status_filter)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch reminders: {str(e)}"
        )

@router.post("", response_model=ReminderResponse, status_code=201)
def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Manually create a new reminder for the authenticated user.
    """
    if payload.user_id is not None and payload.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to create a reminder for another user."
        )
    if payload.document_id is not None:
        doc = db.query(Document).filter(
            Document.id == payload.document_id,
            Document.deleted_at == None
        ).first()
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document with ID {payload.document_id} not found."
            )
        if doc.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to link reminder to another user's document."
            )
    try:
        return ReminderService.create_reminder(
            payload=payload,
            db=db,
            user_id=current_user.id
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create reminder: {str(e)}"
        )

@router.patch("/{id}", response_model=ReminderResponse, status_code=200)
def update_reminder(
    id: uuid.UUID,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update details or status of an existing reminder owned by the authenticated user.
    """
    rem = db.query(Reminder).filter(
        Reminder.id == id,
        Reminder.deleted_at == None
    ).first()
    if not rem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Reminder with ID {id} not found.")
    if rem.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this reminder."
        )

    try:
        return ReminderService.update_reminder(
            reminder_id=id,
            payload=payload,
            db=db,
            user_id=current_user.id
        )
    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to update reminder: {str(e)}"
        )

@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Delete a reminder owned by the authenticated user.
    """
    rem = db.query(Reminder).filter(
        Reminder.id == id,
        Reminder.deleted_at == None
    ).first()
    if not rem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Reminder with ID {id} not found.")
    if rem.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to delete this reminder."
        )

    deleted = ReminderService.delete_reminder(
        reminder_id=id,
        db=db,
        user_id=current_user.id
    )
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Reminder with ID {id} not found.")
    return None
