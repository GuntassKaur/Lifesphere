import uuid
from typing import List, Dict, Any, Literal
from pydantic import BaseModel, Field


class SentimentAnalysisRequest(BaseModel):
    text: str = Field(..., description="The user text to analyze (max 5000 characters)")


class SentimentAnalysisResult(BaseModel):
    sentiment: Literal["positive", "neutral", "negative"] = Field(..., description="Overall sentiment classification")
    emotion: Literal["joy", "calm", "sadness", "anger", "fear", "stress", "mixed"] = Field(..., description="Primary detected emotion")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Estimated signal confidence")
    intensity: float = Field(..., ge=0.0, le=1.0, description="Estimated emotional intensity")
    summary: str = Field(..., description="Concise non-clinical summary of emotional tone")
    wellbeing_signal: Literal["stable", "low", "elevated"] = Field(..., description="Estimated non-clinical wellbeing signal")
    keywords: List[str] = Field(default_factory=list, description="Key emotional or contextual keywords extracted")

    class Config:
        from_attributes = True


class SentimentSignalItem(BaseModel):
    id: str
    date: str
    source_title: str
    sentiment: str
    emotion: str
    wellbeing_signal: str
    snippet: str


class SentimentTrendsResponse(BaseModel):
    overall_sentiment: str
    primary_emotion: str
    wellbeing_signal: str
    recent_distribution: Dict[str, int]
    emotion_distribution: Dict[str, int]
    trend: str
    recent_insight: str
    recent_signals: List[SentimentSignalItem]
    disclaimer: str = "These insights are AI-generated emotional signals, not medical or psychological diagnoses."
