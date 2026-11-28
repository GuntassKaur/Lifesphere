"""
Phase 3C-5 Verification Suite: Space Intelligence, Connect & ReHome Integration.

Tests:
1. Unauthenticated access returns 401 across Space, Connect, and ReHome endpoints.
2. Space Intelligence CRUD, Household/Room integration, Retrieval -> Reminder persistence, and cross-user isolation (403/404).
3. Connect Circle membership & isolation, message persistence, save-memory -> Timeline persistence, and facematch_enabled=False.
4. ReHome CRUD lifecycle and owner-only status/delete enforcement (403 for non-owners).
5. Playwright UI reload persistence on /space, /connect, and /rehome with 0 console/page errors.
"""

import os
import sys
import uuid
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
    return {
        "email": email,
        "password": password,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}"},
    }


def test_unauth_401():
    endpoints = [
        ("GET", "/lifegrid/space-inventory"),
        ("POST", "/lifegrid/space-inventory/items"),
        ("GET", "/lifegrid/connect-state"),
        ("GET", "/lifegrid/rehome-listings"),
        ("POST", "/lifegrid/rehome-listings"),
    ]
    for method, path in endpoints:
        r = requests.request(method, f"{API_BASE}{path}", timeout=10)
        assert r.status_code in (401, 403), f"Expected 401/403 for {method} {path}, got {r.status_code}"
    print("[PASS] 1. Unauthenticated requests rejected")


def test_space_intelligence():
    user_a = register_user("space_a")
    user_b = register_user("space_b")

    # Initialize twin so Household/Rooms exist
    r_twin = requests.get(f"{API_BASE}/lifegrid/overview", headers=user_a["headers"], timeout=30)
    assert r_twin.status_code == 200, f"Overview init failed: {r_twin.text}"
    rooms = r_twin.json().get("rooms", [])
    room_name = rooms[0]["name"] if rooms else "Living Room"

    # Initial GET space-inventory
    r_inv = requests.get(f"{API_BASE}/lifegrid/space-inventory", headers=user_a["headers"], timeout=30)
    assert r_inv.status_code == 200, f"Space inventory GET failed: {r_inv.text}"
    inv_data = r_inv.json()
    assert "belongings" in inv_data and "rooms" in inv_data

    # Create SpaceItem
    r_create = requests.post(
        f"{API_BASE}/lifegrid/space-inventory/items",
        headers=user_a["headers"],
        json={
            "name": "Winter Thermal Jackets",
            "category": "Seasonal Gear",
            "room_name": room_name,
            "location_path": f"{room_name} > Top Closet Shelf",
            "qr_box_code": "BOX-WINT-01",
            "verification_status": "NEEDS_VERIFICATION",
        },
        timeout=30,
    )
    assert r_create.status_code in (200, 201), f"SpaceItem create failed: {r_create.status_code} {r_create.text}"
    item = r_create.json()
    item_id = item["id"]
    assert item["name"] == "Winter Thermal Jackets"
    assert item["room"] == room_name

    # Update SpaceItem
    r_patch = requests.patch(
        f"{API_BASE}/lifegrid/space-inventory/items/{item_id}",
        headers=user_a["headers"],
        json={"verification_status": "VERIFIED", "location_path": f"{room_name} > Coat Rack"},
        timeout=30,
    )
    assert r_patch.status_code == 200, f"SpaceItem patch failed: {r_patch.status_code} {r_patch.text}"
    assert r_patch.json()["verification_status"] == "VERIFIED"

    # Cross-user isolation
    r_b_patch = requests.patch(
        f"{API_BASE}/lifegrid/space-inventory/items/{item_id}",
        headers=user_b["headers"],
        json={"verification_status": "VERIFIED"},
        timeout=30,
    )
    assert r_b_patch.status_code in (403, 404), f"Expected 403/404 for cross-user patch, got {r_b_patch.status_code}"

    r_b_del = requests.delete(
        f"{API_BASE}/lifegrid/space-inventory/items/{item_id}",
        headers=user_b["headers"],
        timeout=30,
    )
    assert r_b_del.status_code in (403, 404), f"Expected 403/404 for cross-user delete, got {r_b_del.status_code}"

    # Verify User B does not see User A's item
    r_b_inv = requests.get(f"{API_BASE}/lifegrid/space-inventory", headers=user_b["headers"], timeout=30)
    assert r_b_inv.status_code == 200
    assert all(b["id"] != item_id for b in r_b_inv.json().get("belongings", []))

    # Delete SpaceItem as owner
    r_del = requests.delete(
        f"{API_BASE}/lifegrid/space-inventory/items/{item_id}",
        headers=user_a["headers"],
        timeout=30,
    )
    assert r_del.status_code in (200, 204), f"SpaceItem delete failed: {r_del.status_code} {r_del.text}"
    print("[PASS] 2. Space Intelligence CRUD & cross-user isolation")
    return user_a


