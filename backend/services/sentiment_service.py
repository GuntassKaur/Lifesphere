import uuid
import logging
from typing import Dict, Any, List, Optional
from google import genai
from google.genai import types
from sqlalchemy.orm import Session
from schemas.sentiment import SentimentAnalysisResult, SentimentTrendsResponse, SentimentSignalItem
from services.gemini_service import get_gemini_client
from models.memory_event import MemoryEvent
from models.photo import Photo
from models.document import Document

logger = logging.getLogger(__name__)


class SentimentService:
    @staticmethod
    def _fallback_heuristic_analysis(text: str) -> SentimentAnalysisResult:
        """
        Non-AI heuristic fallback for offline testing or missing Gemini API keys.
        Extracts emotional signals cleanly without throwing runtime exceptions.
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
            keywords=keywords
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
                model="gemini-2.5-flash",
                contents=prompt,
                config=config
            )

            parsed = SentimentAnalysisResult.model_validate_json(response.text)
            return parsed

        except Exception as e:
            logger.warning(f"Gemini API sentiment analysis fallback engaged: {str(e)}")
            return cls._fallback_heuristic_analysis(text)

    @classmethod
    def get_user_sentiment_trends(cls, user_id: Optional[uuid.UUID] = None, db: Optional[Session] = None) -> SentimentTrendsResponse:
        """
        Aggregates recent memory events, photo captions, and document summaries to generate
        overall emotional wellbeing trends and recent signals for a user.
        """
        memories = []
        if db is not None and user_id is not None:
            try:
                memories = db.query(MemoryEvent).filter(
                    MemoryEvent.user_id == user_id,
                    MemoryEvent.deleted_at == None
                ).order_by(MemoryEvent.created_at.desc()).limit(10).all()
            except Exception:
                memories = []

        signals: List[SentimentSignalItem] = []
        pos_count, neu_count, neg_count = 0, 0, 0
        emotion_counts: Dict[str, int] = {}

        if memories:
            for mem in memories:
                eval_text = f"{mem.title}. {mem.description or ''}"
                analysis = cls.analyze_text(eval_text)

                if analysis.sentiment == "positive":
                    pos_count += 1
                elif analysis.sentiment == "negative":
                    neg_count += 1
                else:
                    neu_count += 1

                emotion_counts[analysis.emotion] = emotion_counts.get(analysis.emotion, 0) + 1

                date_str = mem.event_date.strftime("%b %d, %Y") if mem.event_date else "Recent"
                signals.append(SentimentSignalItem(
                    id=str(mem.id),
                    date=date_str,
                    source_title=mem.title,
                    sentiment=analysis.sentiment,
                    emotion=analysis.emotion,
                    wellbeing_signal=analysis.wellbeing_signal,
                    snippet=analysis.summary
                ))
        else:
            # Provide pre-analyzed fallback signals matching default dataset for UI continuity
            default_samples = [
                ("mem-1", "Goa Coastal Journey", "Four days of beaches, coastal road trips, seafood dinners, and sunsets.", "positive", "joy", "stable", "Mar 15, 2026"),
                ("mem-2", "College Internship Milestone", "Completed 12-week product engineering internship. Delivered 3 major feature releases.", "positive", "joy", "stable", "Aug 14, 2026"),
                ("mem-3", "Family Birthday Celebration", "Family gathering with 14 photographs captured, cake order, and warm memories.", "positive", "calm", "stable", "Aug 14, 2026"),
                ("doc-elec", "BSES Yamuna Electricity Bill", "Monthly domestic electricity bill. Due date is tomorrow. Auto-pay not active.", "negative", "stress", "elevated", "Aug 30, 2026"),
                ("doc-pass", "Indian Passport Expiry Warning", "Official Republic of India passport. Expiry date approaching in 18 days.", "neutral", "calm", "stable", "Sep 1, 2026"),
            ]

            for sid, stitle, sdesc, sent, emot, well, sdate in default_samples:
                if sent == "positive":
                    pos_count += 1
                elif sent == "negative":
                    neg_count += 1
                else:
                    neu_count += 1
                emotion_counts[emot] = emotion_counts.get(emot, 0) + 1

                signals.append(SentimentSignalItem(
                    id=sid,
                    date=sdate,
                    source_title=stitle,
                    sentiment=sent,
                    emotion=emot,
                    wellbeing_signal=well,
                    snippet=sdesc
                ))

        total = pos_count + neu_count + neg_count
        if pos_count >= neg_count and pos_count >= neu_count:
            overall = "positive"
            trend = "improving"
            insight = "Your recent life events show a strong positive emotional pattern, driven by travel milestones and celebrations."
        elif neg_count > pos_count and neg_count > neu_count:
            overall = "negative"
            trend = "declining"
            insight = "Recent entries highlight elevated stress signals related to upcoming bill deadlines and expiries."
        else:
            overall = "neutral"
            trend = "stable"
            insight = "Your emotional signals remain stable and balanced across routine personal records and milestones."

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
