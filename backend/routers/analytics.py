import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.analytics import DashboardAnalyticsResponse
from services.lifestyle_service import LifestyleService

router = APIRouter(
    prefix="/analytics",
    tags=["Analytics / Lifestyle"]
)

@router.get("/dashboard", response_model=DashboardAnalyticsResponse, status_code=200)
def get_dashboard_analytics(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns aggregated financial analysis, categories distribution, utility trends,
    and warranty metrics.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access another user's analytics."
        )
    try:
        return LifestyleService.get_dashboard_analytics(current_user.id, db)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch analytics: {str(e)}"
        )
