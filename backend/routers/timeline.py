import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.timeline import TimelineResponse, MemoryEventCreate, MemoryEventResponse
from services.timeline_service import TimelineService

router = APIRouter(
    prefix="/timeline",
    tags=["Timeline"]
)

@router.get("", response_model=TimelineResponse, status_code=200)
def get_timeline(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    year: Optional[int] = Query(None, description="Filter by year"),
    month: Optional[int] = Query(None, description="Filter by month (1-12)"),
    category: Optional[str] = Query(None, description="Filter by DocumentType enum"),
    search: Optional[str] = Query(None, description="Search term for titles/text"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves chronological timeline feed consisting of Memory Events, Documents, and Photos.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's timeline."
        )
    try:
        return TimelineService.get_timeline(
            user_id=current_user.id,
            db=db,
            year=year,
            month=month,
            category=category,
            search=search
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Timeline lookup failed: {str(e)}"
        )

@router.post("", response_model=MemoryEventResponse, status_code=201)
def create_memory_event(
    payload: MemoryEventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a new persistent MemoryEvent for the authenticated user.
    """
    if not payload.title.strip():
        raise HTTPException(status_code=422, detail="Memory title cannot be empty.")
    try:
        return TimelineService.create_memory_event(user_id=current_user.id, payload=payload, db=db)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create memory event: {str(e)}")

@router.delete("/{event_id}", status_code=200)
def delete_memory_event(
    event_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Soft-delete a MemoryEvent owned by the authenticated user.
    """
    try:
        TimelineService.delete_memory_event(event_id=event_id, user_id=current_user.id, db=db)
        return {"status": "deleted", "event_id": str(event_id)}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete memory event: {str(e)}")
