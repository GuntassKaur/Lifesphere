import uuid
from typing import List, Optional
from pydantic import BaseModel
from schemas.reminder import ReminderResponse
from schemas.timeline import TimelineItem
from schemas.analytics import CategorySpendItem

from decimal import Decimal

class RecentDocumentItem(BaseModel):
    id: uuid.UUID
    title: str
    category: str
    file_url: str
    upload_date: str

class RecentPhotoItem(BaseModel):
    id: uuid.UUID
    file_url: str
    captured_date: Optional[str] = None

class DashboardCounts(BaseModel):
    total_documents: int = 0
    total_photos: int = 0
    total_pending_reminders: int = 0
    total_memories: int = 0
    active_subscriptions: int = 0
    normalized_monthly_subscriptions_inr: Decimal = Decimal("0.00")

class DashboardOverviewResponse(BaseModel):
    recent_documents: List[RecentDocumentItem]
    recent_photos: List[RecentPhotoItem]
    upcoming_reminders: List[ReminderResponse]
    timeline_preview: List[TimelineItem]
    analytics_summary: List[CategorySpendItem]
    search_suggestions: List[str]
    counts: DashboardCounts = DashboardCounts()
