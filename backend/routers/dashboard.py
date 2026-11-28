import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.dashboard import DashboardCounts, DashboardOverviewResponse, RecentDocumentItem, RecentPhotoItem
from models.document import Document
from models.photo import Photo
from models.reminder import Reminder
from models.enums import ReminderStatus
from services.lifestyle_service import LifestyleService
from services.timeline_service import TimelineService
from schemas.reminder import ReminderResponse

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)

@router.get("", response_model=DashboardOverviewResponse, status_code=200)
def get_dashboard_overview(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Unified dashboard metrics: gathers recent documents, recent photos, upcoming reminders,
    chronological timeline preview, analytics summary, and search suggestions.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's dashboard."
        )
    target_user_id = current_user.id

    try:
        # 1. Fetch recent documents (limit 5)
        recent_docs = db.query(Document).filter(
            Document.user_id == target_user_id,
            Document.deleted_at == None
        ).order_by(Document.upload_date.desc()).limit(5).all()

        docs_list = [
            RecentDocumentItem(
                id=doc.id,
                title=doc.title,
                category=doc.document_type.value if hasattr(doc.document_type, "value") else str(doc.document_type),
                file_url=doc.file_url,
                upload_date=doc.upload_date.strftime("%Y-%m-%d %H:%M:%S")
            )
            for doc in recent_docs
        ]

        # 2. Fetch recent photos (limit 6)
        recent_photos = db.query(Photo).filter(
            Photo.user_id == target_user_id,
            Photo.deleted_at == None
        ).order_by(Photo.created_at.desc()).limit(6).all()

        photos_list = [
            RecentPhotoItem(
                id=p.id,
                file_url=p.file_url,
                captured_date=p.captured_date.strftime("%Y-%m-%d %H:%M:%S") if p.captured_date else None
            )
            for p in recent_photos
        ]

        # 3. Fetch upcoming reminders (limit 5 pending reminders)
        upcoming_rems = db.query(Reminder).filter(
            Reminder.user_id == target_user_id,
            Reminder.deleted_at == None,
            Reminder.status == ReminderStatus.PENDING.value
        ).order_by(Reminder.due_date.asc()).limit(5).all()

        rems_list = [
            ReminderResponse(
                id=rem.id,
                user_id=rem.user_id,
                document_id=rem.document_id,
                title=rem.title,
                reminder_type=rem.reminder_type,
                due_date=rem.due_date,
                status=rem.status,
                created_at=rem.created_at,
                updated_at=rem.updated_at
            )
            for rem in upcoming_rems
        ]

        # 4. Timeline Preview (limit 5 items)
        timeline_payload = TimelineService.get_timeline(user_id=target_user_id, db=db)
        timeline_list = timeline_payload.items[:5]

        # 5. Analytics Summary categories spent list
        analytics = LifestyleService.get_dashboard_analytics(user_id=target_user_id, db=db)
        analytics_summary = analytics.category_spending

        # 6. Dummy contextual search suggestions based on the user's docs
        suggestions = ["Show my recent grocery receipts", "Where is my AC warranty card?", "Search flight tickets", "Show electric bill trends"]

        return DashboardOverviewResponse(
            recent_documents=docs_list,
            recent_photos=photos_list,
            upcoming_reminders=rems_list,
            timeline_preview=timeline_list,
            analytics_summary=analytics_summary,
            search_suggestions=suggestions,
            counts=DashboardCounts(
                total_documents=analytics.documents_count,
                total_photos=analytics.photos_count,
                total_pending_reminders=analytics.pending_reminders_count,
                total_memories=analytics.memories_count,
                active_subscriptions=analytics.active_subscriptions_count,
                normalized_monthly_subscriptions_inr=analytics.normalized_monthly_subscription_inr,
            ),
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Dashboard overview query aggregation failed: {str(e)}"
        )
