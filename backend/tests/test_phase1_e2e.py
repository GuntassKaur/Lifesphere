import io
import os
import sys
import uuid
import time
import fitz  # PyMuPDF
from PIL import Image
import httpx

BASE_URL = "http://127.0.0.1:8000"


def make_test_pdf() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "BESCOM Electricity Invoice #LS-9981\n"
        "Account Holder: Indiranagar Smart Home\n"
        "Billing Period: November 2026\n"
        "Total Amount Due: INR 4230.00\n"
        "Due Date: 2026-12-15\n"
        "Appliance Warranty Reference: Samsung Split AC valid until 2027-06-15\n",
    )
    buf = doc.tobytes()
    doc.close()
    return buf


def make_test_jpeg() -> bytes:
    img = Image.new("RGB", (128, 128), color=(36, 120, 96))
    exif = img.getexif()
    exif[36867] = "2026:11:15 14:30:00"  # DateTimeOriginal
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    return buf.getvalue()


def main():
    email = f"phase1_e2e_{uuid.uuid4().hex[:8]}@lifesphere.ai"
    password = "Phase1TestPassword!2026"

    with httpx.Client(base_url=BASE_URL, timeout=90.0) as client:
        # 1. Health
        r = client.get("/health/db")
        assert r.status_code == 200 and r.json()["database"] == "connected", r.text
        print("[PASS] 1. Health DB connected")

        # 2. Register & Login
        r = client.post("/auth/register", json={"full_name": "Phase1 Tester", "email": email, "password": password})
        assert r.status_code == 201, r.text
        r = client.post("/auth/login", json={"email": email, "password": password})
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        r = client.get("/auth/me", headers=headers)
        assert r.status_code == 200 and r.json()["email"] == email, r.text
        print("[PASS] 2. Register, Login, /auth/me")

        # 3. Upload Document
        pdf_bytes = make_test_pdf()
        r = client.post(
            "/documents/upload",
            headers=headers,
            files={"file": ("bescom_ls9981.pdf", pdf_bytes, "application/pdf")},
        )
        assert r.status_code == 201, r.text
        doc_id = r.json()["document_id"]
        print(f"[PASS] 3. Document uploaded: {doc_id}")

        # 4. Process OCR (PyMuPDF text fallback)
        r = client.post(f"/documents/{doc_id}/process", headers=headers)
        assert r.status_code == 200, r.text
        ocr_data = r.json()
        assert ocr_data["characters_extracted"] > 0, ocr_data
        docs_list = client.get("/documents", headers=headers).json()
        doc_row = next(d for d in docs_list if d["id"] == doc_id)
        assert "LS-9981" in (doc_row.get("extracted_text") or ""), doc_row
        print(f"[PASS] 4. Document OCR extracted ({ocr_data['characters_extracted']} chars)")

        # 5. Analyze Document
        r = client.post(f"/documents/{doc_id}/analyze", headers=headers)
        assert r.status_code == 200, r.text
        analysis = r.json()
        assert analysis.get("summary"), analysis
        print(f"[PASS] 5. Document AI analyzed (category={analysis['category']})")

        # 6. Embed Document
        r = client.post(f"/documents/{doc_id}/embed", headers=headers)
        assert r.status_code == 200, r.text
        embed_data = r.json()
        assert embed_data["chunks_created"] >= 1, embed_data
        print(f"[PASS] 6. Document embedded ({embed_data['chunks_created']} chunks)")

        # 7. Hybrid Search (direct pgvector + relational, no LLM chat)
        t0 = time.time()
        r = client.get("/search", headers=headers, params={"query": "LS-9981"})
        elapsed = time.time() - t0
        assert r.status_code == 200, r.text
        search_data = r.json()
        assert any(item["id"] == doc_id for item in search_data["results"]), search_data
        print(f"[PASS] 7. Hybrid Search matched uploaded document in {elapsed:.2f}s")

        # 8. Orbit RAG Query
        r = client.post("/chat/query", headers=headers, json={"query": "What is my BESCOM invoice number and total amount due?"})
        assert r.status_code == 200, r.text
        rag_data = r.json()
        assert rag_data.get("answer"), rag_data
        assert any(src["document_id"] == doc_id for src in rag_data.get("sources", [])), rag_data
        print("[PASS] 8. Orbit RAG cited uploaded document")

        # 9. Photo Upload + Analyze (location preserved)
        jpg_bytes = make_test_jpeg()
        r = client.post(
            "/photos/upload",
            headers=headers,
            files={"file": ("garden_test.jpg", jpg_bytes, "image/jpeg")},
        )
        assert r.status_code == 201, r.text
        photo_id = r.json()["photo_id"]
        orig_location = r.json().get("location")

        r = client.post(f"/photos/{photo_id}/analyze", headers=headers)
        assert r.status_code == 200, r.text
        assert r.json().get("caption"), r.text

        r = client.get("/photos", headers=headers)
        assert r.status_code == 200, r.text
        photo_row = next(p for p in r.json() if p["id"] == photo_id)
        assert photo_row["location"] == orig_location, f"Location overwritten! {photo_row}"
        assert photo_row["caption"], photo_row
        print("[PASS] 9. Photo upload + EXIF + AI caption (location preserved)")

        # 10. Timeline Create + List + Delete
        r = client.post(
            "/timeline",
            headers=headers,
            json={"title": "Phase 1 Milestone", "description": "Verified DB persistence", "city": "Bengaluru", "country": "India"},
        )
        assert r.status_code == 201, r.text
        event_id = r.json()["id"]
        r = client.get("/timeline", headers=headers)
        assert r.status_code == 200, r.text
        assert any(item["id"] == event_id for item in r.json()["items"]), r.text
        r = client.delete(f"/timeline/{event_id}", headers=headers)
        assert r.status_code == 200, r.text
        print("[PASS] 10. Timeline POST -> GET -> DELETE")

        # 11. Reminders Create + List + Update + Delete
        r = client.post(
            "/reminders",
            headers=headers,
            json={
                "title": "Verify BESCOM Payment",
                "reminder_type": "bill_due",
                "due_date": "2026-12-15T10:00:00Z",
                "status": "pending",
            },
        )
        assert r.status_code == 201, r.text
        rem_id = r.json()["id"]
        r = client.patch(f"/reminders/{rem_id}", headers=headers, json={"status": "completed"})
        assert r.status_code == 200 and r.json()["status"] == "completed", r.text
        r = client.delete(f"/reminders/{rem_id}", headers=headers)
        assert r.status_code in (200, 204), r.text
        print("[PASS] 11. Reminders POST -> PATCH -> DELETE")

    print("\nALL PHASE 1 BACKEND E2E CHECKS PASSED!")


if __name__ == "__main__":
    main()
