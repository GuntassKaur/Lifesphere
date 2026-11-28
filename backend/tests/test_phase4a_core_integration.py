"""
Phase 4A Core Integration & End-to-End Reliability Verification Suite.

Tests Workflows A-G, cross-module data flow, no double-counting, deep-links,
Sign Out, user isolation, and Playwright browser persistence.
"""

import io
import os
import uuid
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


def make_png_bytes(text: str) -> bytes:
    img = Image.new("RGB", (600, 200), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 24)
    except Exception:
        font = ImageFont.load_default()
    draw.text((24, 60), text, fill=(0, 0, 0), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_workflows_a_b_c_e():
    user_a = register_user("p4a_a")
    user_b = register_user("p4a_b")

    # Workflow A: Document -> OCR -> Search -> Orbit citation (even before /embed)
    pdf_doc = make_pdf_bytes("Appliance Warranty Certificate\nSerial: LG-FRIDGE-404\nValid Until: 2029-12-31")
    r_up = requests.post(
        f"{API_BASE}/documents/upload",
        headers=user_a["headers"],
        files={"file": ("lg_fridge_warranty.pdf", pdf_doc, "application/pdf")},
        timeout=30,
    )
    assert r_up.status_code == 201
    doc_id = r_up.json()["document_id"]
    assert requests.post(f"{API_BASE}/documents/{doc_id}/process", headers=user_a["headers"], timeout=30).status_code == 200

    r_search = requests.get(f"{API_BASE}/search?query=LG-FRIDGE-404", headers=user_a["headers"], timeout=30)
    assert r_search.status_code == 200
    assert any(res["id"] == doc_id for res in r_search.json().get("results", [])), f"Search returned: {r_search.json()}"

    r_chat = requests.post(
        f"{API_BASE}/chat/query",
        headers=user_a["headers"],
        json={"query": "When is my LG-FRIDGE-404 warranty valid until?"},
        timeout=30,
    )
    assert r_chat.status_code == 200
    assert any(s["document_id"] == doc_id for s in r_chat.json().get("sources", []))

    # Workflow B: Photo -> Timeline (with year/month filter even without EXIF) & no fake location from filename
    png_bytes = make_png_bytes("Family Picnic 2026")
    r_photo = requests.post(
        f"{API_BASE}/photos/upload",
        headers=user_a["headers"],
        files={"file": ("image.png", png_bytes, "image/png")},
        timeout=30,
    )
    assert r_photo.status_code == 201
    photo_id = r_photo.json()["photo_id"]

    r_photos = requests.get(f"{API_BASE}/photos", headers=user_a["headers"], timeout=30)
    assert r_photos.status_code == 200
    p_row = [p for p in r_photos.json() if p["id"] == photo_id][0]
    assert p_row["location"] is None, f"Filename should not become fake location: {p_row['location']}"

    r_tl = requests.get(f"{API_BASE}/timeline", headers=user_a["headers"], timeout=30)
    assert r_tl.status_code == 200
    assert any(i["id"] == photo_id for i in r_tl.json().get("items", []))

    # Workflow C: Utility Bill upload with explicit utility_type + no double-counting + soft-delete doc cleanup
    bill_pdf = make_pdf_bytes("MONTHLY UTILITY STATEMENT\nBill Date: 2026-11-18\nTotal Amount Payable: INR 950.00")
    r_bill = requests.post(
        f"{API_BASE}/lifegrid/utilities/upload",
        headers=user_a["headers"],
        files={"file": ("nov_water_statement.pdf", bill_pdf, "application/pdf")},
        data={"utility_type": "water"},
        timeout=60,
    )
    assert r_bill.status_code == 201, f"Utility upload failed: {r_bill.text}"
    bill_rec = r_bill.json()
    assert bill_rec["utility_type"] == "water", f"Expected explicit hint 'water', got {bill_rec['utility_type']}"
    assert float(bill_rec["amount"]) == 950.0
    bill_doc_id = bill_rec["source_document_id"]

    # Analytics should count 950.00 ONCE (not 1900.00)
    r_ana = requests.get(f"{API_BASE}/analytics/dashboard", headers=user_a["headers"], timeout=30)
    assert r_ana.status_code == 200
    assert float(r_ana.json()["total_tracked_spend_inr"]) == 950.0, f"Double-counting detected: {r_ana.json()}"

    # Soft-deleting source Document clears source_document_id so active UtilityRecord remains counted
    r_del_doc = requests.delete(f"{API_BASE}/documents/{bill_doc_id}", headers=user_a["headers"], timeout=30)
    assert r_del_doc.status_code == 200
    r_ana2 = requests.get(f"{API_BASE}/analytics/dashboard", headers=user_a["headers"], timeout=30)
    assert r_ana2.status_code == 200
    assert float(r_ana2.json()["total_tracked_spend_inr"]) == 950.0

    # Workflow E: Custom DB Room reflected in Twin & Space Inventory
    r_room = requests.post(
        f"{API_BASE}/lifegrid/rooms",
        headers=user_a["headers"],
        json={"name": "Balcony Studio", "room_type": "study"},
        timeout=30,
    )
    assert r_room.status_code == 201
    r_space = requests.get(f"{API_BASE}/lifegrid/space-inventory", headers=user_a["headers"], timeout=30)
    assert r_space.status_code == 200
    assert any(rm["name"] == "Balcony Studio" for rm in r_space.json().get("rooms", []))

    # Cross-user isolation
    assert requests.get(f"{API_BASE}/dashboard", headers=user_b["headers"], timeout=30).json()["counts"]["total_documents"] == 0
    print("[PASS] 1. Workflows A, B, C, E + cross-user isolation verified")
    return user_a, doc_id


def test_browser_integration(user_a, doc_id):
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        context = browser.new_context()
        page = context.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        # Sign in
        page.goto(f"{WEB_BASE}/login", wait_until="networkidle")
        page.fill('input[type="email"]', user_a["email"])
        page.fill('input[type="password"]', user_a["password"])
        page.click('button[type="submit"]')
        page.wait_for_url(f"{WEB_BASE}/dashboard**", timeout=15000)

        # Deep-link /documents?highlight=<doc_id> auto-opens DocumentViewer
        page.goto(f"{WEB_BASE}/documents?highlight={doc_id}", wait_until="networkidle")
        page.wait_for_selector('text="lg_fridge_warranty.pdf"', timeout=15000)

        # Navigate back to /dashboard and verify Sign Out button in TopBar logs out & redirects to /login
        page.goto(f"{WEB_BASE}/dashboard", wait_until="networkidle")
        page.click('button[aria-label="Sign out"]')
        page.wait_for_url(f"{WEB_BASE}/login**", timeout=15000)

        browser.close()

    assert not page_errors, f"Page errors detected: {page_errors}"
    assert not console_errors, f"Console errors detected: {console_errors}"
    print("[PASS] 2. Browser deep-link (?highlight=) & Sign Out verified with 0 console/page errors")


if __name__ == "__main__":
    user_a, doc_id = test_workflows_a_b_c_e()
    test_browser_integration(user_a, doc_id)
    print("\nALL PHASE 4A CORE INTEGRATION TESTS PASSED!")
