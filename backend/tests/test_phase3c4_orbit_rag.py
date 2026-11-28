import os
import sys
import uuid

import fitz
import httpx
from fastapi import HTTPException
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from utils.database import SessionLocal
from models.document import Document
from services import rag_service as rag_mod
from services.rag_service import RagService
from routers import chat as chat_router

BASE_API = "http://127.0.0.1:8000"
BASE_UI = "http://localhost:3000"


def make_pdf(token: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        f"LifeSphere Inverter Warranty {token}\nSerial: LS-INV-9942\nValid Until: 2028-11-30\nCoverage: 5 years on compressor.\n",
    )
    buf = doc.tobytes()
    doc.close()
    return buf


def register_and_login(client: httpx.Client, name: str):
    email = f"p3c4_{name.lower().replace(' ', '_')}_{uuid.uuid4().hex[:6]}@lifesphere.ai"
    password = "Phase3C4Password!2026"
    reg = client.post("/auth/register", json={"full_name": name, "email": email, "password": password})
    assert reg.status_code == 201, f"Register failed: {reg.status_code} {reg.text}"
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    assert me.status_code == 200
    return email, password, uuid.UUID(me.json()["id"]), {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_backend_orbit_rag():
    token = f"orb{uuid.uuid4().hex[:6]}"
    with httpx.Client(base_url=BASE_API, timeout=60.0) as client:
        # 1. Authentication & user isolation
        assert client.post("/chat/query", json={"query": "hello"}).status_code == 401
        assert client.get("/chat/conversations").status_code == 401
        assert client.post("/lifegrid/explain", json={"question": "why?"}).status_code == 401

        email_a, pwd_a, user_a_id, h_a = register_and_login(client, "Orbit User A")
        _, _, user_b_id, h_b = register_and_login(client, "Orbit User B")

        # 2. Conversation creation & persistence
        r_conv = client.post("/chat/conversations", json={"title": f"Warranty Chat {token}"}, headers=h_a)
        assert r_conv.status_code == 201, r_conv.text
        conv_id = r_conv.json()["id"]

        r_convs = client.get("/chat/conversations", headers=h_a)
        assert r_convs.status_code == 200 and any(c["id"] == conv_id for c in r_convs.json())

        # Cross-user conversation isolation
        assert client.get(f"/chat/conversations/{conv_id}", headers=h_b).status_code == 403
        assert client.delete(f"/chat/conversations/{conv_id}", headers=h_b).status_code == 403
        assert client.post("/chat/query", json={"conversation_id": conv_id, "query": "test"}, headers=h_b).status_code == 403
        print("[PASS] 1 & 2. Auth, user isolation & conversation creation/persistence verified", flush=True)

        # Upload, OCR, embed, and link a document to a MemoryEvent for User A
        r_mem_rel = client.post(
            "/timeline",
            json={
                "user_id": str(user_a_id),
                "title": f"Home Upgrade {token}",
                "description": f"Installed inverter {token}",
                "event_date": "2026-10-01T10:00:00Z",
                "city": "Bengaluru",
                "country": "India",
            },
            headers=h_a,
        )
        assert r_mem_rel.status_code in (200, 201)
        rel_event_id = r_mem_rel.json()["id"]

        # Also create an unrelated MemoryEvent that must NOT be injected
        r_mem_unrel = client.post(
            "/timeline",
            json={
                "user_id": str(user_a_id),
                "title": f"Unrelated Beach Trip {uuid.uuid4().hex[:5]}",
                "description": "Swimming in ocean",
                "event_date": "2025-05-01T10:00:00Z",
                "city": "Goa",
                "country": "India",
            },
            headers=h_a,
        )
        assert r_mem_unrel.status_code in (200, 201)
        unrel_event_id = r_mem_unrel.json()["id"]

        r_up = client.post(
            "/documents/upload",
            files={"file": (f"Warranty_{token}.pdf", make_pdf(token), "application/pdf")},
            headers=h_a,
        )
        assert r_up.status_code in (200, 201), r_up.text
        doc_id = r_up.json()["document_id"]

        assert client.post(f"/documents/{doc_id}/process", headers=h_a).status_code == 200
        assert client.post(f"/documents/{doc_id}/embed", headers=h_a).status_code == 200

        db = SessionLocal()
        try:
            drow = db.query(Document).filter(Document.id == uuid.UUID(doc_id)).first()
            drow.event_id = uuid.UUID(rel_event_id)
            db.commit()
        finally:
            db.close()

        # 4, 5, 6. Grounded document retrieval, citation correctness & knowledge graph context
        r_q = client.post(
            "/chat/query",
            json={"conversation_id": conv_id, "query": f"What is the serial number and coverage on my Warranty {token}?"},
            headers=h_a,
        )
        assert r_q.status_code == 200, r_q.text
        q_data = r_q.json()
        assert q_data["conversation_id"] == conv_id
        assert q_data["grounding_status"] == "GROUNDED_IN_VAULT"
        assert doc_id in [str(d) for d in q_data["documents"]]
        assert len(q_data["sources"]) >= 1
        src0 = q_data["sources"][0]
        assert str(src0["document_id"]) == doc_id
        assert src0["navigation_target"] == f"/documents?highlight={doc_id}"
        # Linked memory event included, unrelated memory event excluded
        mem_ids = [str(m) for m in q_data["memory_events"]]
        assert rel_event_id in mem_ids
        assert unrel_event_id not in mem_ids, "Unrelated MemoryEvent was injected into RAG!"
        print("[PASS] 4, 5 & 6. Grounded retrieval, clickable citations & graph context (no unrelated memories) verified", flush=True)

        # 3. Conversation message history persisted
        r_hist = client.get(f"/chat/conversations/{conv_id}", headers=h_a)
        assert r_hist.status_code == 200
        msgs = r_hist.json()["messages"]
        assert len(msgs) == 2 and msgs[0]["role"] == "user" and msgs[1]["role"] == "orbit"
        print("[PASS] 3. Conversation history persisted in PostgreSQL", flush=True)

        # 7 & 9. Empty/too-long & irrelevant query (no fabricated citations)
        assert client.post("/chat/query", json={"query": "   "}, headers=h_a).status_code == 400
        assert client.post("/chat/query", json={"query": "x" * 2005}, headers=h_a).status_code == 422

        r_irrel = client.post(
            "/chat/query",
            json={"conversation_id": conv_id, "query": f"zzznonexistent_topic_{uuid.uuid4().hex}"},
            headers=h_a,
        )
        assert r_irrel.status_code == 200
        irrel_data = r_irrel.json()
        assert irrel_data["grounding_status"] == "NO_MATCHING_VAULT_DATA"
        assert irrel_data["sources"] == [] and irrel_data["documents"] == []
        print("[PASS] 7 & 9. Empty/oversized validation & irrelevant query with zero fabricated citations verified", flush=True)

        # 8. Gemini failure fallback & rate limiting
        db = SessionLocal()
        orig_client_fn = rag_mod.get_gemini_client
        try:
            def _fail_gemini():
                raise RuntimeError("Simulated Gemini outage with secret_key_redacted")

            rag_mod.get_gemini_client = _fail_gemini
            res_fail = RagService.query_vault(user_id=user_a_id, query=f"Warranty {token}", db=db)
            assert res_fail["grounding_status"] == "AI_UNAVAILABLE"
            assert res_fail["is_ai_generated"] is False
            assert "secret_key_redacted" not in res_fail["answer"]
            assert len(res_fail["sources"]) >= 1
        finally:
            rag_mod.get_gemini_client = orig_client_fn
            db.close()

        # Rate limiter check
        rl_uid = uuid.uuid4()
        orig_limit = chat_router.CHAT_RATE_LIMIT_PER_MINUTE
        try:
            chat_router.CHAT_RATE_LIMIT_PER_MINUTE = 2
            chat_router._enforce_chat_rate_limit(rl_uid)
            chat_router._enforce_chat_rate_limit(rl_uid)
            hit_429 = False
            try:
                chat_router._enforce_chat_rate_limit(rl_uid)
            except HTTPException as he:
                hit_429 = he.status_code == 429
            assert hit_429, "Expected 429 Too Many Requests when rate limit exceeded"
        finally:
            chat_router.CHAT_RATE_LIMIT_PER_MINUTE = orig_limit
        print("[PASS] 8. Gemini failure safe fallback & 429 rate limiting verified", flush=True)

    return email_a, pwd_a, token, doc_id


def test_frontend_chat_ui(email: str, password: str, token: str, doc_id: str):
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

        page.goto(f"{BASE_UI}/chat", wait_until="networkidle")
        # Persisted message history should load automatically
        page.locator(f'text=Warranty {token}').first.wait_for(state="visible", timeout=10000)

        # Reload and confirm persisted history still renders
        page.reload(wait_until="networkidle")
        page.locator(f'text=Warranty {token}').first.wait_for(state="visible", timeout=10000)

        # Click citation link -> navigates to /documents?highlight=<doc_id>
        citation_link = page.locator(f'a[href="/documents?highlight={doc_id}"]').first
        citation_link.wait_for(state="visible", timeout=10000)
        citation_link.click()
        page.wait_for_url(f"**/documents?highlight={doc_id}", timeout=15000)

        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        print("[PASS] 10. /chat reload persistence, clickable citation navigation & 0 console/page errors verified", flush=True)
        browser.close()


if __name__ == "__main__":
    email_a, pwd_a, tok, did = test_backend_orbit_rag()
    test_frontend_chat_ui(email_a, pwd_a, tok, did)
    print("\nALL PHASE 3C-4 ORBIT AI & RAG CHECKS PASSED!", flush=True)
