import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from schemas.sentiment import (
    SentimentAnalysisRequest,
    SentimentAnalysisResult,
    SentimentTrendsResponse
)
from services.sentiment_service import SentimentService

router = APIRouter(
    prefix="/sentiment",
    tags=["Sentiment & Emotional Wellbeing"]
)


@router.post("/analyze", response_model=SentimentAnalysisResult, status_code=status.HTTP_200_OK)
def analyze_sentiment(
    payload: SentimentAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Performs non-clinical AI sentiment and emotional tone analysis on provided text.
    Requires authentication. Rejects empty text and enforces input constraints.
    """
    cleaned_text = payload.text.strip() if payload.text else ""

    if not cleaned_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Text to analyze cannot be empty or contain only whitespace."
        )

    if len(cleaned_text) > 5000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Text length exceeds maximum allowed limit of 5000 characters."
        )

    try:
        return SentimentService.analyze_text(cleaned_text)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Sentiment analysis processing failed: {str(e)}"
        )


@router.get("/trends", response_model=SentimentTrendsResponse, status_code=status.HTTP_200_OK)
def get_sentiment_trends(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Aggregates recent emotional wellbeing signals and sentiment distribution for the authenticated user.
    Uses JWT identity strictly to enforce user isolation.
    """
    try:
        return SentimentService.get_user_sentiment_trends(user_id=current_user.id, db=db)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Sentiment trends computation failed: {str(e)}"
        )
