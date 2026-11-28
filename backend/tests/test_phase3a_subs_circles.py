import uuid
import httpx
from playwright.sync_api import sync_playwright

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def register_and_login(client: httpx.Client, name: str):
    email = f"p3a_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3APassword!2026"
    r = client.post("/auth/register", json={"full_name": name, "email": email, "password": password})
    assert r.status_code == 201, r.text
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return email, password, {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_subscriptions_and_circles():
    with httpx.Client(base_url=BASE_API, timeout=30.0) as client:
        # 1. Unauthenticated checks
        assert client.get("/subscriptions").status_code == 401
        assert client.get("/circles").status_code == 401
        print("[PASS] 1. Unauthenticated /subscriptions & /circles returned 401", flush=True)

        email_a, pwd_a, h_a = register_and_login(client, "User A")
        email_b, pwd_b, h_b = register_and_login(client, "User B")
        email_c, pwd_c, h_c = register_and_login(client, "User C")

        # 2. Subscriptions CRUD + yearly validation + cross-user isolation
        s1 = client.post(
            "/subscriptions",
            headers=h_a,
            json={"name": "Netflix", "category": "Entertainment", "monthly_amount": 649, "billing_cycle": "monthly", "last_used_days_ago": 5},
        )
        assert s1.status_code == 201, s1.text
        s1_id = s1.json()["id"]

        s2 = client.post(
            "/subscriptions",
            headers=h_a,
            json={"name": "Adobe CC", "category": "Design", "monthly_amount": 12000, "billing_cycle": "yearly", "last_used_days_ago": 45},
        )
        assert s2.status_code == 201, s2.text
        s2_id = s2.json()["id"]

        assert client.patch(f"/subscriptions/{s1_id}", headers=h_b, json={"status": "cancelled"}).status_code == 403
        assert client.delete(f"/subscriptions/{s1_id}", headers=h_b).status_code == 403
        assert client.patch(f"/subscriptions/{s2_id}", headers=h_a, json={"status": "cancelled"}).json()["status"] == "cancelled"
        assert client.delete(f"/subscriptions/{s1_id}", headers=h_a).status_code == 200
        print("[PASS] 2. Subscriptions CRUD, yearly cycle & cross-user isolation", flush=True)

        # 3. Circles creation, owner permissions, pending invite, acceptance & isolation
        c_res = client.post(
            "/circles",
            headers=h_a,
            json={"name": "Family Vault", "description": "Household shared space", "category": "Family"},
        )
        assert c_res.status_code == 201, c_res.text
        circle_id = c_res.json()["id"]

        # Non-owner cannot invite
        assert client.post(f"/circles/{circle_id}/invite", headers=h_b, json={"invite_email": email_c}).status_code == 403

        # Owner invites User B -> pending (NOT auto-accepted)
        inv = client.post(f"/circles/{circle_id}/invite", headers=h_a, json={"invite_email": email_b, "display_name": "User B"})
        assert inv.status_code == 201 and inv.json()["invite_status"] == "pending", inv.text
        inv_id = inv.json()["id"]

        # Duplicate pending invite -> 409
        assert client.post(f"/circles/{circle_id}/invite", headers=h_a, json={"invite_email": email_b}).status_code == 409

        # Pending invitee cannot access circle data yet; unrelated User C sees 0 pending invites
        assert len(client.get("/circles", headers=h_b).json()) == 0
        assert len(client.get("/circles/invitations/pending", headers=h_c).json()) == 0
        assert client.post(f"/circles/invitations/{inv_id}/accept", headers=h_c).status_code == 404

        # User B sees pending invite and explicitly accepts -> double accept fails -> User B accesses circle
        pending_b = client.get("/circles/invitations/pending", headers=h_b).json()
        assert len(pending_b) == 1 and pending_b[0]["id"] == inv_id
        assert client.post(f"/circles/invitations/{inv_id}/accept", headers=h_b).status_code == 200
        assert client.post(f"/circles/invitations/{inv_id}/accept", headers=h_b).status_code == 404
        assert len(client.get("/circles", headers=h_b).json()) == 1

        # Decline & re-invite User C
        inv_c = client.post(f"/circles/{circle_id}/invite", headers=h_a, json={"invite_email": email_c})
        assert inv_c.status_code == 201
        assert client.post(f"/circles/invitations/{inv_c.json()['id']}/decline", headers=h_c).status_code == 200
        assert client.post(f"/circles/{circle_id}/invite", headers=h_a, json={"invite_email": email_c}).status_code == 201

        # Non-owner cannot delete circle; owner can delete
        assert client.delete(f"/circles/{circle_id}", headers=h_b).status_code == 403
        assert client.delete(f"/circles/{circle_id}", headers=h_a).status_code == 200
        print("[PASS] 3. Circles security: pending invite, explicit accept, atomic double-accept block, decline/re-invite & owner-only delete", flush=True)

        return (email_a, pwd_a), (email_b, pwd_b)


def test_ui_subscriptions_and_circles(user_a, user_b):
    email_a, pwd_a = user_a
    email_b, pwd_b = user_b

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors = []
        page_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        # Login as User A
        page.goto(f"{BASE_UI}/login", wait_until="networkidle")
        page.fill('input[type="email"]', email_a)
        page.fill('input[type="password"]', pwd_a)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard", timeout=15000)

        # Subscriptions UI: add yearly plan -> reload -> verify ₹1,000/mo -> cancel
        page.goto(f"{BASE_UI}/subscriptions", wait_until="networkidle")
        page.click('button:has-text("Add Plan")')
        page.fill('input[placeholder*="Plan name"]', "Cloud Storage Yearly")
        page.fill('input[placeholder*="Billed amount"]', "12000")
        page.select_option("select", "yearly")
        page.click('button:has-text("Save Plan")')
        page.wait_for_selector("text=Cloud Storage Yearly", timeout=10000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=Cloud Storage Yearly", timeout=10000)
        page.wait_for_selector("text=1000/mo", timeout=10000)
        print("[PASS] 4. /subscriptions UI create, yearly normalization & reload persistence", flush=True)

        # Circles UI: create circle -> invite User B -> reload
        page.goto(f"{BASE_UI}/circles", wait_until="networkidle")
        page.click('button:has-text("Create New Circle")')
        page.fill('input[placeholder*="Manali Roadtrip"]', "UI Shared Circle")
        page.click('button:has-text("Create Circle")')
        page.wait_for_selector("text=UI Shared Circle", timeout=10000)
        page.click('button:has-text("Invite Member")')
        page.fill('input[placeholder*="Invitee email"]', email_b)
        page.click('button:has-text("Send In-App Invite")')
        page.wait_for_selector("text=(pending)", timeout=10000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=UI Shared Circle", timeout=10000)
        print("[PASS] 5. /circles UI create, in-app invite & reload persistence", flush=True)

        # Switch to User B and accept invitation in UI
        page.evaluate("() => localStorage.removeItem('token')")
        page.goto(f"{BASE_UI}/login", wait_until="networkidle")
        page.fill('input[type="email"]', email_b)
        page.fill('input[type="password"]', pwd_b)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard", timeout=15000)
        page.goto(f"{BASE_UI}/circles", wait_until="networkidle")
        page.wait_for_selector("text=PENDING IN-APP CIRCLE INVITATIONS", timeout=10000)
        page.click('button:has-text("Accept")')
        page.wait_for_selector("text=UI Shared Circle", timeout=10000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("text=UI Shared Circle", timeout=10000)
        print("[PASS] 6. Invitee User B accepted in-app invitation and accessed circle after reload", flush=True)

        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        print("[PASS] 7. Zero console errors and zero page errors", flush=True)
        browser.close()


if __name__ == "__main__":
    ua, ub = test_backend_subscriptions_and_circles()
    test_ui_subscriptions_and_circles(ua, ub)
    print("\nALL PHASE 3A SUBSCRIPTIONS & CIRCLES CHECKS PASSED!", flush=True)
