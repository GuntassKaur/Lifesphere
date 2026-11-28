import uuid
import unittest
from fastapi.testclient import TestClient
from main import app
from utils.deps import get_current_user
from models.user import User
from models.memory_event import MemoryEvent
from services.sentiment_service import SentimentService

sentiment_service = SentimentService()


class TestSentimentEngine(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.test_user_id = uuid.uuid4()
        self.test_user = User(
            id=self.test_user_id,
            full_name="Test User",
            email=f"test_{self.test_user_id.hex[:6]}@lifesphere.ai",
            password_hash="test_hashed_pwd"
        )

    def tearDown(self):
        app.dependency_overrides.clear()

    def test_unauthenticated_access_rejected(self):
        """Unauthenticated requests to sentiment endpoints must return 401 Unauthorized."""
        app.dependency_overrides.clear()
        res_analyze = self.client.post("/sentiment/analyze", json={"text": "Hello world"})
        self.assertEqual(res_analyze.status_code, 401)

        res_trends = self.client.get("/sentiment/trends")
        self.assertEqual(res_trends.status_code, 401)

    def test_positive_text_analysis(self):
        result = sentiment_service.analyze_text("I had a really good day today and felt productive.")
        self.assertIn(result.sentiment, ["positive", "neutral"])
        self.assertIn(result.emotion, ["joy", "calm", "mixed"])
        self.assertGreaterEqual(result.confidence, 0.0)
        self.assertLessEqual(result.confidence, 1.0)
        self.assertIsInstance(result.is_ai_generated, bool)
        self.assertIn(result.source, ["gemini", "heuristic"])

    def test_neutral_text_analysis(self):
        result = sentiment_service.analyze_text("Today felt ordinary, nothing much happened.")
        self.assertIn(result.sentiment, ["neutral", "positive"])
        self.assertIn(result.emotion, ["calm", "neutral", "mixed"])

    def test_negative_text_analysis(self):
        result = sentiment_service.analyze_text("I am frustrated and everything feels overwhelming.")
        self.assertEqual(result.sentiment, "negative")
        self.assertIn(result.emotion, ["stress", "anger", "fear", "sadness", "mixed"])

    def test_heuristic_fallback_distinction(self):
        """Heuristic fallback output must be clearly marked with is_ai_generated=False and source='heuristic'."""
        fallback_res = sentiment_service._fallback_heuristic_analysis("Testing offline fallback mode")
        self.assertFalse(fallback_res.is_ai_generated)
        self.assertEqual(fallback_res.source, "heuristic")

    def test_api_analyze_authenticated(self):
        app.dependency_overrides[get_current_user] = lambda: self.test_user
        response = self.client.post(
            "/sentiment/analyze",
            json={"text": "I had a really good day today and felt productive."}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("sentiment", data)
        self.assertIn("emotion", data)
        self.assertIn("wellbeing_signal", data)
        self.assertIn("is_ai_generated", data)
        self.assertIn("source", data)

    def test_api_empty_text_rejection(self):
        app.dependency_overrides[get_current_user] = lambda: self.test_user
        response = self.client.post(
            "/sentiment/analyze",
            json={"text": "   "}
        )
        self.assertEqual(response.status_code, 400)

    def test_api_oversized_text_rejection(self):
        app.dependency_overrides[get_current_user] = lambda: self.test_user
        oversized = "a" * 5001
        response = self.client.post(
            "/sentiment/analyze",
            json={"text": oversized}
        )
        self.assertEqual(response.status_code, 400)

    def test_memory_event_sentiment_persistence(self):
        """Test persisting sentiment fields directly on MemoryEvent entity."""
        test_uuid = uuid.uuid4()
        event = MemoryEvent(
            id=test_uuid,
            user_id=self.test_user_id,
            title="Goa Coastal Journey",
            description="Four days of beaches, coastal road trips, and seafood dinners."
        )

        res = sentiment_service._fallback_heuristic_analysis(f"{event.title}. {event.description}")
        event.sentiment = res.sentiment
        event.emotion = res.emotion
        event.confidence = res.confidence
        event.intensity = res.intensity
        event.wellbeing_signal = res.wellbeing_signal
        event.sentiment_source = res.source

        self.assertEqual(event.sentiment, "positive")
        self.assertEqual(event.emotion, "joy")
        self.assertEqual(event.sentiment_source, "heuristic")

    def test_orbit_chat_endpoint_authenticated(self):
        """Chat query endpoint must require auth and integrate sentiment analysis."""
        app.dependency_overrides.clear()
        res_unauth = self.client.post("/chat/query", json={"query": "How am I feeling?"})
        self.assertEqual(res_unauth.status_code, 401)

        app.dependency_overrides[get_current_user] = lambda: self.test_user
        res_auth = self.client.post(
            "/chat/query",
            json={"query": "I feel overwhelmed with college and deadlines lately."}
        )
        self.assertEqual(res_auth.status_code, 200)
        data = res_auth.json()
        self.assertIn("answer", data)
        self.assertIn("sentiment_signal", data)
        if data["sentiment_signal"]:
            self.assertEqual(data["sentiment_signal"]["sentiment"], "negative")


if __name__ == "__main__":
    unittest.main()
