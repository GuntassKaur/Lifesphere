"""
Regression Verification Suite: Critical Bugfixes for Orbit AI & Utility Bill Upload.

Clearly distinguishes:
- Real backend + database + OCR + browser Playwright tests (against live FastAPI & Next.js)
- Mocked Gemini unit tests (using unittest.mock.patch on get_gemini_client)
"""

import io
import os
import uuid
from unittest.mock import MagicMock, patch
import fitz  # PyMuPDF
from PIL import Image, ImageDraw
import requests
from playwright.sync_api import sync_playwright

API_BASE = os.environ.get("API_BASE", "http://127.0.0.1:8000")
WEB_BASE = os.environ.get("WEB_BASE", "http://localhost:3000")


def register_user(prefix: str):
    uid = uuid.uuid4().hex[:8]
    email = f"{prefix}_{uid}@example.com"
    password = f"Pass_{uid}!123"
    r = requests.post(
        f"{API_BASE}/auth/register",
        json={"email": email, "password": password, "full_name": f"{prefix.title()} {uid}"},
        timeout=30,
    )
    assert r.status_code in (200, 201), f"Register failed: {r.status_code} {r.text}"
    login_r = requests.post(
        f"{API_BASE}/auth/login",
        json={"email": email, "password": password},
        timeout=30,
    )
    assert login_r.status_code == 200, f"Login failed: {login_r.status_code} {login_r.text}"
    token = login_r.json()["access_token"]
    return {"email": email, "password": password, "token": token, "headers": {"Authorization": f"Bearer {token}"}}


def make_pdf_bytes(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 72), text, fontsize=12)
    data = doc.tobytes()
    doc.close()
    return data


