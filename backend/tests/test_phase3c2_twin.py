import os
import sys
import uuid
from datetime import date
from decimal import Decimal

import fitz
import httpx
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from utils.database import SessionLocal
from models.document import Document
from models.utility_record import UtilityRecord
from models.lifegrid import SimulationScenario
from services.lifegrid_twin_service import LifeGridTwinService, DEFAULT_TARIFFS

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_utility_pdf(token: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        f"BESCOM Electricity Bill {token}\nUnits Consumed: 240 kWh\nTotal Amount: INR 1850.00\nIssue Date: 2026-11-10\n",
    )
    buf = doc.tobytes()
    doc.close()
    return buf


def register_and_login(client: httpx.Client, name: str):
    email = f"p3c2_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3C2Password!2026"
    reg = client.post("/auth/register", json={"full_name": name, "email": email, "password": password})
    assert reg.status_code == 201, f"Register failed: {reg.status_code} {reg.text}"
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    assert me.status_code == 200
    return email, password, uuid.UUID(me.json()["id"]), {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_twin():
    token = f"twn{uuid.uuid4().hex[:6]}"
    with httpx.Client(base_url=BASE_API, timeout=60.0) as client:
        # 1. Unauthenticated checks -> 401
        assert client.get("/lifegrid/utilities").status_code == 401
        assert client.patch("/lifegrid/household", json={"occupants_count": 4}).status_code == 401
        assert client.post("/lifegrid/rooms", json={"name": "Den"}).status_code == 401
        assert client.post("/lifegrid/appliances", json={"name": "AC", "rated_power_watts": 1500, "daily_hours": 4}).status_code == 401
        assert client.post("/lifegrid/tariffs", json={"code": "t1", "name": "T1", "provider": "P", "region": "R", "slabs": []}).status_code == 401
        print("[PASS] 1. Unauthenticated Twin/Utility endpoints returned 401", flush=True)

        email_a, pwd_a, user_a_id, h_a = register_and_login(client, "Twin User A")
        _, _, user_b_id, h_b = register_and_login(client, "Twin User B")

        # 2. Electricity, Water & Gas UtilityRecord CRUD
        r_elec = client.post(
            "/lifegrid/utilities",
            json={"utility_type": "electricity", "provider": f"BESCOM {token}", "amount": 2150.50, "units": 280.0, "bill_date": "2026-11-05"},
            headers=h_a,
        )
        assert r_elec.status_code == 201, r_elec.text
        assert r_elec.json()["data_origin"] == "USER_ESTIMATE"

        r_water = client.post(
            "/lifegrid/utilities",
            json={"utility_type": "water", "provider": f"BWSSB {token}", "amount": 480.00, "units": 18.5, "bill_date": "2026-11-06"},
            headers=h_a,
        )
        assert r_water.status_code == 201, r_water.text

        r_gas = client.post(
            "/lifegrid/utilities",
            json={"utility_type": "gas", "provider": f"Indane {token}", "amount": 920.00, "units": 14.2, "bill_date": "2026-11-07"},
            headers=h_a,
        )
        assert r_gas.status_code == 201, r_gas.text

        r_list = client.get("/lifegrid/utilities", headers=h_a)
        assert r_list.status_code == 200
        types_found = {u["utility_type"] for u in r_list.json()}
        assert {"electricity", "water", "gas"}.issubset(types_found)

        r_upd = client.patch(f"/lifegrid/utilities/{r_gas.json()['id']}", json={"amount": 950.00}, headers=h_a)
        assert r_upd.status_code == 200 and r_upd.json()["amount"] == 950.0
        print("[PASS] 2. Electricity, water, and gas UtilityRecord CRUD verified", flush=True)

        # 3. Gemini utility-bill ingestion validation, duplicate prevention & analytics no double-count
        r_doc = client.post(
            "/documents/upload",
            files={"file": (f"BESCOM_Bill_{token}.pdf", make_utility_pdf(token), "application/pdf")},
            headers=h_a,
        )
        assert r_doc.status_code in (200, 201), r_doc.text
        doc_id = uuid.UUID(r_doc.json()["document_id"])

        db = SessionLocal()
        try:
            doc_row = db.query(Document).filter(Document.id == doc_id).first()
            doc_row.document_type = "utility_bill"
            doc_row.title = f"BESCOM Bill {token}"
            meta = {
                "vendor": f"BESCOM {token}",
                "issue_date": "2026-11-10",
                "total_amount": 1850.00,
                "currency": "INR",
                "custom_properties": [{"key": "units_kwh", "value": "240 kWh"}],
            }
            doc_row.metadata_json = meta
            db.commit()

            rec1 = LifeGridTwinService.ingest_utility_bill_from_document(doc_row, meta, db)
            assert rec1 is not None and rec1.utility_type == "electricity"
            assert rec1.amount == Decimal("1850.00") and rec1.units == Decimal("240.00")
            assert rec1.source_document_id == doc_id

            # Re-running ingestion updates in-place instead of creating a duplicate
            rec2 = LifeGridTwinService.ingest_utility_bill_from_document(doc_row, meta, db)
            assert rec2 is not None and rec2.id == rec1.id
            cnt = db.query(UtilityRecord).filter(UtilityRecord.source_document_id == doc_id, UtilityRecord.deleted_at == None).count()
            assert cnt == 1
        finally:
            db.close()

        # Verify analytics does not double-count the document-linked UtilityRecord
        r_ana = client.get("/analytics/dashboard", headers=h_a)
        assert r_ana.status_code == 200
        # docs_spend (1850.00) + manual utilities (2150.50 + 480.00 + 950.00 = 3580.50) = 5430.50
        assert Decimal(str(r_ana.json()["total_tracked_spend_inr"])) == Decimal("5430.50"), r_ana.json()
        print("[PASS] 3. Utility bill ingestion, duplicate prevention & no analytics double-counting verified", flush=True)

        # 4. Household, Room, Appliance CRUD + SimulationScenario persistence
        r_hh = client.patch(
            "/lifegrid/household",
            json={"name": f"Home {token}", "occupants_count": 4, "work_from_home_days": 3, "monthly_budget_inr": 4200.0},
            headers=h_a,
        )
        assert r_hh.status_code == 200 and float(r_hh.json()["monthly_budget_inr"]) == 4200.0

        r_rm = client.post("/lifegrid/rooms", json={"name": f"Study {token}", "room_type": "office"}, headers=h_a)
        assert r_rm.status_code == 201
        room_id = r_rm.json()["id"]

        r_app = client.post(
            "/lifegrid/appliances",
            json={"name": f"Workstation {token}", "room_name": f"Study {token}", "category": "office", "rated_power_watts": 350, "daily_hours": 6},
            headers=h_a,
        )
        assert r_app.status_code == 201
        app_id = r_app.json()["id"]

        r_app_upd = client.patch(f"/lifegrid/appliances/{app_id}", json={"daily_hours": 8.0}, headers=h_a)
        assert r_app_upd.status_code == 200 and r_app_upd.json()["daily_hours"] == 8.0

        r_sim = client.post("/lifegrid/simulate", json={"preset_key": "user_household"}, headers=h_a)
        assert r_sim.status_code == 200
        sim_data = r_sim.json()
        assert sim_data["baseline"]["budget_inr"] == 4200.0
        assert any(rm["name"] == f"Study {token}" and rm["appliance_count"] == 1 for rm in sim_data["baseline"]["room_breakdown"])
        assert sim_data["is_demo"] is False
        assert sim_data["baseline"]["data_origin"] == "USER_ESTIMATE"

        db = SessionLocal()
        try:
            saved_scen = db.query(SimulationScenario).filter(SimulationScenario.id == uuid.UUID(sim_data["simulation_id"])).first()
            assert saved_scen is not None and saved_scen.user_id == user_a_id
        finally:
            db.close()

        assert client.delete(f"/lifegrid/appliances/{app_id}", headers=h_a).status_code == 200
        assert client.delete(f"/lifegrid/rooms/{room_id}", headers=h_a).status_code == 200
        print("[PASS] 4. Household, Room, Appliance CRUD, custom room breakdown & SimulationScenario persistence verified", flush=True)

        # 5. User isolation & tariff scoping
        t_code = f"tariff_{token}"
        r_tariff = client.post(
            "/lifegrid/tariffs",
            json={
                "code": t_code,
                "name": "User A Custom Tariff",
                "provider": "CustomGrid",
                "region": "KA",
                "fixed_charge_inr": 100.0,
                "tax_percent": 5.0,
                "slabs": [{"min_kwh": 0, "max_kwh": None, "rate_inr_per_kwh": 9.0, "label": "Flat"}],
            },
            headers=h_a,
        )
        assert r_tariff.status_code == 201
        # Duplicate tariff code for same user returns 409
        assert client.post(
            "/lifegrid/tariffs",
            json={
                "code": t_code,
                "name": "Dup",
                "provider": "CustomGrid",
                "region": "KA",
                "slabs": [{"min_kwh": 0, "max_kwh": None, "rate_inr_per_kwh": 9.0, "label": "Flat"}],
            },
            headers=h_a,
        ).status_code == 409

        # User B cannot access User A's custom tariff, utilities, or appliances
        r_sim_b = client.post("/lifegrid/simulate", json={"preset_key": "normal_working", "tariff_code": t_code}, headers=h_b)
        assert r_sim_b.status_code == 200 and r_sim_b.json()["tariff"]["code"] != t_code
        assert client.patch(f"/lifegrid/utilities/{r_elec.json()['id']}", json={"amount": 1.0}, headers=h_b).status_code == 403
        assert client.delete(f"/lifegrid/utilities/{r_elec.json()['id']}", headers=h_b).status_code == 403
        print("[PASS] 5. Cross-user isolation & custom tariff scoping verified", flush=True)

        # 6. Decimal-based slab calculations & 7. Provenance distinction
        e_chg, f_chg, tax, tot, _ = LifeGridTwinService.calculate_tariff_bill(150.0, DEFAULT_TARIFFS["bescom_domestic_2026"])
        # 100*4.75 + 50*6.50 = 800.00; +145 fixed = 945.00; 5% tax = 47.25 -> 992.25
        assert (e_chg, f_chg, tax, tot) == (800.0, 145.0, 47.25, 992.25), (e_chg, f_chg, tax, tot)

        r_demo = client.post("/lifegrid/simulate", json={"preset_key": "normal_working"}, headers=h_a)
        assert r_demo.status_code == 200 and r_demo.json()["is_demo"] is True and r_demo.json()["baseline"]["data_origin"] == "SIMULATED"
        print("[PASS] 6 & 7. Decimal slab math & actual vs SIMULATED provenance verified", flush=True)

    return email_a, pwd_a, token


def test_frontend_twin_ui(email: str, password: str, token: str):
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

        page.goto(f"{BASE_UI}/twin?preset=user_household", wait_until="networkidle")
        # Add a Water utility bill via Twin UI
        page.select_option('select[aria-label="Utility type"]', "water")
        page.fill('input[aria-label="Utility provider"]', f"BWSSB UI {token}")
        page.fill('input[aria-label="Utility amount INR"]', "625")
        page.fill('input[aria-label="Utility units"]', "22")
        page.click('button:has-text("Add Utility Bill")')
        page.locator(f'text=BWSSB UI {token}').first.wait_for(state="visible", timeout=10000)

        # Reload and verify persistence
        page.reload(wait_until="networkidle")
        page.locator(f'text=BWSSB UI {token}').first.wait_for(state="visible", timeout=10000)
        print("[PASS] 8. /twin UI utility persistence across reload verified with 0 console/page errors", flush=True)

        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        browser.close()


if __name__ == "__main__":
    email_a, pwd_a, tok = test_backend_twin()
    test_frontend_twin_ui(email_a, pwd_a, tok)
    print("\nALL PHASE 3C-2 TWIN CHECKS PASSED!", flush=True)
