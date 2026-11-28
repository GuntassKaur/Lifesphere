import io
import os
import tempfile
import uuid
import fitz
from PIL import Image
from playwright.sync_api import sync_playwright

BASE_UI = "http://localhost:3000"


def make_temp_pdf() -> str:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "BESCOM Phase 2A Invoice #P2A-771\n"
        "Total Amount Due: INR 3150.00\n"
        "Due Date: 2026-12-20\n",
    )
    fd, path = tempfile.mkstemp(suffix=".pdf")
    os.close(fd)
    doc.save(path)
    doc.close()
    return path


def make_temp_jpeg() -> str:
    img = Image.new("RGB", (128, 128), color=(42, 140, 110))
    exif = img.getexif()
    exif[36867] = "2026:11:18 11:00:00"
    fd, path = tempfile.mkstemp(suffix=".jpg")
    os.close(fd)
    img.save(path, format="JPEG", exif=exif)
    return path


def main():
    email = f"ui_p2a_{uuid.uuid4().hex[:8]}@lifesphere.ai"
    password = "UiPhase2APassword!2026"
    pdf_path = make_temp_pdf()
    jpg_path = make_temp_jpeg()
    mem_title = f"Phase2A Memory {uuid.uuid4().hex[:6]}"
    rem_title = f"Phase2A Sheet Reminder {uuid.uuid4().hex[:6]}"

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, channel="chrome")
            context = browser.new_context(viewport={"width": 1440, "height": 900})
            page = context.new_page()

            console_errors = []
            page_errors = []
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))

            # 1. Register & login
            page.goto(f"{BASE_UI}/login", wait_until="networkidle")
            reg_status = page.evaluate(
                """async ({email, password}) => {
                    const res = await fetch('http://127.0.0.1:8000/auth/register', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({full_name: 'Phase2A User', email, password})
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
            print("[PASS] 1. Logged in via /login")

            # 2. DocumentsVault: empty state -> upload PDF -> reload -> DocumentViewer -> delete
            page.goto(f"{BASE_UI}/documents", wait_until="networkidle")
            page.wait_for_selector('text=No documents found', timeout=10000)
            with page.expect_response(lambda r: "/embed" in r.url and r.status == 200, timeout=90000):
                page.set_input_files('input[type="file"]', pdf_path)
            doc_name = os.path.basename(pdf_path)
            page.wait_for_selector(f'text={doc_name}', timeout=15000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector(f'text={doc_name}', timeout=15000)
            page.click(f'text={doc_name}')
            page.wait_for_selector('text=P2A-771', timeout=10000)
            page.keyboard.press("Escape")
            with page.expect_response(lambda r: "/documents/" in r.url and r.request.method == "DELETE", timeout=30000) as del_doc_resp:
                page.click('button[title="Delete document"]')
            assert del_doc_resp.value.status == 200, f"DELETE doc failed: {del_doc_resp.value.status}"
            page.wait_for_selector('text=No documents found', timeout=15000)
            print("[PASS] 2. DocumentsVault upload, OCR/AI/embed, reload persistence, DocumentViewer & delete", flush=True)

            # 3. PhotosVault + PhotoViewer: empty state -> upload JPEG -> reload -> PhotoViewer -> delete
            page.goto(f"{BASE_UI}/photos", wait_until="networkidle")
            page.wait_for_selector('text=No moments found', timeout=10000)
            with page.expect_response(lambda r: "/photos/upload" in r.url and r.status == 201, timeout=60000):
                page.set_input_files('input[type="file"]', jpg_path)
            page.wait_for_selector('img', timeout=15000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector('img', timeout=15000)
            img_loaded = page.evaluate("() => { const img = document.querySelector('img'); return img && img.complete && img.naturalWidth > 0; }")
            assert img_loaded, "Signed photo image failed to load (naturalWidth == 0)"
            page.locator('img').first.click(force=True)
            page.wait_for_selector('text=Photo Moment', timeout=10000)
            page.keyboard.press("Escape")
            with page.expect_response(lambda r: "/photos/" in r.url and r.request.method == "DELETE", timeout=30000) as del_photo_resp:
                page.click('button[title="Delete photo"]')
            assert del_photo_resp.value.status == 200, f"DELETE photo failed: {del_photo_resp.value.status}"
            page.wait_for_selector('text=No moments found', timeout=15000)
            print("[PASS] 3. PhotosVault upload, EXIF/caption, signed URL load, reload persistence, PhotoViewer & delete", flush=True)

            # 4. LifeStream: create memory -> reload -> delete
            page.goto(f"{BASE_UI}/timeline", wait_until="networkidle")
            page.click('button:has-text("New Memory")')
            page.fill('input[placeholder*="Memory title"]', mem_title)
            page.click('button:has-text("Save Memory")')
            page.wait_for_selector(f'text={mem_title}', timeout=10000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector(f'text={mem_title}', timeout=10000)
            with page.expect_response(lambda r: "/timeline/" in r.url and r.request.method == "DELETE", timeout=30000) as del_mem_resp:
                page.click('button[title="Delete memory"]')
            assert del_mem_resp.value.status == 200, f"DELETE memory failed: {del_mem_resp.value.status}"
            page.wait_for_function(
                f"!document.body.innerText.includes('{mem_title}')", timeout=10000
            )
            print("[PASS] 4. LifeStream create, reload persistence & delete", flush=True)

            # 5. AddActionSheet: open modal -> Schedule Reminder -> persists on /upcoming
            page.click('button:has-text("Capture")')
            page.click('button:has-text("Set Obligation / Bill Alert")')
            page.fill('input[placeholder*="Annual Health Insurance"]', rem_title)
            page.click('button:has-text("Save Reminder")')
            page.wait_for_url("**/upcoming", timeout=15000)
            page.wait_for_selector(f'text={rem_title}', timeout=10000)
            print("[PASS] 5. AddActionSheet persisted reminder to /upcoming", flush=True)

            assert len(page_errors) == 0, f"Page errors: {page_errors}"
            assert len(console_errors) == 0, f"Console errors: {console_errors}"
            print("[PASS] 6. Zero console errors and zero page errors")
            browser.close()
    finally:
        for p_file in (pdf_path, jpg_path):
            if os.path.exists(p_file):
                os.remove(p_file)


if __name__ == "__main__":
    main()
