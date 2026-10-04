import uuid
import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from google import genai
from google.genai import types
from sqlalchemy.orm import Session
from schemas.sentiment import SentimentAnalysisResult, SentimentTrendsResponse, SentimentSignalItem
from services.gemini_service import get_gemini_client
from models.memory_event import MemoryEvent
from utils.config import GEMINI_MODEL

logger = logging.getLogger(__name__)


class SentimentService:
    @staticmethod
    def _fallback_heuristic_analysis(text: str) -> SentimentAnalysisResult:
        """
        Non-AI heuristic fallback for offline testing or missing Gemini API keys.
        Extracts emotional signals cleanly without throwing runtime exceptions.
        Clearly marks output as non-AI generated.
        """
        lower = text.lower()

        pos_words = ["good", "great", "happy", "awesome", "productive", "enjoyed", "love", "sunset", "wonderful", "celebration", "beach", "fun", "pleasant"]
        neg_words = ["bad", "frustrated", "overwhelming", "overwhelmed", "terrible", "sad", "angry", "stressed", "stressful", "expired", "delay", "issue", "problem"]

        pos_count = sum(1 for w in pos_words if w in lower)
        neg_count = sum(1 for w in neg_words if w in lower)

        if pos_count > neg_count:
            sentiment = "positive"
            emotion = "joy"
            wellbeing = "stable"
            summary = "The entry reflects a positive, productive, and uplifting tone."
            confidence = min(0.6 + (pos_count * 0.1), 0.95)
            intensity = min(0.5 + (pos_count * 0.1), 0.9)
        elif neg_count > pos_count:
            sentiment = "negative"
            if any(w in lower for w in ["frustrated", "overwhelming", "stressed", "problem"]):
                emotion = "stress"
            else:
                emotion = "sadness"
            wellbeing = "elevated"  # elevated stress signal
            summary = "The entry expresses feelings of stress, frustration, or challenge."
            confidence = min(0.6 + (neg_count * 0.1), 0.95)
            intensity = min(0.6 + (neg_count * 0.1), 0.95)
        else:
            sentiment = "neutral"
            emotion = "calm"
            wellbeing = "stable"
            summary = "The entry reflects an even, neutral tone focusing on routine events."
            confidence = 0.85
            intensity = 0.3

        # Extract basic keywords
        words = [w.strip(".,!?;:") for w in lower.split() if len(w) > 4]
        keywords = list(set(words[:5]))

        return SentimentAnalysisResult(
            sentiment=sentiment,
            emotion=emotion,
            confidence=round(confidence, 2),
            intensity=round(intensity, 2),
            summary=summary,
            wellbeing_signal=wellbeing,
            keywords=keywords,
            is_ai_generated=False,
            source="heuristic"
        )

    @classmethod
    def analyze_text(cls, text: str) -> SentimentAnalysisResult:
        """
        Performs non-clinical AI sentiment and emotional wellbeing analysis on user text.
        Reuses GeminiService client with structured response schema.
        """
        if not text or not text.strip():
            raise ValueError("Text to analyze cannot be empty.")

        try:
            client = get_gemini_client()

            system_instruction = (
                "You are an AI Sentiment & Emotional Wellbeing Intelligence Processor for a Personal OS. "
                "Your task is to analyze the emotional tone of text entries (such as personal journals, memory notes, or messages). "
                "STRICT RULES:\n"
                "1. DO NOT provide psychiatric or medical diagnoses. Do NOT mention depression, anxiety disorder, PTSD, bipolar disorder, or clinical conditions.\n"
                "2. Classify sentiment strictly as: 'positive', 'neutral', or 'negative'.\n"
                "3. Classify emotion strictly as one of: 'joy', 'calm', 'sadness', 'anger', 'fear', 'stress', 'mixed'.\n"
                "4. If text is ambiguous or routine, choose 'neutral' or 'calm' with moderate confidence.\n"
                "5. Provide a 1-2 sentence non-judgmental, non-clinical summary of emotional tone.\n"
                "6. Estimate a non-clinical wellbeing_signal: 'stable', 'low', or 'elevated'."
            )

            prompt = f"Analyze the emotional tone of the following text:\n\n\"{text}\""

            config = types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=SentimentAnalysisResult
            )

            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=config
            )

            parsed = SentimentAnalysisResult.model_validate_json(response.text)
            parsed.is_ai_generated = True
            parsed.source = "gemini"
            return parsed

        except Exception as e:
            logger.warning(f"Gemini API sentiment analysis fallback engaged: {str(e)}")
            return cls._fallback_heuristic_analysis(text)

    @classmethod
    def analyze_and_store_memory_event_sentiment(
        cls,
        event: MemoryEvent,
        db: Session,
        force: bool = False
    ) -> Optional[SentimentAnalysisResult]:
        """
        Analyzes a MemoryEvent's title and description, then persists the structured
        sentiment fields on the database entity. Skips analysis if valid sentiment exists and force is False.
        """
        if not event:
            return None

        # Skip if already analyzed unless forced
        if not force and event.sentiment is not None:
            return SentimentAnalysisResult(
                sentiment=event.sentiment,
                emotion=event.emotion or "calm",
                confidence=event.confidence or 0.85,
                intensity=event.intensity or 0.5,
                summary=event.description or f"Memory event: {event.title}",
                wellbeing_signal=event.wellbeing_signal or "stable",
                keywords=[],
                is_ai_generated=(event.sentiment_source == "gemini"),
                source=event.sentiment_source or "heuristic"
            )

        eval_text = f"{event.title}. {event.description or ''}".strip()
        if not eval_text:
            return None

        try:
            result = cls.analyze_text(eval_text)

            event.sentiment = result.sentiment
            event.emotion = result.emotion
            event.confidence = result.confidence
            event.intensity = result.intensity
            event.wellbeing_signal = result.wellbeing_signal
            event.sentiment_source = result.source
            event.sentiment_analyzed_at = datetime.now(timezone.utc)
            db.commit()

            return result
        except Exception as e:
            logger.warning(f"Failed to analyze and store sentiment for event {event.id}: {e}")
            db.rollback()
            return None

    @classmethod
    def get_user_sentiment_trends(
        cls,
        user_id: uuid.UUID,
        db: Session
    ) -> SentimentTrendsResponse:
        """
        Aggregates persisted sentiment fields from user's MemoryEvent records.
        Backfills un-analyzed records once to persist sentiment, then reads stored data directly.
        """
        memories = db.query(MemoryEvent).filter(
            MemoryEvent.user_id == user_id,
            MemoryEvent.deleted_at == None
        ).order_by(MemoryEvent.created_at.desc()).limit(15).all()

        signals: List[SentimentSignalItem] = []
        pos_count, neu_count, neg_count = 0, 0, 0
        emotion_counts: Dict[str, int] = {}

        if not memories:
            # Authenticated user has no memories stored in database
            return SentimentTrendsResponse(
                overall_sentiment="neutral",
                primary_emotion="calm",
                wellbeing_signal="stable",
                recent_distribution={"positive": 0, "neutral": 0, "negative": 0},
                emotion_distribution={"calm": 0},
                trend="stable",
                recent_insight="No emotional patterns yet. Add a few memories or journal entries to start building your insights.",
                recent_signals=[]
            )

        for mem in memories:
            # Backfill once if missing persisted sentiment
            if mem.sentiment is None:
                cls.analyze_and_store_memory_event_sentiment(mem, db)

            sent = mem.sentiment or "neutral"
            emot = mem.emotion or "calm"
            well = mem.wellbeing_signal or "stable"

            if sent == "positive":
                pos_count += 1
            elif sent == "negative":
                neg_count += 1
            else:
                neu_count += 1

            emotion_counts[emot] = emotion_counts.get(emot, 0) + 1

            date_str = mem.event_date.strftime("%b %d, %Y") if mem.event_date else mem.created_at.strftime("%b %d, %Y")
            snippet_text = mem.description if mem.description else f"Memory event: {mem.title}"

            signals.append(SentimentSignalItem(
                id=str(mem.id),
                date=date_str,
                source_title=mem.title,
                sentiment=sent,
                emotion=emot,
                wellbeing_signal=well,
                snippet=snippet_text[:120]
            ))

        total = pos_count + neu_count + neg_count
        if pos_count >= neg_count and pos_count >= neu_count:
            overall = "positive"
            trend = "improving"
            insight = "Your recent life entries show an overall positive and uplifting emotional pattern."
        elif neg_count > pos_count and neg_count > neu_count:
            overall = "negative"
            trend = "declining"
            insight = "Recent entries reflect elevated stress signals and challenging events."
        else:
            overall = "neutral"
            trend = "stable"
            insight = "Your emotional signals remain stable and balanced across your recent entries."

        primary_emotion = max(emotion_counts, key=emotion_counts.get) if emotion_counts else "calm"

        return SentimentTrendsResponse(
            overall_sentiment=overall,
            primary_emotion=primary_emotion,
            wellbeing_signal="stable" if overall != "negative" else "elevated",
            recent_distribution={
                "positive": pos_count,
                "neutral": neu_count,
                "negative": neg_count
            },
            emotion_distribution=emotion_counts,
            trend=trend,
            recent_insight=insight,
            recent_signals=signals
        )
