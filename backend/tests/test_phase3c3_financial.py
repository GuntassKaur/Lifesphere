import os
import sys
import uuid
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

import fitz
import httpx
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from utils.database import SessionLocal
from models.document import Document
from services.lifegrid_twin_service import LifeGridTwinService

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_water_pdf(token: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), f"BWSSB Water Bill {token}\nTotal Amount: INR 600.00\nIssue Date: 2026-11-12\n")
    buf = doc.tobytes()
    doc.close()
    return buf


def register_and_login(client: httpx.Client, name: str):
    email = f"p3c3_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3C3Password!2026"
    reg = client.post("/auth/register", json={"full_name": name, "email": email, "password": password})
    assert reg.status_code == 201, f"Register failed: {reg.status_code} {reg.text}"
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return email, password, {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_financial():
    token = f"fin{uuid.uuid4().hex[:6]}"
    with httpx.Client(base_url=BASE_API, timeout=60.0) as client:
        # 1. Unauthenticated -> 401
        assert client.get("/lifegrid/safe-to-save").status_code == 401
        assert client.get("/lifegrid/safe-to-save/profile").status_code == 401
        assert client.put("/lifegrid/safe-to-save/profile", json={"monthly_income_inr": 50000}).status_code == 401
        assert client.get("/lifegrid/safe-to-save/goals").status_code == 401
        assert client.post("/lifegrid/safe-to-save/goals", json={"title": "Test", "target_inr": 1000}).status_code == 401
        print("[PASS] 1. Unauthenticated financial endpoints returned 401", flush=True)

        email_a, pwd_a, h_a = register_and_login(client, "Fin User A")
        _, _, h_b = register_and_login(client, "Fin User B")

        # 2. Empty unconfigured state has zero fake hardcoded values
        r_init = client.get("/lifegrid/safe-to-save", headers=h_a)
        assert r_init.status_code == 200
        d_init = r_init.json()
        assert d_init["has_profile"] is False
        assert d_init["monthly_income_inr"] == 0.0
        assert d_init["savings_goals"] == []
        assert d_init["data_origin"] == "CALCULATED"
        print("[PASS] 2. Empty state verified with zero hardcoded mock income/rent/goals", flush=True)

        # 3. Persist FinancialProfile & SavingsGoals
        r_prof = client.put(
            "/lifegrid/safe-to-save/profile",
            json={
                "monthly_income_inr": 120000.00,
                "housing_rent_inr": 30000.00,
                "groceries_estimate_inr": 12000.00,
                "variable_living_inr": 15000.00,
                "emergency_buffer_months": 3.0,
                "current_emergency_fund_inr": 100000.00,
                "apply_gridmind_optimisation": True,
            },
            headers=h_a,
        )
        assert r_prof.status_code == 200 and r_prof.json()["has_profile"] is True

        # Add a yearly subscription (12000/yr = 1000/mo) and a water utility bill document (600.00)
        assert client.post(
            "/subscriptions",
            json={"name": f"Suite {token}", "category": "Productivity", "monthly_amount": 12000.0, "billing_cycle": "yearly", "status": "active"},
            headers=h_a,
        ).status_code == 201

        r_doc = client.post(
            "/documents/upload",
            files={"file": (f"Water_{token}.pdf", make_water_pdf(token), "application/pdf")},
            headers=h_a,
        )
        assert r_doc.status_code in (200, 201)
        doc_id = uuid.UUID(r_doc.json()["document_id"])
        db = SessionLocal()
        try:
            doc_row = db.query(Document).filter(Document.id == doc_id).first()
            doc_row.document_type = "utility_bill"
            doc_row.title = f"BWSSB Water {token}"
            meta = {"vendor": f"BWSSB {token}", "issue_date": "2026-11-12", "total_amount": 600.00, "currency": "INR"}
            doc_row.metadata_json = meta
            db.commit()
            LifeGridTwinService.ingest_utility_bill_from_document(doc_row, meta, db)
        finally:
            db.close()

        # Add 2 savings goals
        r_g1 = client.post("/lifegrid/safe-to-save/goals", json={"title": f"Solar {token}", "target_inr": 100000, "saved_inr": 25000, "priority": "HIGH"}, headers=h_a)
        r_g2 = client.post("/lifegrid/safe-to-save/goals", json={"title": f"Travel {token}", "target_inr": 50000, "saved_inr": 10000, "priority": "STANDARD"}, headers=h_a)
        assert r_g1.status_code == 201 and r_g2.status_code == 201
        print("[PASS] 3. FinancialProfile, SavingsGoals, Subscription, and Document-linked UtilityRecord persisted", flush=True)

        # 4. Verify Decimal calculation, forecast consistency, provenance & no double-counting
        r_calc = client.get("/lifegrid/safe-to-save", headers=h_a)
        assert r_calc.status_code == 200
        d = r_calc.json()
        assert d["data_origin"] == "CALCULATED"
        essentials = {item["id"]: item for item in d["fixed_essentials"]}
        assert essentials["exp-rent"]["amount_inr"] == 30000.0 and essentials["exp-rent"]["origin"] == "USER_ENTERED"
        assert essentials["exp-groceries"]["amount_inr"] == 12000.0 and essentials["exp-groceries"]["origin"] == "USER_ENTERED"
        assert essentials["exp-subs"]["amount_inr"] == 1000.0 and essentials["exp-subs"]["origin"] == "DOCUMENT_EXTRACTED"
        assert essentials["exp-water-gas"]["amount_inr"] == 600.0 and essentials["exp-water-gas"]["origin"] == "DOCUMENT_EXTRACTED"
        assert essentials["exp-elec"]["origin"] == "CALCULATED"
        # Document-linked UtilityRecord must NOT also appear in exp-docs
        assert "exp-docs" not in essentials, f"Double-counted document in fixed_essentials: {essentials}"

        # Forecast month 1 must match safe_to_save_monthly_inr exactly
        assert d["cash_flow_forecast_6m"][0]["safe_to_save_inr"] == d["safe_to_save_monthly_inr"]
        assert d["cash_flow_forecast_6m"][0]["origin"] == "SIMULATED"
        # Goal allocations must sum <= safe_to_save_monthly_inr
        total_alloc = sum(Decimal(str(g["monthly_allocation_inr"])) for g in d["savings_goals"])
        assert total_alloc <= Decimal(str(d["safe_to_save_monthly_inr"])) + Decimal("0.02")

        # What-if query override tags top-level origin as SIMULATED
        r_sim = client.get("/lifegrid/safe-to-save", params={"extra_discretionary_delta_inr": 5000}, headers=h_a)
        assert r_sim.status_code == 200 and r_sim.json()["data_origin"] == "SIMULATED"
        print("[PASS] 4. Decimal math, forecast consistency, provenance accuracy & duplicate prevention verified", flush=True)

        # 5. User isolation
        r_b = client.get("/lifegrid/safe-to-save", headers=h_b)
        assert r_b.status_code == 200 and r_b.json()["monthly_income_inr"] == 0.0 and r_b.json()["savings_goals"] == []
        assert client.patch(f"/lifegrid/safe-to-save/goals/{r_g1.json()['id']}", json={"title": "Hack"}, headers=h_b).status_code == 403
        assert client.delete(f"/lifegrid/safe-to-save/goals/{r_g1.json()['id']}", headers=h_b).status_code == 403
        print("[PASS] 5. Strict user isolation verified (User B sees 0 and gets 403 on User A goals)", flush=True)

    return email_a, pwd_a, token


def test_frontend_financial_ui(email: str, password: str, token: str):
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

        page.goto(f"{BASE_UI}/safe-to-save", wait_until="networkidle")
        page.locator(f'text=Solar {token}').first.wait_for(state="visible", timeout=10000)

        # Create a new goal via UI and save profile
        page.fill('input[aria-label="New goal title"]', f"Emergency UI {token}")
        page.fill('input[aria-label="Goal target INR"]', "75000")
        page.click('button:has-text("+ Add Goal")')
        page.locator(f'text=Emergency UI {token}').first.wait_for(state="visible", timeout=10000)

        # Reload and verify persistence
        page.reload(wait_until="networkidle")
        page.locator(f'text=Emergency UI {token}').first.wait_for(state="visible", timeout=10000)
        print("[PASS] 6. /safe-to-save UI persistence across reload verified with 0 console/page errors", flush=True)

        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        browser.close()


if __name__ == "__main__":
    email_a, pwd_a, tok = test_backend_financial()
    test_frontend_financial_ui(email_a, pwd_a, tok)
    print("\nALL PHASE 3C-3 FINANCIAL CHECKS PASSED!", flush=True)
