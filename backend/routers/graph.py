from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.graph import GraphResponse
from services.graph_service import GraphService

router = APIRouter(
    prefix="/graph",
    tags=["Knowledge Graph"],
)


@router.get("", response_model=GraphResponse, status_code=200)
def get_knowledge_graph(
    limit: int = Query(60, ge=1, le=200, description="Maximum number of graph nodes to return"),
    category: Optional[str] = Query(None, description="Optional category filter"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns the authenticated user's database-backed Knowledge Graph of memories,
    documents, photos, reminders, and verified relationships.
    """
    try:
        return GraphService.get_user_graph(
            user_id=current_user.id,
            db=db,
            limit=limit,
            category=category,
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to build knowledge graph: {str(e)}")
