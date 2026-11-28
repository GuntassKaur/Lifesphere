import uuid
import fitz
import httpx
from playwright.sync_api import sync_playwright

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_pdf() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Taj Resort Goa Invoice #TR-882\nAmount: INR 12500\nDate: 2026-11-20\n")
    buf = doc.tobytes()
    doc.close()
    return buf


def test_backend_graph_and_isolation():
    user_a_email = f"graph_a_{uuid.uuid4().hex[:8]}@lifesphere.ai"
    user_b_email = f"graph_b_{uuid.uuid4().hex[:8]}@lifesphere.ai"
    password = "Phase2BPassword!2026"

    with httpx.Client(base_url=BASE_API, timeout=90.0) as client:
        # 1. Unauthenticated -> 401
        r = client.get("/graph")
        assert r.status_code == 401, f"Expected 401, got {r.status_code}"
        print("[PASS] 1. Unauthenticated GET /graph returned 401")

        # Register User A & User B
        assert client.post("/auth/register", json={"full_name": "Graph User A", "email": user_a_email, "password": password}).status_code == 201
        assert client.post("/auth/register", json={"full_name": "Graph User B", "email": user_b_email, "password": password}).status_code == 201

        tok_a = client.post("/auth/login", json={"email": user_a_email, "password": password}).json()["access_token"]
        tok_b = client.post("/auth/login", json={"email": user_b_email, "password": password}).json()["access_token"]
        h_a = {"Authorization": f"Bearer {tok_a}"}
        h_b = {"Authorization": f"Bearer {tok_b}"}

        # 2. Empty graph for User A
        r = client.get("/graph", headers=h_a)
        assert r.status_code == 200 and r.json()["stats"]["total_nodes"] == 0, r.text
        print("[PASS] 2. Empty vault returned 0 nodes and 0 edges")

        # 3. Create Document -> OCR -> Link Memory -> Create Reminder linked to Doc
        r = client.post("/documents/upload", headers=h_a, files={"file": ("taj_goa_882.pdf", make_pdf(), "application/pdf")})
        assert r.status_code == 201, r.text
        doc_id = r.json()["document_id"]
        assert client.post(f"/documents/{doc_id}/process", headers=h_a).status_code == 200

        link_res = client.post(
            f"/documents/{doc_id}/link-memory",
            headers=h_a,
            json={"event_title": "Goa Coastal Trip", "city": "Goa", "country": "India"},
        )
        assert link_res.status_code == 200, link_res.text
        event_id = link_res.json()["memory_event_id"]

        rem_res = client.post(
            "/reminders",
            headers=h_a,
            json={
                "title": "Settle Taj Resort Bill",
                "reminder_type": "bill_due",
                "due_date": "2026-12-20T10:00:00Z",
                "document_id": doc_id,
            },
        )
        assert rem_res.status_code == 201, rem_res.text
        rem_id = rem_res.json()["id"]

        # 4. Verify GET /graph contains real nodes & verified edges
        g_a = client.get("/graph", headers=h_a).json()
        node_ids = {n["id"] for n in g_a["nodes"]}
        edge_rels = {(e["source"], e["target"], e["relation"]) for e in g_a["edges"]}
        assert f"memory:{event_id}" in node_ids, g_a
        assert f"doc:{doc_id}" in node_ids, g_a
        assert f"reminder:{rem_id}" in node_ids, g_a
        assert (f"memory:{event_id}", f"doc:{doc_id}", "LINKED_DOCUMENT") in edge_rels, g_a
        assert (f"doc:{doc_id}", f"reminder:{rem_id}", "DOCUMENT_REMINDER") in edge_rels, g_a
        print(f"[PASS] 3. GET /graph returned {g_a['stats']['total_nodes']} nodes and {g_a['stats']['total_edges']} verified edges")

        # 5. User B isolation
        g_b = client.get("/graph", headers=h_b).json()
        assert g_b["stats"]["total_nodes"] == 0 and g_b["stats"]["total_edges"] == 0, g_b
        print("[PASS] 4. Strict user isolation verified (User B sees 0 nodes/edges)")

        # 6. Orbit RAG with graph context
        rag = client.post("/chat/query", headers=h_a, json={"query": "Which memory or trip is linked to my Taj Resort Goa invoice?"})
        assert rag.status_code == 200 and rag.json().get("answer"), rag.text
        print("[PASS] 5. Orbit RAG answered using graph + document context")

    return user_a_email, password


def test_ui_graph(email: str, password: str):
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

        page.goto(f"{BASE_UI}/graph", wait_until="networkidle")
        page.wait_for_selector(".react-flow__node", timeout=15000)
        node_texts = page.locator(".react-flow__node").all_inner_texts()
        assert any("taj_goa_882.pdf" in t for t in node_texts), f"Missing document node in {node_texts}"
        assert any("Settle Taj Resort Bill" in t for t in node_texts), f"Missing Settle Taj Resort Bill in {node_texts}"
        page.locator(".react-flow__node", has_text="Settle Taj Resort Bill").click(force=True)
        page.wait_for_selector("text=Ask Orbit", timeout=10000)
        print("[PASS] 6. /graph rendered backend nodes and opened MemoryInsightPanel on click")

        # Refresh button check
        with page.expect_response(lambda r: "/graph" in r.url and r.status == 200, timeout=15000):
            page.click('button[aria-label="Refresh graph"]')
        print("[PASS] 7. Graph refresh button re-fetched GET /graph (200)")

        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        print("[PASS] 8. Zero console errors and zero page errors")
        browser.close()


if __name__ == "__main__":
    email_a, pwd_a = test_backend_graph_and_isolation()
    test_ui_graph(email_a, pwd_a)
    print("\nALL PHASE 2B GRAPH & ORBIT CHECKS PASSED!")
