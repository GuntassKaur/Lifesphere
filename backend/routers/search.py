import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.search import SearchResponse
from services.search_service import SearchService

router = APIRouter(
    prefix="/search",
    tags=["Search"]
)

@router.get("", response_model=SearchResponse, status_code=200)
def search_vault(
    user_id: Optional[uuid.UUID] = Query(None, description="Optional user ID (must match authenticated user)"),
    query: str = Query("", description="The search string to query"),
    limit: int = Query(10, ge=1, le=50, description="Limit search results count"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Search across Documents, Photos, Memory Events, Reminders, Subscriptions,
    and Utility Records using relational metadata and pgvector similarity indices.
    """
    if user_id is not None and user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to search another user's vault."
        )
    try:
        return SearchService.hybrid_search(
            user_id=current_user.id,
            query=query,
            db=db,
            limit=limit
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Hybrid search failed: {str(e)}"
        )
