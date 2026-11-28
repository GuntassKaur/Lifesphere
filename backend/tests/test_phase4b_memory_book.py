"""
Phase 4B Verification Suite: Memory Book & Personal Journal Intelligence.

Distinguishes:
- Mocked Gemini tests: unit tests patching _run_gemini_journal_cleanup / get_gemini_client
  for both successful transcription cleanup and 429 quota failure.
- Real API + Real OCR + Real DB + Playwright Browser tests:
  manual CRUD, PDF & image handwritten uploads, original OCR text preservation,
  user isolation (403/404), On This Day across multiple years (including leap-day),
  Timeline & Global Search & Orbit AI integration, and interactive Book UI navigation.
"""

import io
import os
import sys
import uuid
from unittest.mock import MagicMock, patch
import fitz  # PyMuPDF
from PIL import Image, ImageDraw, ImageFont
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


def make_png_journal_bytes() -> bytes:
    img = Image.new("RGB", (900, 320), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 28)
    except Exception:
        font = ImageFont.load_default()
    draw.text((30, 40), "Diary Note: 2024-11-27", fill=(0, 0, 0), font=font)
    draw.text((30, 110), "Walked through Lalbagh botanical garden at dawn.", fill=(0, 0, 0), font=font)
    draw.text((30, 180), "Remembered Grandpa's advice on patience.", fill=(0, 0, 0), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_mocked_gemini_journal_processing():
    """Mocked Gemini test: verifies both successful cleanup and 429 failure preservation."""
    sys.path.insert(0, os.path.join(os.getcwd(), "backend"))
    from services.journal_service import _run_gemini_journal_cleanup

    mock_client = MagicMock()
    mock_resp = MagicMock()
    mock_resp.text = (
        '{"suggested_title": "Morning Walk at Lalbagh", '
        '"cleaned_draft": "Walked through Lalbagh botanical garden at dawn.", '
        '"summary": "A peaceful dawn walk at Lalbagh.", '
        '"tags": ["lalbagh", "morning"], '
        '"extracted_date": "2024-11-27", '
        '"suggested_reminders": []}'
    )
    mock_client.models.generate_content.return_value = mock_resp
    with patch("services.journal_service.get_gemini_client", return_value=mock_client):
        parsed, err = _run_gemini_journal_cleanup("Walked thru Lalbagh at dawn")
    assert parsed is not None and err is None
    assert parsed.suggested_title == "Morning Walk at Lalbagh"

    mock_client.models.generate_content.side_effect = RuntimeError("429 RESOURCE_EXHAUSTED")
    with patch("services.journal_service.get_gemini_client", return_value=mock_client):
        parsed2, err2 = _run_gemini_journal_cleanup("Walked thru Lalbagh at dawn")
    assert parsed2 is None and err2 is not None and "quota" in err2.lower()
    print("[PASS] 1. Mocked Gemini journal cleanup & 429 failure preservation verified")


def test_journal_api_crud_ocr_on_this_day_and_integration():
    """Real API + OCR + DB + Timeline + Search + Orbit AI + User Isolation tests."""
    # 1. Unauthenticated rejected
    assert requests.get(f"{API_BASE}/journal", timeout=15).status_code in (401, 403)
    assert requests.get(f"{API_BASE}/journal/on-this-day", timeout=15).status_code in (401, 403)

    user_a = register_user("journal_a")
    user_b = register_user("journal_b")

    # 2. Manual CRUD (2023-11-27 and 2024-02-29 leap-day)
    r_man = requests.post(
        f"{API_BASE}/journal",
        headers=user_a["headers"],
        json={
            "title": "First Solo Concert",
            "entry_date": "2023-11-27",
            "chapter": "Milestones",
            "content": "Played acoustic guitar on stage for the very first time in Bengaluru.",
            "tags": ["music", "milestone"],
        },
        timeout=30,
    )
    assert r_man.status_code == 201, f"Manual create failed: {r_man.text}"
    man_id = r_man.json()["id"]

    r_leap = requests.post(
        f"{API_BASE}/journal",
        headers=user_a["headers"],
        json={
            "title": "Leap Day Reflection",
            "entry_date": "2024-02-29",
            "chapter": "Reflections",
            "content": "Recorded a rare February 29 leap-day memory.",
            "tags": ["leapday"],
        },
        timeout=30,
    )
    assert r_leap.status_code == 201

    # 3. Upload PDF handwritten page + preserve original OCR separately from edited content
    pdf_bytes = make_pdf_bytes("Kyoto Autumn Notes 2024-11-27\nVisited Kiyomizu-dera temple under red maple leaves.")
    r_pdf = requests.post(
        f"{API_BASE}/journal/upload",
        headers=user_a["headers"],
        files={"file": ("kyoto_page.pdf", pdf_bytes, "application/pdf")},
        data={"entry_date": "2024-11-27", "chapter": "Travel"},
        timeout=60,
    )
    assert r_pdf.status_code == 201, f"PDF upload failed: {r_pdf.text}"
    pdf_entry = r_pdf.json()
    pdf_id = pdf_entry["id"]
    orig_ocr = pdf_entry["original_ocr_text"]
    assert orig_ocr and "Kiyomizu-dera" in orig_ocr
    assert pdf_entry["source_file_url"]

    # Duplicate upload returns existing record (no duplicate created)
    r_dup = requests.post(
        f"{API_BASE}/journal/upload",
        headers=user_a["headers"],
        files={"file": ("kyoto_page.pdf", pdf_bytes, "application/pdf")},
        data={"entry_date": "2024-11-27", "chapter": "Travel"},
        timeout=60,
    )
    assert r_dup.status_code == 201 and r_dup.json()["id"] == pdf_id

    # Edit content -> original_ocr_text MUST remain untouched
    r_edit = requests.patch(
        f"{API_BASE}/journal/{pdf_id}",
        headers=user_a["headers"],
        json={"content": "Edited version: Visited Kiyomizu-dera temple in Kyoto."},
        timeout=30,
    )
    assert r_edit.status_code == 200
    assert r_edit.json()["content"] == "Edited version: Visited Kiyomizu-dera temple in Kyoto."
    assert r_edit.json()["original_ocr_text"] == orig_ocr

    # 4. Upload PNG handwritten page via OCR
    png_bytes = make_png_journal_bytes()
    r_png = requests.post(
        f"{API_BASE}/journal/upload",
        headers=user_a["headers"],
        files={"file": ("lalbagh_note.png", png_bytes, "image/png")},
        data={"entry_date": "2025-11-27", "chapter": "Reflections"},
        timeout=90,
    )
    assert r_png.status_code == 201, f"PNG upload failed: {r_png.text}"
    assert r_png.json()["original_ocr_text"]

    # 5. User B isolation
    assert requests.get(f"{API_BASE}/journal/{man_id}", headers=user_b["headers"], timeout=30).status_code == 403
    assert requests.patch(f"{API_BASE}/journal/{man_id}", headers=user_b["headers"], json={"title": "Hack"}, timeout=30).status_code == 403
    assert requests.delete(f"{API_BASE}/journal/{man_id}", headers=user_b["headers"], timeout=30).status_code == 403
    assert len(requests.get(f"{API_BASE}/journal", headers=user_b["headers"], timeout=30).json()) == 0

    # 6. On This Day across multiple years (11-27 -> 2023, 2024, 2025) & Leap Day (02-29 -> 2024)
    r_otd = requests.get(
        f"{API_BASE}/journal/on-this-day?month=11&day=27&current_year=2026",
        headers=user_a["headers"],
        timeout=30,
    )
    assert r_otd.status_code == 200
    otd_data = r_otd.json()
    assert {2023, 2024, 2025}.issubset(set(otd_data["years"])), f"Expected 2023/2024/2025 in On This Day: {otd_data}"

    r_otd_leap = requests.get(
        f"{API_BASE}/journal/on-this-day?month=2&day=29&current_year=2026",
        headers=user_a["headers"],
        timeout=30,
    )
    assert r_otd_leap.status_code == 200
    assert 2024 in r_otd_leap.json()["years"]

    # 7. Timeline, Global Search & Orbit AI integration
    r_tl = requests.get(f"{API_BASE}/timeline", headers=user_a["headers"], timeout=30)
    assert r_tl.status_code == 200
    assert any(i["type"] == "journal" and i["id"] == pdf_id for i in r_tl.json().get("items", []))

    r_srch = requests.get(f"{API_BASE}/search?query=Kiyomizu", headers=user_a["headers"], timeout=30)
    assert r_srch.status_code == 200
    assert any(res["type"] == "journal" and res["id"] == pdf_id for res in r_srch.json().get("results", []))

    r_chat = requests.post(
        f"{API_BASE}/chat/query",
        headers=user_a["headers"],
        json={"query": "What temple did I visit in Kyoto?"},
        timeout=30,
    )
    assert r_chat.status_code == 200
    assert any(s["document_id"] == pdf_id and "/journal?entry=" in (s.get("navigation_target") or "") for s in r_chat.json().get("sources", []))

    print("[PASS] 2. Journal CRUD, PDF/PNG OCR, original preservation, On This Day, Timeline, Search, Orbit AI & isolation verified")
    return user_a


def test_playwright_memory_book_ui(user_a):
    """Playwright UI test: /journal load, On This Day, manual entry, full-screen Book page turn & reload persistence."""
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        context = browser.new_context()
        page = context.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        page.goto(f"{WEB_BASE}/login", wait_until="networkidle")
        page.fill('input[type="email"]', user_a["email"])
        page.fill('input[type="password"]', user_a["password"])
        page.click('button[type="submit"]')
        page.wait_for_url(f"{WEB_BASE}/dashboard**", timeout=15000)

        page.goto(f"{WEB_BASE}/journal", wait_until="networkidle")
        page.wait_for_selector('text="First Solo Concert"', timeout=15000)

        # Create manual entry in UI & verify reload persistence
        page.click('button:has-text("New Entry")')
        page.fill('input[placeholder="Entry Title"]', "UI Memory Book Entry")
        page.fill('textarea[placeholder*="Write your journal memory"]', "Testing full-screen interactive book persistence.")
        page.click('button:has-text("Save Journal Entry")')
        page.wait_for_selector('text="UI Memory Book Entry"', timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector('text="UI Memory Book Entry"', timeout=15000)

        # Open Full-Screen Memory Book, navigate pages, and close
        page.click('button:has-text("Open Memory Book")')
        page.wait_for_selector('[aria-label="Interactive Memory Book Reader"]', timeout=10000)
        page.wait_for_selector('text=/Page 1 of/', timeout=10000)
        page.click('button:has-text("Next Page")')
        page.wait_for_selector('text=/Spread 2/', timeout=10000)
        page.click('button:has-text("Close Book")')
        page.wait_for_selector('[aria-label="Interactive Memory Book Reader"]', state="detached", timeout=10000)

        browser.close()

    assert not page_errors, f"Page errors detected: {page_errors}"
    assert not console_errors, f"Console errors detected: {console_errors}"
    print("[PASS] 3. Playwright /journal reload persistence & Full-Screen Memory Book navigation verified with 0 errors")


if __name__ == "__main__":
    test_mocked_gemini_journal_processing()
    user_a = test_journal_api_crud_ocr_on_this_day_and_integration()
    test_playwright_memory_book_ui(user_a)
    print("\nALL PHASE 4B MEMORY BOOK TESTS PASSED!")