def make_png_bill_bytes() -> bytes:
    from PIL import ImageFont
    img = Image.new("RGB", (900, 340), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 28)
    except Exception:
        font = ImageFont.load_default()
    draw.text((30, 30), "BWSSB WATER BILL", fill=(0, 0, 0), font=font)
    draw.text((30, 90), "Bill Date: 2026-11-10", fill=(0, 0, 0), font=font)
    draw.text((30, 150), "Total Amount Payable: INR 840.00", fill=(0, 0, 0), font=font)
    draw.text((30, 210), "Consumption: 18 KL", fill=(0, 0, 0), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_mocked_gemini_rag_states():
    """Unit test (Mocked Gemini): verifies both grounded Gemini synthesis and honest 429 quota handling."""
    import sys
    sys.path.insert(0, os.path.join(os.getcwd(), "backend"))
    from services.rag_service import RagService
    from utils.database import SessionLocal
    from models.user import User
    from models.document import Document
    from models.enums import DocumentType, ProcessingStatus

    db = SessionLocal()
    try:
        user = db.query(User).first()
        assert user is not None

        # Ensure a temporary doc for SQL fallback matching
        doc = Document(
            user_id=user.id,
            title="Mocked Solar Warranty.pdf",
            document_type=DocumentType.WARRANTY.value,
            file_url="https://example.com/mock.pdf",
            storage_path=f"mock/{uuid.uuid4().hex}.pdf",
            mime_type="application/pdf",
            file_size=1234,
            checksum=uuid.uuid4().hex,
            extracted_text="Solar inverter warranty valid until 2030-05-01 for 5kW rooftop unit.",
            processing_status=ProcessingStatus.COMPLETED.value,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        # 1. Mocked successful Gemini synthesis
        mock_client = MagicMock()
        mock_resp = MagicMock()
        mock_resp.text = "Retrieved Vault Facts: Your Solar inverter warranty is valid until 2030-05-01 (Mocked Solar Warranty.pdf)."
        mock_client.models.generate_content.return_value = mock_resp

        with patch("services.rag_service.get_gemini_client", return_value=mock_client):
            res_ok = RagService.query_vault(user_id=user.id, query="solar inverter warranty", db=db)
        assert res_ok["grounding_status"] == "GROUNDED_IN_VAULT"
        assert res_ok["is_ai_generated"] is True
        assert len(res_ok["sources"]) >= 1

        # 2. Mocked 429 RESOURCE_EXHAUSTED
        mock_client.models.generate_content.side_effect = RuntimeError("429 RESOURCE_EXHAUSTED: Quota exceeded")
        with patch("services.rag_service.get_gemini_client", return_value=mock_client):
            res_429 = RagService.query_vault(user_id=user.id, query="solar inverter warranty", db=db)
        assert res_429["grounding_status"] == "AI_QUOTA_EXHAUSTED"
        assert res_429["is_ai_generated"] is False
        assert "quota" in res_429["answer"].lower()
        assert len(res_429["sources"]) >= 1

        db.delete(doc)
        db.commit()
        print("[PASS] 1. Mocked Gemini RAG success & 429 quota handling verified")
    finally:
        db.close()


def test_orbit_ai_real_api():
    """Real API test for Orbit AI: greeting, existing doc citation, no-match query, and reload history."""
    user = register_user("orbit_fix")

    # 1. Simple greeting should NOT return NO_MATCHING_VAULT_DATA
    r_greet = requests.post(
        f"{API_BASE}/chat/query",
        headers=user["headers"],
        json={"query": "Hello Orbit!"},
        timeout=30,
    )
    assert r_greet.status_code == 200, f"Greeting failed: {r_greet.status_code} {r_greet.text}"
    g_data = r_greet.json()
    assert g_data["grounding_status"] in ("CONVERSATIONAL", "AI_QUOTA_EXHAUSTED"), f"Unexpected greeting status: {g_data}"
    assert g_data["sources"] == []
    conv_id = g_data["conversation_id"]

    # 2. Upload & OCR a document, then query it
    pdf_bytes = make_pdf_bytes("BESCOM Electricity Invoice\nAccount: KA-9988\nTotal Amount: INR 1850.00\nUnits: 240 kWh\nBill Date: 2026-11-05")
    r_up = requests.post(
        f"{API_BASE}/documents/upload",
        headers=user["headers"],
        files={"file": ("bescom_nov_2026.pdf", pdf_bytes, "application/pdf")},
        timeout=30,
    )
    assert r_up.status_code == 201, f"Doc upload failed: {r_up.text}"
    doc_id = r_up.json()["document_id"]
    r_ocr = requests.post(f"{API_BASE}/documents/{doc_id}/process", headers=user["headers"], timeout=30)
    assert r_ocr.status_code == 200, f"OCR failed: {r_ocr.text}"

    r_doc_q = requests.post(
        f"{API_BASE}/chat/query",
        headers=user["headers"],
        json={"query": "What is my KA-9988 electricity invoice amount?", "conversation_id": conv_id},
        timeout=30,
    )
    assert r_doc_q.status_code == 200, f"Doc query failed: {r_doc_q.text}"
    dq_data = r_doc_q.json()
    assert dq_data["grounding_status"] in ("GROUNDED_IN_VAULT", "AI_QUOTA_EXHAUSTED", "AI_UNAVAILABLE")
    assert any(s["document_id"] == doc_id for s in dq_data.get("sources", [])), f"Expected citation for {doc_id}, got {dq_data}"

    # 3. Unrelated query with no matching vault info
    r_none = requests.post(
        f"{API_BASE}/chat/query",
        headers=user["headers"],
        json={"query": "Tell me about quantum flux entanglement"},
        timeout=30,
    )
    assert r_none.status_code == 200
    assert r_none.json()["grounding_status"] == "NO_MATCHING_VAULT_DATA"
    assert r_none.json()["sources"] == []

    # 4. Verify conversation history persisted
    r_conv = requests.get(f"{API_BASE}/chat/conversations/{conv_id}", headers=user["headers"], timeout=30)
    assert r_conv.status_code == 200
    assert len(r_conv.json().get("messages", [])) >= 4
    print("[PASS] 2. Orbit AI real API (greeting, doc citation, no-match, persistence) verified")


def test_utility_bill_upload_api():
    """Real API test for Utility Bill upload: unauth 401, PDF, PNG, invalid file, dedup 409, and isolation."""
    r_unauth = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        files={"file": ("bill.pdf", b"%PDF-1.4", "application/pdf")},
        timeout=15,
    )
    assert r_unauth.status_code in (401, 403)

    user_a = register_user("util_a")
    user_b = register_user("util_b")

    # 1. Valid PDF utility bill
    pdf_bytes = make_pdf_bytes(
        "BESCOM ELECTRICITY BILL\n"
        "Bill Date: 2026-11-12\n"
        "Units Consumed: 310 kWh\n"
        "Total Amount Payable: Rs. 2450.00\n"
    )
    r_pdf = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        headers=user_a["headers"],
        files={"file": ("bescom_bill.pdf", pdf_bytes, "application/pdf")},
        data={"utility_type": "electricity"},
        timeout=60,
    )
    assert r_pdf.status_code == 201, f"PDF utility upload failed: {r_pdf.status_code} {r_pdf.text}"
    rec = r_pdf.json()
    assert rec["utility_type"] == "electricity"
    assert float(rec["amount"]) == 2450.0
    assert rec["source_document_id"] is not None
    rec_id = rec["id"]

    # 2. Re-uploading identical PDF is idempotent / deduplicated (no duplicate UtilityRecord created)
    r_dup = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        headers=user_a["headers"],
        files={"file": ("bescom_bill.pdf", pdf_bytes, "application/pdf")},
        data={"utility_type": "electricity"},
        timeout=60,
    )
    assert r_dup.status_code in (200, 201, 409), f"Unexpected duplicate response: {r_dup.status_code} {r_dup.text}"
    if r_dup.status_code in (200, 201):
        assert r_dup.json()["id"] == rec_id
    r_list_after_dup = requests.get(f"{API_BASE}/lifegrid/utilities", headers=user_a["headers"], timeout=30)
    assert r_list_after_dup.status_code == 200
    assert len(r_list_after_dup.json()) == 1, f"Duplicate utility record created: {r_list_after_dup.json()}"

    # 3. Valid PNG image utility bill
    png_bytes = make_png_bill_bytes()
    r_png = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        headers=user_a["headers"],
        files={"file": ("bwssb_bill.png", png_bytes, "image/png")},
        data={"utility_type": "water"},
        timeout=90,
    )
    assert r_png.status_code == 201, f"PNG utility upload failed: {r_png.status_code} {r_png.text}"
    assert r_png.json()["utility_type"] == "water"
    assert float(r_png.json()["amount"]) == 840.0

    # 4. Invalid file type -> 400
    r_bad = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        headers=user_a["headers"],
        files={"file": ("malware.exe", b"MZ1234", "application/octet-stream")},
        timeout=30,
    )
    assert r_bad.status_code == 400, f"Expected 400 for invalid file, got {r_bad.status_code}"

    # 5. Cross-user isolation
    r_b_list = requests.get(f"{API_BASE}/lifegrid/utilities", headers=user_b["headers"], timeout=30)
    assert r_b_list.status_code == 200
    assert all(x["id"] != rec_id for x in r_b_list.json())
    r_b_del = requests.delete(f"{API_BASE}/lifegrid/utilities/{rec_id}", headers=user_b["headers"], timeout=30)
    assert r_b_del.status_code == 403
    print("[PASS] 3. Utility Bill upload API (PDF, PNG, invalid, dedup 409, isolation) verified")


