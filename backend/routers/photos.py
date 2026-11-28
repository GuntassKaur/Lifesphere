import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from models.photo import Photo
from models.memory_event import MemoryEvent
from schemas.photo import PhotoResponse, PhotoUploadResponse, PhotoAnalysisResponse
from services.photo_service import PhotoService

router = APIRouter(
    prefix="/photos",
    tags=["Photos"]
)

@router.get("", response_model=List[PhotoResponse], status_code=200)
def get_photos(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Retrieves all active (non-deleted) photos for the authenticated user, ordered newest first.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's photos."
        )
    try:
        photos = db.query(Photo).filter(
            Photo.user_id == current_user.id,
            Photo.deleted_at == None
        ).order_by(Photo.created_at.desc()).all()
        from services.storage_service import StorageService
        for p in photos:
            if p.storage_path:
                try:
                    signed = StorageService.create_signed_url(p.storage_path, user_id=current_user.id, expires_in=3600)
                    if signed:
                        p.file_url = signed
                except Exception:
                    pass
        return photos
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch photos: {str(e)}"
        )

@router.post("/upload", response_model=PhotoUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_photo(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Uploads a photo. Extracts metadata from image EXIF (GPS, Captured Date),
    automatically links it to memory events, and uploads the image to Supabase.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to upload photos for another user."
        )
    try:
        file_bytes = await file.read()
        db_photo = PhotoService.upload_photo(
            file_bytes=file_bytes,
            filename=file.filename,
            content_type=file.content_type,
            user_id=current_user.id,
            db=db
        )
        return PhotoUploadResponse(
            photo_id=db_photo.id,
            file_url=db_photo.file_url,
            storage_path=db_photo.storage_path,
            captured_date=db_photo.captured_date,
            location=db_photo.location,
            event_id=db_photo.event_id
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Photo upload pipeline failed: {str(e)}"
        )

@router.post("/{id}/analyze", response_model=PhotoAnalysisResponse, status_code=200)
def analyze_photo(
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Triggers Gemini Multimodal Vision to generate a descriptive photo caption
    and updates database metadata.
    """
    photo = db.query(Photo).filter(
        Photo.id == id,
        Photo.deleted_at == None
    ).first()
    if not photo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Photo with ID {id} not found.")
    if photo.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this photo."
        )

    try:
        caption, event_id = PhotoService.generate_caption(
            photo_id=id,
            db=db,
            user_id=current_user.id
        )
        
        photo = db.query(Photo).filter(Photo.id == id).first()
        
        event_title = None
        if event_id:
            evt = db.query(MemoryEvent).filter(
                MemoryEvent.id == event_id,
                MemoryEvent.user_id == current_user.id
            ).first()
            if evt:
                event_title = evt.title

        return PhotoAnalysisResponse(
            photo_id=id,
            caption=caption,
            latitude=photo.latitude,
            longitude=photo.longitude,
            captured_date=photo.captured_date,
            event_id=event_id,
            event_title=event_title
        )
    except PermissionError as pe:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(pe))
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI photo analysis failed: {str(e)}"
        )


@router.delete("/{id}", status_code=200)
def delete_photo(
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Soft-deletes a photo owned by the authenticated user and removes its private storage object.
    """
    from datetime import datetime, timezone
    from services.storage_service import StorageService
    photo = db.query(Photo).filter(
        Photo.id == id,
        Photo.deleted_at == None
    ).first()
    if not photo:
        raise HTTPException(status_code=404, detail=f"Photo with ID {id} not found.")
    if photo.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this photo.")
    if photo.storage_path:
        try:
            StorageService.delete_document(photo.storage_path, user_id=current_user.id)
        except Exception:
            pass
    photo.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "deleted", "photo_id": str(id)}
