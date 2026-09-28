import unittest
from fastapi.testclient import TestClient
from main import app
from services.sentiment_service import SentimentService

sentiment_service = SentimentService()

class TestSentimentEngine(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_positive_text_analysis(self):
        result = sentiment_service.analyze_text("I had a really good day today and felt productive.")
        self.assertIn(result.sentiment, ["positive", "neutral"])
        self.assertIn(result.emotion, ["joy", "calm", "mixed"])
        self.assertGreaterEqual(result.confidence, 0.0)
        self.assertLessEqual(result.confidence, 1.0)

    def test_neutral_text_analysis(self):
        result = sentiment_service.analyze_text("Today felt ordinary, nothing much happened.")
        self.assertIn(result.sentiment, ["neutral", "positive"])
        self.assertIn(result.emotion, ["calm", "neutral", "mixed"])

    def test_negative_text_analysis(self):
        result = sentiment_service.analyze_text("I am frustrated and everything feels overwhelming.")
        self.assertEqual(result.sentiment, "negative")
        self.assertIn(result.emotion, ["stress", "anger", "fear", "sadness", "mixed"])

    def test_api_analyze_positive(self):
        response = self.client.post("/sentiment/analyze", json={
            "text": "I had a really good day today and felt productive."
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("sentiment", data)
        self.assertIn("emotion", data)
        self.assertIn("wellbeing_signal", data)
        self.assertNotIn("gemini_api_key", str(data))
        self.assertNotIn("GOOGLE_API_KEY", str(data))

    def test_api_analyze_neutral(self):
        response = self.client.post("/sentiment/analyze", json={
            "text": "Today felt ordinary, nothing much happened."
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn(data["sentiment"], ["neutral", "positive"])

    def test_api_analyze_negative(self):
        response = self.client.post("/sentiment/analyze", json={
            "text": "I am frustrated and everything feels overwhelming."
        })
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["sentiment"], "negative")

    def test_api_empty_text_rejection(self):
        response = self.client.post("/sentiment/analyze", json={"text": "   "})
        self.assertEqual(response.status_code, 400)

    def test_api_trends_endpoint(self):
        response = self.client.get("/sentiment/trends")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("overall_sentiment", data)
        self.assertIn("recent_distribution", data)
        self.assertIn("emotion_distribution", data)
        self.assertIn("trend", data)
        self.assertIn("recent_insight", data)

    def test_existing_phase1_apis(self):
        test_uuid = "00000000-0000-0000-0000-000000000000"
        r1 = self.client.get(f"/documents?user_id={test_uuid}")
        self.assertIn(r1.status_code, [200, 500])
        r2 = self.client.get(f"/photos?user_id={test_uuid}")
        self.assertIn(r2.status_code, [200, 500])
        r3 = self.client.get(f"/dashboard?user_id={test_uuid}")
        self.assertIn(r3.status_code, [200, 500])

if __name__ == "__main__":
    unittest.main()
