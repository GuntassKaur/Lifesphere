# Critical Functional Bugfix Report — Orbit AI & Utility Bill Upload

**Date:** 2026-11-26  
**Scope:** End-to-end investigation, root-cause fixes, and regression verification for:
1. Orbit AI (`/chat`, `POST /chat/query`)
2. Add Utility Bill / Upload Bill (`/twin`, `POST /lifegrid/utilities/upload`, `POST /documents/{document_id}/analyze`)

---

## 1. Exact Root Causes Identified

### Part 1 — Orbit AI (`/chat`)
1. **Greetings Treated as Empty Vault Searches:**  
   In `backend/services/rag_service.py` (`RagService.query_vault`), every query—including greetings such as `"Hello Orbit!"`—went straight into document/memory retrieval and returned `"No matching documents, memories, or knowledge graph records were found in your vault..."` (`NO_MATCHING_VAULT_DATA`) whenever `context_blocks` was empty.
2. **Gemini Quota Exhaustion & Missing Honest Error Status:**  
   - The configured Gemini free-tier daily limit (`20 req/day` on `gemini-2.5-flash`) returned `429 RESOURCE_EXHAUSTED`.
   - `RagService.query_vault` did not include `gemini-2.5-flash-lite` in its fallback candidate list, did not track `429 / RESOURCE_EXHAUSTED` specifically, and silently collapsed all AI failures into `AI_UNAVAILABLE` without explaining the quota exhaustion.
   - `frontend/services/apiService.ts` (`queryChat`) discarded the backend `detail` JSON on non-2xx responses, and `frontend/app/chat/page.tsx` had no user-friendly label for `AI_QUOTA_EXHAUSTED` or `CONVERSATIONAL`.

### Part 2 — Utility Bill Button & Upload (`/twin`)
1. **Silent No-Op on `"Add Utility Bill"` & Missing File Upload on `/twin`:**  
   - In `frontend/app/twin/page.tsx`, clicking **Add Utility Bill** without first entering a positive amount hit `if (!amt || amt <= 0) return;` with zero validation message or feedback.
   - `/twin` had no `<input type="file">` / file picker to upload a PDF or image utility bill, despite the UI description stating *"Persisted household utility readings & Gemini-extracted bills"*.
2. **Backend Utility Bill Ingestion Never Wired + Broken Image OCR:**  
   - `LifeGridTwinService.ingest_utility_bill_from_document` existed from Phase 3C-2, but **no router called it** (`POST /documents/{document_id}/analyze` never ingested `utility_bill` documents into `utility_records`, and there was no multipart `/lifegrid/utilities/upload` endpoint).
   - `backend/services/ocr_service.py` passed `show_log=False` to PaddleOCR 3.x (`Unknown argument: show_log`), and the installed `paddle` package in Python site-packages had a corrupted `paddle/version/__init__.py` (`SyntaxError: source code string cannot contain null bytes`), breaking all image OCR uploads.

---

## 2. Files Changed

- **Backend**
  - `backend/services/rag_service.py`: Added `_is_conversational_greeting` and `_is_quota_error`; handled greetings naturally (`CONVERSATIONAL`) without fabricating vault citations; added `gemini-2.5-flash-lite` to candidate models; surfaced honest `AI_QUOTA_EXHAUSTED` status and retrieved vault facts when Gemini quota is exhausted.
  - `backend/services/ocr_service.py`: Fixed PaddleOCR 3.x initialization (removed `show_log=False`), added Gemini Vision OCR fallback and offline Windows `Windows.Media.Ocr` fallback when PaddleOCR is unavailable.
  - `backend/routers/documents.py`: Wired `LifeGridTwinService.ingest_utility_bill_from_document` for `utility_bill` documents in `POST /documents/{document_id}/analyze`, and mapped Gemini `429 RESOURCE_EXHAUSTED` errors to HTTP `429`.
  - `backend/routers/lifegrid.py`: Added `POST /lifegrid/utilities/upload` (authenticated multipart PDF/PNG/JPG upload, validation, `Document` checksum dedup, OCR extraction, Gemini analysis with deterministic OCR regex fallback under quota exhaustion, and `UtilityRecord` persistence).
- **Frontend**
  - `frontend/services/apiService.ts`: Parsed backend `detail` in `queryChat`; added `uploadUtilityBill(file, utilityType)` using `FormData` + `getAuthOnlyHeaders()`.
  - `frontend/store/useOrbitStore.ts`: Surfaced backend error `detail` on failed chat requests.
  - `frontend/app/chat/page.tsx`: Added grounding status labels for `AI_QUOTA_EXHAUSTED` and `CONVERSATIONAL`.
  - `frontend/app/twin/page.tsx`: Added inline validation error on **Add Utility Bill** when amount `<= 0`; added **Upload Bill (PDF/Image)** file picker button with loading/error states and automatic `loadUtilities()` + `runSimulationAndOptimiser()` refresh.
