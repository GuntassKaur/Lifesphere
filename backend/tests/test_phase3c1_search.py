import io
import os
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import fitz
import httpx
from PIL import Image
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from utils.database import SessionLocal
from models.utility_record import UtilityRecord
from services.search_service import SearchService
from services.embedding_service import EmbeddingService

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_pdf(token: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), f"Phase 3C-1 Search Warranty Document {token}\nProvider: Bescom Grid\n")
    buf = doc.tobytes()
    doc.close()
    return buf


def make_jpeg() -> bytes:
    img = Image.new("RGB", (64, 64), color=(21, 39, 32))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def register_and_login(client: httpx.Client, name: str):
    email = f"p3c1_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3C1Password!2026"
    reg = client.post("/auth/register", json={"full_name": name, "email": email, "password": password})
    assert reg.status_code == 201, f"Register failed: {reg.status_code} {reg.text}"
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    assert me.status_code == 200
    return email, password, uuid.UUID(me.json()["id"]), {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_search():
    token = f"srch{uuid.uuid4().hex[:6]}"
    with httpx.Client(base_url=BASE_API, timeout=60.0) as client:
        # 1. Unauthenticated access -> 401
        assert client.get("/search", params={"query": "passport"}).status_code == 401
        print("[PASS] 1. Unauthenticated GET /search returned 401", flush=True)

        email_a, pwd_a, user_a_id, h_a = register_and_login(client, "Search User A")
        _, _, user_b_id, h_b = register_and_login(client, "Search User B")

        # 2. Empty query -> 200 with 0 results
        r_empty = client.get("/search", params={"query": ""}, headers=h_a)
        assert r_empty.status_code == 200
        assert r_empty.json()["total_results"] == 0
        assert r_empty.json()["results"] == []
        r_ws = client.get("/search", params={"query": "   "}, headers=h_a)
        assert r_ws.status_code == 200 and r_ws.json()["total_results"] == 0
        print("[PASS] 2. Empty and whitespace queries handled gracefully (0 results)", flush=True)

        # Create Documents, Photos, Timeline Memories, Reminders, Subscriptions, and UtilityRecords for User A
        r_doc = client.post(
            "/documents/upload",
            files={"file": (f"Warranty_{token}.pdf", make_pdf(token), "application/pdf")},
            headers=h_a,
        )
        assert r_doc.status_code in (200, 201), r_doc.text

        r_photo = client.post(
            "/photos/upload",
            files={"file": (f"photo_{token}.jpg", make_jpeg(), "image/jpeg")},
            data={"location": f"Coorg {token}", "caption": f"Coffee estate {token}"},
            headers=h_a,
        )
        assert r_photo.status_code in (200, 201), r_photo.text

        r_mem = client.post(
            "/timeline",
            json={
                "user_id": str(user_a_id),
                "title": f"Coorg Retreat {token}",
                "description": f"Memorable weekend {token}",
                "event_date": "2026-10-15T10:00:00Z",
                "city": "Madikeri",
                "country": "India",
            },
            headers=h_a,
        )
        assert r_mem.status_code in (200, 201), r_mem.text

        r_rem = client.post(
            "/reminders",
            json={
                "user_id": str(user_a_id),
                "title": f"Renew Warranty {token}",
                "reminder_type": "warranty_expiration",
                "due_date": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
                "notes": f"Check appliance {token}",
            },
            headers=h_a,
        )
        assert r_rem.status_code in (200, 201), r_rem.text

        r_sub = client.post(
            "/subscriptions",
            json={
                "name": f"CloudVault {token}",
                "category": "Cloud",
                "monthly_amount": 499.0,
                "billing_cycle": "monthly",
                "status": "active",
            },
            headers=h_a,
        )
        assert r_sub.status_code in (200, 201), r_sub.text

        db = SessionLocal()
        try:
            util = UtilityRecord(
                user_id=user_a_id,
                utility_type="electricity",
                provider=f"BESCOM {token}",
                notes=f"Monthly meter reading {token}",
                amount=Decimal("2450.00"),
                units=Decimal("310.00"),
                bill_date=date(2026, 11, 1),
            )
            db.add(util)
            db.commit()
        finally:
            db.close()

        # 3. Documents, photos, and timeline results
        # 4. Reminder, subscription, and utility record results
        r_all = client.get("/search", params={"query": token, "limit": 20}, headers=h_a)
        assert r_all.status_code == 200, r_all.text
        items = r_all.json()["results"]
        found_types = {item["type"] for item in items}
        assert {"document", "photo", "memory_event"}.issubset(found_types), f"Missing core types: {found_types}"
        print("[PASS] 3. Documents, photos, and timeline memory results returned", flush=True)

        assert {"reminder", "subscription", "utility_record"}.issubset(found_types), f"Missing expanded types: {found_types}"
        for item in items:
            assert item.get("id")
            assert item.get("navigation_target"), f"Missing navigation_target on {item}"
        print("[PASS] 4. Reminder, subscription, and utility record results returned with navigation targets", flush=True)

        # 5. User isolation
        r_cross_user = client.get("/search", params={"query": token}, headers=h_b)
        assert r_cross_user.status_code == 200
        assert r_cross_user.json()["total_results"] == 0, "User B leaked User A search results!"
        r_forbid = client.get("/search", params={"query": token, "user_id": str(user_a_id)}, headers=h_b)
        assert r_forbid.status_code == 403
        print("[PASS] 5. Strict user isolation verified (User B sees 0 results and gets 403 on User A ID)", flush=True)

        # 6. Vector-search fallback when vector search fails (no NameError / 500)
        db = SessionLocal()
        orig_embed = EmbeddingService.generate_embeddings
        try:
            def _boom(_texts):
                raise RuntimeError("Simulated embedding service failure")

            EmbeddingService.generate_embeddings = staticmethod(_boom)
            fallback_res = SearchService.hybrid_search(user_id=user_a_id, query=token, db=db, limit=20)
            assert fallback_res.total_results >= 6
        finally:
            EmbeddingService.generate_embeddings = orig_embed
            db.close()
        print("[PASS] 6. Vector-search failure fell back cleanly to relational results without 500", flush=True)

        # 7. Ranking and irrelevant-result filtering
        # Exact/prefix title match should rank higher than unrelated query returning 0
        r_irrelevant = client.get("/search", params={"query": f"zzznonexistent_{uuid.uuid4().hex}"}, headers=h_a)
        assert r_irrelevant.status_code == 200
        assert r_irrelevant.json()["total_results"] == 0
        r_rank = client.get("/search", params={"query": f"CloudVault {token}"}, headers=h_a)
        assert r_rank.status_code == 200
        rank_items = r_rank.json()["results"]
        assert len(rank_items) >= 1 and rank_items[0]["type"] == "subscription" and rank_items[0]["score"] >= 0.90
        print("[PASS] 7. Relevance ranking and irrelevant-result filtering verified", flush=True)

        # 8. Signed URL behavior for private storage objects
        doc_item = next(i for i in items if i["type"] == "document")
        photo_item = next(i for i in items if i["type"] == "photo")
        assert doc_item.get("file_url") and "token=" in doc_item["file_url"]
        assert photo_item.get("file_url") and "token=" in photo_item["file_url"]
        assert httpx.get(doc_item["file_url"], timeout=20.0).status_code == 200
        assert httpx.get(photo_item["file_url"], timeout=20.0).status_code == 200
        print("[PASS] 8. Fresh signed URLs generated and accessible for authorized document & photo results", flush=True)

    return email_a, pwd_a, token


def test_frontend_search_ui(email: str, password: str, token: str):
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        page.goto(f"{BASE_UI}/login", wait_until="networkidle")
        page.fill('input[type="email"]', email)
        page.fill('input[type="password"]', password)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard", timeout=30000)
        page.locator('button[aria-label="Search home and life records"]').wait_for(state="visible", timeout=15000)

        # 9a. Ctrl+K opens Global SearchOverlay (not Spotlight)
        page.keyboard.press("Control+k")
        search_dialog = page.locator('[role="dialog"][aria-label="Global Vault Search"]')
        search_dialog.wait_for(state="visible", timeout=5000)

        # Escape closes SearchOverlay
        page.keyboard.press("Escape")
        search_dialog.wait_for(state="hidden", timeout=5000)

        # Ctrl+Shift+K opens Spotlight (Orbit AI)
        page.keyboard.press("Control+Shift+k")
        spotlight_input = page.locator('input[placeholder*="Ask Orbit"]')
        spotlight_input.wait_for(state="visible", timeout=5000)
        page.keyboard.press("Escape")
        spotlight_input.wait_for(state="hidden", timeout=5000)

        # 9b. Reopen SearchOverlay with Ctrl+K, search for subscription, navigate via keyboard Enter
        page.keyboard.press("Control+k")
        search_dialog.wait_for(state="visible", timeout=5000)
        search_input = search_dialog.locator('input[aria-label="Search vault"]')
        search_input.fill(f"CloudVault {token}")
        sub_option = search_dialog.locator('[role="option"]').filter(has_text=f"CloudVault {token}")
        sub_option.first.wait_for(state="visible", timeout=10000)
        search_input.press("Enter")
        page.wait_for_url("**/subscriptions**", timeout=15000)
        print("[PASS] 9. Frontend keyboard shortcuts (Ctrl+K vs Ctrl+Shift+K) and SearchOverlay navigation verified", flush=True)

        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        print("[PASS] 10. Zero browser console errors and zero page errors", flush=True)

        browser.close()


if __name__ == "__main__":
    email_a, pwd_a, tok = test_backend_search()
    test_frontend_search_ui(email_a, pwd_a, tok)
    print("\nALL PHASE 3C-1 SEARCH CHECKS PASSED!", flush=True)