def test_browser_workflows():
    """Playwright browser tests for /chat and /twin utility bill workflows + reload persistence."""
    user = register_user("ui_bugfix")
    console_errors = []
    page_errors = []

    pdf_bytes = make_pdf_bytes(
        "INDANE GAS BILL\n"
        "Bill Date: 2026-11-15\n"
        "Total Amount Payable: INR 1120.00\n"
    )
    tmp_pdf = os.path.join(os.getcwd(), "backend", "tests", "_tmp_ui_bill.pdf")
    with open(tmp_pdf, "wb") as f:
        f.write(pdf_bytes)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, channel="chrome")
            context = browser.new_context()
            page = context.new_page()
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            # Sign in
            page.goto(f"{WEB_BASE}/login", wait_until="networkidle")
            page.fill('input[type="email"]', user["email"])
            page.fill('input[type="password"]', user["password"])
            page.click('button[type="submit"]')
            page.wait_for_url(f"{WEB_BASE}/dashboard**", timeout=15000)

            # 1. Orbit AI /chat greeting + reload persistence
            page.goto(f"{WEB_BASE}/chat", wait_until="networkidle")
            page.fill('input[placeholder*="Ask Orbit AI"]', "Hello Orbit!")
            page.click('button:has-text("Send")')
            page.wait_for_selector('text="Hello Orbit!"', timeout=15000)
            page.wait_for_selector('text=/I\'m Orbit|CONVERSATIONAL|QUOTA EXHAUSTED/i', timeout=30000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector('text="Hello Orbit!"', timeout=15000)

            # 2. /twin Add Utility Bill validation + PDF Upload Bill + reload persistence
            page.goto(f"{WEB_BASE}/twin", wait_until="networkidle")
            page.click('button:has-text("Add Utility Bill")')
            page.wait_for_selector('text=/valid bill amount/i', timeout=10000)

            page.set_input_files('input[aria-label="Upload utility bill file"]', tmp_pdf)
            page.wait_for_selector('text=/1120/', timeout=30000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector('text=/1120/', timeout=15000)

            browser.close()
    finally:
        if os.path.exists(tmp_pdf):
            os.remove(tmp_pdf)

    assert not page_errors, f"Page errors detected: {page_errors}"
    assert not console_errors, f"Console errors detected: {console_errors}"
    print("[PASS] 4. Playwright browser workflows (/chat & /twin Upload Bill + reload) verified with 0 errors")


if __name__ == "__main__":
    test_mocked_gemini_rag_states()
    test_orbit_ai_real_api()
    test_utility_bill_upload_api()
    test_browser_workflows()
    print("\nALL CRITICAL BUGFIX VERIFICATION TESTS PASSED!")