- **Regression Tests**
  - `backend/tests/test_bugfix_orbit_utility.py`

---

## 3. Build, Typecheck & Test Results

### TypeScript & Next.js Build
- `node frontend/node_modules/typescript/bin/tsc -p frontend/tsconfig.json --noEmit --incremental false` → **Exit Code `0`**
- `npm --prefix frontend run build` → **Exit Code `0`** (21 routes compiled)

### New Bugfix Verification Suite (`backend/tests/test_bugfix_orbit_utility.py`) — **Exit Code `0`**
1. **[PASS — Mocked Gemini]** `test_mocked_gemini_rag_states`: Verified both mocked Gemini synthesis (`GROUNDED_IN_VAULT`, `is_ai_generated=True`, citations) and mocked `429 RESOURCE_EXHAUSTED` (`AI_QUOTA_EXHAUSTED`, honest quota message, citations preserved).
2. **[PASS — Real API]** `test_orbit_ai_real_api`: Verified greeting (`Hello Orbit!` -> `CONVERSATIONAL`/`AI_QUOTA_EXHAUSTED`, never `NO_MATCHING_VAULT_DATA`), uploaded PDF citation, unrelated query (`NO_MATCHING_VAULT_DATA`, 0 citations), and conversation history persistence.
3. **[PASS — Real API + Real OCR]** `test_utility_bill_upload_api`: Verified unauthenticated `401`/`403`, PDF bill upload (`201`, `₹2450.0`, `BESCOM`), idempotent re-upload (total count `1`), PNG image bill upload via Windows OCR (`201`, `₹840.0`, `BWSSB`), invalid `.exe` rejection (`400`), and cross-user isolation (`403`).
4. **[PASS — Real Browser (Playwright)]** `test_browser_workflows`: Verified `/chat` greeting + full reload persistence, `/twin` empty-amount validation message, `/twin` PDF file upload + immediate render + full reload persistence, with **`0` console errors** and **`0` page errors**.

### Existing Regression Suites (Run After Final Edits)

| Suite | Exit Code | Notes |
| :--- | :---: | :--- |
| `backend/tests/test_phase1_ui.py` | `0` | All 7 checks passed (0 console/page errors). |
| `backend/tests/test_phase1_e2e.py` | `1` | Checks 1–4 passed (Health DB, Auth, Upload, OCR). Check 5 (`/documents/{id}/analyze`) returned HTTP `429` (`Gemini API quota exceeded (429 RESOURCE_EXHAUSTED)`) due to exhausted external Gemini free-tier daily quota. |
| `backend/tests/test_phase3c2_twin.py` | `0` | All 8 checks passed. |
| `backend/tests/test_phase3c3_financial.py` | `0` | All 6 checks passed. |
| `backend/tests/test_phase3c4_orbit_rag.py` | `0` | All 10 checks passed (Gemini 429 fallback verified). |
| `backend/tests/test_phase3c5_space_connect_rehome.py` | `0` | All 5 checks passed. |

---

## 4. Remaining External Blockers

- **Gemini API Free-Tier Daily Quota (`429 RESOURCE_EXHAUSTED`):** The configured `GEMINI_API_KEY` has exhausted its 20 req/day free-tier quota on `gemini-2.5-flash`. Orbit AI surfaces an honest `AI_QUOTA_EXHAUSTED` status alongside retrieved vault facts/citations, and `/lifegrid/utilities/upload` falls back to deterministic OCR regex extraction until quota resets or a billed key is configured.
- **Corrupted Local `paddlepaddle` Package:** Local `paddle/version/__init__.py` contains null bytes; `OcrService` now gracefully falls back to Gemini Vision and Windows `Windows.Media.Ocr` without failing.

---

## 5. Manual Verification Steps

1. Open http://localhost:3000/chat, send `"Hello Orbit!"`, verify a conversational reply (or clear quota notice if free-tier limit is active), reload the page, and confirm the thread persists.
2. Ask a question about an uploaded document and verify clickable source citations appear.
3. Open http://localhost:3000/twin, click **Add Utility Bill** with an empty amount to confirm the validation message appears, then click **Upload Bill (PDF/Image)**, select a PDF or PNG utility bill, and confirm the extracted `UtilityRecord` renders immediately and persists after a page reload.
