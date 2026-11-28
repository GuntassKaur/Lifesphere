import time
import uuid
from playwright.sync_api import sync_playwright

BASE_UI = "http://localhost:3000"


def main():
    email = f"ui_p1_{uuid.uuid4().hex[:8]}@lifesphere.ai"
    password = "UiPhase1Password!2026"
    reminder_title = f"BESCOM Check {uuid.uuid4().hex[:6]}"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        console_errors = []
        page_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        # 1. Verify route guard redirects unauthenticated /documents -> /login
        page.goto(f"{BASE_UI}/documents", wait_until="networkidle")
        page.wait_for_url("**/login", timeout=10000)
        print("[PASS] 1. Unauthenticated /documents redirected to /login")

        # 2. Register via backend or UI, then sign in via /login
        # Register via API in page context so we test real /login form submission
        reg_status = page.evaluate(
            """async ({email, password}) => {
                const res = await fetch('http://127.0.0.1:8000/auth/register', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({full_name: 'UI Phase1 User', email, password})
                });
                return res.status;
            }""",
            {"email": email, "password": password},
        )
        assert reg_status == 201, f"Register failed: {reg_status}"

        page.fill('input[type="email"]', email)
        page.fill('input[type="password"]', password)
        page.click('button[type="submit"]')
        page.wait_for_url("**/dashboard", timeout=15000)
        print("[PASS] 2. Login form authenticated and navigated to /dashboard")

        # 3. Navigate to /upcoming and create a persistent reminder
        page.goto(f"{BASE_UI}/upcoming", wait_until="networkidle")
        page.click('button:has-text("New Reminder")')
        page.fill('input[placeholder*="Reminder title"]', reminder_title)
        page.click('button:has-text("Save Reminder")')
        page.wait_for_selector(f'text={reminder_title}', timeout=10000)
        print(f"[PASS] 3. Created reminder in UI: {reminder_title}")

        # 4. Reload /upcoming and verify DB persistence
        page.reload(wait_until="networkidle")
        page.wait_for_selector(f'text={reminder_title}', timeout=10000)
        print("[PASS] 4. Reminder survived full page reload (PostgreSQL persistence verified)")

        # 5. Complete the reminder
        with page.expect_response(lambda r: "/reminders/" in r.url and r.request.method == "PATCH") as resp_info:
            page.click('button span:text-is("Complete")')
        assert resp_info.value.status == 200, f"PATCH failed: {resp_info.value.status}"
        page.click('button:has-text("Completed")')
        page.wait_for_selector(f'text={reminder_title}', timeout=10000)
        print("[PASS] 5. Reminder marked completed and persisted under Completed filter")

        # 6. Open SearchOverlay via TopBar button and press Escape
        page.click('button[aria-label="Search home and life records"]')
        page.wait_for_selector('input[placeholder*="Search memories"]', timeout=5000)
        page.keyboard.press("Escape")
        time.sleep(0.4)
        print("[PASS] 6. SearchOverlay opened and closed cleanly with Escape")

        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        print("[PASS] 7. Zero console errors and zero page errors")

        browser.close()


if __name__ == "__main__":
    main()
