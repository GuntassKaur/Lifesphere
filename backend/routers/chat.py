import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.chat import ChatQueryRequest, ChatQueryResponse
from services.rag_service import RagService

router = APIRouter(
    prefix="/chat",
    tags=["Chat / RAG"]
)


@router.post("/query", response_model=ChatQueryResponse, status_code=status.HTTP_200_OK)
def query_rag(
    payload: ChatQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Query the document vault and life OS assistant using Retrieval-Augmented Generation (RAG)
    integrated with real-time AI sentiment analysis. Requires authentication.
    """
    if not payload.query or not payload.query.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chat query text cannot be empty."
        )

    try:
        results = RagService.query_vault(
            user_id=current_user.id,
            query=payload.query.strip(),
            db=db
        )
        return ChatQueryResponse(
            answer=results["answer"],
            sources=results["sources"],
            memory_events=results["memory_events"],
            documents=results["documents"],
            sentiment_signal=results.get("sentiment_signal")
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Chat query execution failed: {str(e)}"
        )