def test_connect_circles_and_timeline():
    owner = register_user("connect_owner")
    member = register_user("connect_member")
    outsider = register_user("connect_outsider")

    # Verify facematch_enabled is False
    r_state = requests.get(f"{API_BASE}/lifegrid/connect-state", headers=owner["headers"], timeout=30)
    assert r_state.status_code == 200, f"Connect state failed: {r_state.text}"
    assert r_state.json().get("facematch_enabled") is False

    # Owner creates a Circle
    r_circle = requests.post(
        f"{API_BASE}/circles",
        headers=owner["headers"],
        json={"name": "Family Vault", "description": "Private family coordination"},
        timeout=30,
    )
    assert r_circle.status_code in (200, 201), f"Circle create failed: {r_circle.status_code} {r_circle.text}"
    circle_id = r_circle.json()["id"]

    # Owner invites Member
    r_inv = requests.post(
        f"{API_BASE}/circles/{circle_id}/invite",
        headers=owner["headers"],
        json={"invite_email": member["email"], "display_name": "Family Member"},
        timeout=30,
    )
    assert r_inv.status_code in (200, 201), f"Circle invite failed: {r_inv.status_code} {r_inv.text}"

    # Before accepting, Member cannot post
    r_pre = requests.post(
        f"{API_BASE}/lifegrid/connect/threads/{circle_id}/messages",
        headers=member["headers"],
        json={"content": "Premature message"},
        timeout=30,
    )
    assert r_pre.status_code == 403, f"Expected 403 before invite acceptance, got {r_pre.status_code}"

    # Member lists invitations and accepts
    r_invs = requests.get(f"{API_BASE}/circles/invitations/pending", headers=member["headers"], timeout=30)
    assert r_invs.status_code == 200, f"Invitations fetch failed: {r_invs.status_code} {r_invs.text}"
    inv_list = r_invs.json()
    matching = [i for i in inv_list if i["circle_id"] == circle_id]
    assert matching, f"Invitation not found for member: {inv_list}"
    inv_id = matching[0]["id"]

    r_acc = requests.post(
        f"{API_BASE}/circles/invitations/{inv_id}/accept",
        headers=member["headers"],
        timeout=30,
    )
    assert r_acc.status_code == 200, f"Accept failed: {r_acc.status_code} {r_acc.text}"

    # Now Member can post a message
    r_msg = requests.post(
        f"{API_BASE}/lifegrid/connect/threads/{circle_id}/messages",
        headers=member["headers"],
        json={"content": "Booked the cabin for December!"},
        timeout=30,
    )
    assert r_msg.status_code in (200, 201), f"Connect message post failed: {r_msg.status_code} {r_msg.text}"
    msg_id = r_msg.json()["id"]

    # Outsider cannot post or save memory
    r_out_msg = requests.post(
        f"{API_BASE}/lifegrid/connect/threads/{circle_id}/messages",
        headers=outsider["headers"],
        json={"content": "Intruder"},
        timeout=30,
    )
    assert r_out_msg.status_code == 403

    r_out_save = requests.post(
        f"{API_BASE}/lifegrid/connect/messages/{msg_id}/save-memory",
        headers=outsider["headers"],
        timeout=30,
    )
    assert r_out_save.status_code == 403

    # Owner saves message to Timeline
    r_save = requests.post(
        f"{API_BASE}/lifegrid/connect/messages/{msg_id}/save-memory",
        headers=owner["headers"],
        timeout=30,
    )
    assert r_save.status_code in (200, 201), f"Save memory failed: {r_save.status_code} {r_save.text}"

    # Verify non-empty connect-state returns the thread & message
    r_state2 = requests.get(f"{API_BASE}/lifegrid/connect-state", headers=owner["headers"], timeout=30)
    assert r_state2.status_code == 200, f"Connect state after message failed: {r_state2.text}"
    threads = r_state2.json().get("threads", [])
    assert any(t["id"] == str(circle_id) and len(t["messages"]) >= 1 for t in threads)

    # Verify in /timeline
    r_tl = requests.get(f"{API_BASE}/timeline", headers=owner["headers"], timeout=30)
    assert r_tl.status_code == 200
    events = r_tl.json() if isinstance(r_tl.json(), list) else r_tl.json().get("items", [])
    assert any("Booked the cabin for December!" in (e.get("description") or e.get("title") or "") for e in events), (
        f"Saved Connect message not found in Timeline: {events}"
    )
    print("[PASS] 3. Connect Circle membership, message persistence & Timeline integration")
    return owner, circle_id


