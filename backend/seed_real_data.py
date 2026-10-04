import os, sys
sys.path.insert(0, '.')
from dotenv import load_dotenv
load_dotenv()
from datetime import datetime, timezone
import uuid

from utils.database import SessionLocal
from utils.security import hash_password
from models.user import User
from models.memory_event import MemoryEvent
from models.document import Document
from models.document_chunk import DocumentChunk
from models.reminder import Reminder
from models.utility_record import UtilityRecord
from services.embedding_service import EmbeddingService

db = SessionLocal()

try:
    # 1. Get or create test user
    user = db.query(User).filter(User.email == "test@lifesphere.ai").first()
    if not user:
        user = User(
            id=uuid.uuid4(),
            email="test@lifesphere.ai",
            full_name="Test User",
            password_hash=hash_password("Password123!"),
            created_at=datetime.now(timezone.utc)
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    print(f"User ID: {user.id}")

    # 2. Seed MemoryEvents
    events_data = [
        {
            "title": "Goa Beach Vacation with Friends",
            "description": "Spent 4 days in North Goa visiting Baga Beach, Fort Aguada, and enjoying coastal seafood. Rented scooters and watched sunsets at Vagator.",
            "event_date": datetime(2026, 3, 15, 10, 0, tzinfo=timezone.utc),
            "city": "Goa",
            "country": "India",
            "sentiment": "positive",
            "emotion": "joy",
            "confidence": 0.95,
            "intensity": 0.9,
            "wellbeing_signal": "positive"
        },
        {
            "title": "Team Dinner & Watersports at Baga Beach",
            "description": "Had parasailing session followed by team dinner at Tito's Lane in Goa. Total group expenditure was 45,000 INR.",
            "event_date": datetime(2026, 3, 16, 18, 30, tzinfo=timezone.utc),
            "city": "Goa",
            "country": "India",
            "sentiment": "positive",
            "emotion": "excitement",
            "confidence": 0.92,
            "intensity": 0.88,
            "wellbeing_signal": "positive"
        },
        {
            "title": "Annual Health Checkup & Dental Clinic",
            "description": "Completed annual physical test. Doctor noted Vitamin D levels at 22 ng/mL (slightly low) and recommended Vit D3 supplements.",
            "event_date": datetime(2026, 2, 10, 9, 0, tzinfo=timezone.utc),
            "city": "Mumbai",
            "country": "India",
            "sentiment": "neutral",
            "emotion": "calm",
            "confidence": 0.89,
            "intensity": 0.5,
            "wellbeing_signal": "neutral"
        }
    ]

    for ed in events_data:
        existing = db.query(MemoryEvent).filter(
            MemoryEvent.user_id == user.id,
            MemoryEvent.title == ed["title"]
        ).first()
        if not existing:
            ev = MemoryEvent(
                id=uuid.uuid4(),
                user_id=user.id,
                title=ed["title"],
                description=ed["description"],
                event_date=ed["event_date"],
                city=ed["city"],
                country=ed["country"],
                sentiment=ed["sentiment"],
                emotion=ed["emotion"],
                confidence=ed["confidence"],
                intensity=ed["intensity"],
                wellbeing_signal=ed["wellbeing_signal"],
                sentiment_source="groq_llama3",
                sentiment_analyzed_at=datetime.now(timezone.utc),
                created_at=datetime.now(timezone.utc)
            )
            db.add(ev)
    db.commit()

    # 3. Seed Documents & Document Chunks via RAG Service
    doc1 = db.query(Document).filter(Document.user_id == user.id, Document.title == "Goa Vacation Itinerary & Expense Report").first()
    if not doc1:
        doc1 = Document(
            id=uuid.uuid4(),
            user_id=user.id,
            title="Goa Vacation Itinerary & Expense Report",
            document_type="receipt",
            file_url="https://storage.lifesphere.ai/docs/goa_trip_expenses.pdf",
            extracted_text="Goa vacation itinerary March 15-18, 2026. We stayed near Baga Beach and visited Fort Aguada, Anjuna, and Vagator sunset point. Total trip expenses amounted to 45,000 INR including flight tickets, beachfront hotel booking, dinner at Tito's Lane, and scooter rentals.",
            summary="4-day trip to Goa in March 2026 costing 45,000 INR.",
            processing_status="completed",
            upload_date=datetime.now(timezone.utc),
            created_at=datetime.now(timezone.utc)
        )
        db.add(doc1)
        db.commit()
        db.refresh(doc1)

        # Ingest document text into chunks with vector embeddings using EmbeddingService
        EmbeddingService.process_document(document_id=doc1.id, db=db)
        print("Indexed Doc 1 into RAG vector search!")

    doc2 = db.query(Document).filter(Document.user_id == user.id, Document.title == "Annual Health Report 2026").first()
    if not doc2:
        doc2 = Document(
            id=uuid.uuid4(),
            user_id=user.id,
            title="Annual Health Report 2026",
            document_type="other",
            file_url="https://storage.lifesphere.ai/docs/health_report_2026.pdf",
            extracted_text="Routine medical lab analysis: Vitamin D 25-OH is 22 ng/mL (reference range 30-100 ng/mL). Blood pressure 118/78 mmHg, normal lipid panel. Doctor recommendation: take 1000 IU daily Vitamin D3 supplement.",
            summary="Vitamin D level is 22 ng/mL (low). BP and lipids are normal.",
            processing_status="completed",
            upload_date=datetime.now(timezone.utc),
            created_at=datetime.now(timezone.utc)
        )
        db.add(doc2)
        db.commit()
        db.refresh(doc2)

        EmbeddingService.process_document(document_id=doc2.id, db=db)
        print("Indexed Doc 2 into RAG vector search!")

    # 4. Seed Reminders
    rem1 = db.query(Reminder).filter(Reminder.user_id == user.id, Reminder.title == "Buy Vitamin D3 Supplements").first()
    if not rem1:
        db.add(Reminder(
            id=uuid.uuid4(),
            user_id=user.id,
            title="Buy Vitamin D3 Supplements",
            reminder_type="custom",
            due_date=datetime(2026, 4, 1, 10, 0, tzinfo=timezone.utc),
            status="pending",
            notes="1000 IU daily as advised by doctor",
            created_at=datetime.now(timezone.utc)
        ))
        db.commit()

    print("Data seeding completed successfully!")

finally:
    db.close()
