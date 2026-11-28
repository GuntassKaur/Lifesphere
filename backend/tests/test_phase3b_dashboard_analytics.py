import io
import uuid
import fitz
import httpx
from PIL import Image
from playwright.sync_api import sync_playwright

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_pdf() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Phase 3B Dashboard Analytics Document\nAmount: INR 1500\n")
    buf = doc.tobytes()
    doc.close()
    return buf


def make_jpeg() -> bytes:
    img = Image.new("RGB", (64, 64), color=(21, 39, 32))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def register_and_login(client: httpx.Client, name: str):
    email = f"p3b_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3BPassword!2026"
    assert client.post("/auth/register", json={"full_name": name, "email": email, "password": password}).status_code == 201
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return email, password, {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_dashboard_and_analytics():
    with httpx.Client(base_url=BASE_API, timeout=60.0) as client:
        # 1. Unauth -> 401
        assert client.get("/dashboard").status_code == 401
        assert client.get("/analytics/dashboard").status_code == 401
        print("[PASS] 1. Unauthenticated /dashboard & /analytics/dashboard returned 401", flush=True)

        email_a, pwd_a, h_a = register_and_login(client, "User A")
        _, _, h_b = register_and_login(client, "User B")

        # 2. Empty DB behavior
        dash_empty = client.get("/dashboard", headers=h_a).json()
        ana_empty = client.get("/analytics/dashboard", headers=h_a).json()
        assert dash_empty["counts"]["total_documents"] == 0
        assert ana_empty["documents_count"] == 0 and float(ana_empty["total_tracked_spend_inr"]) == 0.0
        print("[PASS] 2. Empty database returned 0 counts and 0.00 spend", flush=True)

        # 3. Create 1 doc, 1 photo, 1 memory, 1 reminder, 1 yearly + 1 monthly subscription
        assert client.post("/documents/upload", headers=h_a, files={"file": ("p3b_doc.pdf", make_pdf(), "application/pdf")}).status_code == 201
        assert client.post("/photos/upload", headers=h_a, files={"file": ("p3b_photo.jpg", make_jpeg(), "image/jpeg")}).status_code == 201
        assert client.post("/timeline", headers=h_a, json={"title": "Phase 3B Milestone", "city": "Bengaluru"}).status_code == 201
        assert client.post("/reminders", headers=h_a, json={"title": "Phase 3B Reminder", "reminder_type": "bill_due", "due_date": "2026-12-25T10:00:00Z"}).status_code == 201

        s_yr = client.post("/subscriptions", headers=h_a, json={"name": "Annual Cloud", "category": "Tech", "monthly_amount": 12000, "billing_cycle": "yearly"}).json()
        s_mo = client.post("/subscriptions", headers=h_a, json={"name": "Music Plan", "category": "Media", "monthly_amount": 500, "billing_cycle": "monthly"}).json()

        # 4. Verify exact counts & normalized subscription total (12000/12 + 500 = 1500.00)
        dash_a = client.get("/dashboard", headers=h_a).json()
        ana_a = client.get("/analytics/dashboard", headers=h_a).json()
        assert dash_a["counts"]["total_documents"] == 1
        assert dash_a["counts"]["total_photos"] == 1
        assert dash_a["counts"]["total_memories"] == 1
        assert dash_a["counts"]["total_pending_reminders"] == 1
        assert dash_a["counts"]["active_subscriptions"] == 2
        assert float(dash_a["counts"]["normalized_monthly_subscriptions_inr"]) == 1500.00
        assert float(ana_a["normalized_monthly_subscription_inr"]) == 1500.00
        print("[PASS] 3. Exact PostgreSQL counts & yearly normalization (12000/12 + 500 = 1500.00) verified", flush=True)

        # 5. User B isolation
        dash_b = client.get("/dashboard", headers=h_b).json()
        ana_b = client.get("/analytics/dashboard", headers=h_b).json()
        assert dash_b["counts"]["total_documents"] == 0 and ana_b["active_subscriptions_count"] == 0
        print("[PASS] 4. Strict user isolation verified (User B sees 0 records/metrics)", flush=True)

        # 6. Cancel monthly plan -> normalized drops to 1000.00
        assert client.patch(f"/subscriptions/{s_mo['id']}", headers=h_a, json={"status": "cancelled"}).status_code == 200
        ana_after = client.get("/analytics/dashboard", headers=h_a).json()
        assert ana_after["active_subscriptions_count"] == 1
        assert float(ana_after["normalized_monthly_subscription_inr"]) == 1000.00
        print("[PASS] 5. Subscription cancellation updated analytics to 1 active plan & 1000.00/mo", flush=True)

        return email_a, pwd_a


def test_ui_dashboard_and_analytics(email: str, password: str):
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors = []
        page_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        page.goto(f"{BASE_UI}/login", wait_until="networkidle")
        page.fill('input[type="email"]', email)
        page.fill('input[type="password"]', password)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard", timeout=15000)

        page.wait_for_selector("text=1 Documents • 1 Photos", timeout=15000)
        page.wait_for_selector("text=Phase 3B Reminder", timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=1 Documents • 1 Photos", timeout=15000)
        print("[PASS] 6. /dashboard rendered real DB counts & survived reload", flush=True)

        page.goto(f"{BASE_UI}/analytics", wait_until="networkidle")
        page.wait_for_selector("text=1 Active Plans • ₹1,000/mo", timeout=15000)
        page.wait_for_selector("text=1 documents and 1 pending obligations", timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=1 Active Plans • ₹1,000/mo", timeout=15000)
        print("[PASS] 7. /analytics rendered real DB metrics & survived reload", flush=True)

        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        print("[PASS] 8. Zero console errors and zero page errors", flush=True)
        browser.close()


if __name__ == "__main__":
    ea, pa = test_backend_dashboard_and_analytics()
    test_ui_dashboard_and_analytics(ea, pa)
    print("\nALL PHASE 3B DASHBOARD & ANALYTICS CHECKS PASSED!", flush=True)