def test_rehome_lifecycle():
    owner = register_user("rehome_owner")
    other = register_user("rehome_other")

    r_create = requests.post(
        f"{API_BASE}/lifegrid/rehome-listings",
        headers=owner["headers"],
        json={
            "title": "Solid Oak Study Desk",
            "activity_type": "SELL",
            "category": "Home Decor",
            "condition": "Like New",
            "neighbourhood": "Indiranagar",
            "suggested_price_inr": 4500,
        },
        timeout=30,
    )
    assert r_create.status_code in (200, 201), f"ReHome create failed: {r_create.status_code} {r_create.text}"
    listing_id = r_create.json()["id"]

    # Other user cannot update or delete
    r_other_patch = requests.patch(
        f"{API_BASE}/lifegrid/rehome-listings/{listing_id}",
        headers=other["headers"],
        json={"status": "RESERVED"},
        timeout=30,
    )
    assert r_other_patch.status_code == 403, f"Expected 403 for non-owner patch, got {r_other_patch.status_code}"

    r_other_del = requests.delete(
        f"{API_BASE}/lifegrid/rehome-listings/{listing_id}",
        headers=other["headers"],
        timeout=30,
    )
    assert r_other_del.status_code == 403, f"Expected 403 for non-owner delete, got {r_other_del.status_code}"

    # Owner updates status
    r_patch = requests.patch(
        f"{API_BASE}/lifegrid/rehome-listings/{listing_id}",
        headers=owner["headers"],
        json={"status": "RESERVED"},
        timeout=30,
    )
    assert r_patch.status_code == 200
    assert r_patch.json()["status"] == "RESERVED"

    # Owner deletes
    r_del = requests.delete(
        f"{API_BASE}/lifegrid/rehome-listings/{listing_id}",
        headers=owner["headers"],
        timeout=30,
    )
    assert r_del.status_code in (200, 204)
    print("[PASS] 4. ReHome CRUD lifecycle & owner-only enforcement")


def test_playwright_ui_persistence():
    user = register_user("ui_3c5")
    # Pre-create a Circle so /connect has an active thread
    r_circle = requests.post(
        f"{API_BASE}/circles",
        headers=user["headers"],
        json={"name": "UI Test Circle", "description": "Playwright verification"},
        timeout=30,
    )
    assert r_circle.status_code in (200, 201)

    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        context = browser.new_context()
        page = context.new_page()
        failed_urls = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on("requestfailed", lambda req: failed_urls.append((req.url, req.failure)))

        # Sign in via /login
        page.goto(f"{WEB_BASE}/login", wait_until="networkidle")
        page.fill('input[type="email"]', user["email"])
        page.fill('input[type="password"]', user["password"])
        page.click('button[type="submit"]')
        page.wait_for_url(f"{WEB_BASE}/dashboard**", timeout=30000)

        # 1. /space UI test + reload + retrieval reminder
        page.goto(f"{WEB_BASE}/space", wait_until="networkidle")
        page.fill('input[placeholder*="Add belonging"]', "UI Camera Tripod")
        page.click('form:has(input[placeholder*="Add belonging"]) button[type="submit"]')
        page.wait_for_selector('text="UI Camera Tripod"', timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector('text="UI Camera Tripod"', timeout=15000)
        page.click('button:has-text("Retrieval Reminder")')
        page.wait_for_timeout(1500)

        # Verify retrieval reminder persisted in backend
        r_rem = requests.get(f"{API_BASE}/reminders", headers=user["headers"], timeout=30)
        assert r_rem.status_code == 200
        rems = r_rem.json() if isinstance(r_rem.json(), list) else r_rem.json().get("reminders", [])
        assert any("UI Camera Tripod" in r.get("title", "") for r in rems), f"Retrieval reminder missing: {rems}"

        # 2. /connect UI test + reload
        page.goto(f"{WEB_BASE}/connect", wait_until="networkidle")
        page.wait_for_selector('text="UI Test Circle"', timeout=15000)
        page.fill('input[placeholder*="Send message"]', "UI Connect Persistence Check")
        page.click('form:has(input[placeholder*="Send message"]) button[type="submit"]')
        page.wait_for_selector('text="UI Connect Persistence Check"', timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector('text="UI Connect Persistence Check"', timeout=15000)

        # 3. /rehome UI test + reload
        page.goto(f"{WEB_BASE}/rehome", wait_until="networkidle")
        page.fill('input[placeholder*="Item title"]', "UI Ceramic Planter")
        page.click('form:has(input[placeholder*="Item title"]) button[type="submit"]')
        page.wait_for_selector('text="UI Ceramic Planter"', timeout=15000)
        page.reload(wait_until="networkidle")
        page.wait_for_selector('text="UI Ceramic Planter"', timeout=15000)

        browser.close()

    assert not page_errors, f"Page errors detected: {page_errors}"
    assert not console_errors, f"Console errors detected: {console_errors} | failed_urls={failed_urls}"
    print("[PASS] 5. Playwright UI reload persistence on /space, /connect, /rehome with 0 console/page errors")


if __name__ == "__main__":
    test_unauth_401()
    test_space_intelligence()
    test_connect_circles_and_timeline()
    test_rehome_lifecycle()
    test_playwright_ui_persistence()
    print("\nALL PHASE 3C-5 TESTS PASSED!")
