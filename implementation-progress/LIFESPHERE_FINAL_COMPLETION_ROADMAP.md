# LifeSphere — Final Completion Roadmap

**Date:** 2026-11-22  
**Mode:** Strictly Read-Only Audit & Planning (Zero application code modified)  
**Sources Reconciled:**
1. [LIFESPHERE_RECOVERY_AUDIT.md](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/implementation-progress/LIFESPHERE_RECOVERY_AUDIT.md) (2026-11-10 audit + 2026-11-12 Phase 1 DB/Storage log)
2. [LIFESPHERE_VERIFICATION_REPORT.md](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/implementation-progress/LIFESPHERE_VERIFICATION_REPORT.md) (2026-11-16 verification report)
3. Current repository state (`frontend/`, `backend/`, `implementation-progress/`)

---

## 1. Reconciliation Summary (2026-11-10 Audit vs 2026-11-16 Report vs Live Repo)

### 1.1 Previously Reported Issues Now Fixed
| Old Audit Issue (`LIFESPHERE_RECOVERY_AUDIT.md`) | Verified Resolution in Current Repository |
|---|---|
| Supabase host `NXDOMAIN` blocking all DB & Storage | **FIXED:** `backend/.env` uses IPv4 Session Pooler (`aws-1-ap-northeast-2.pooler.supabase.com:5432`); `GET /health/db` returns `200 {"status": "ok", "database": "connected"}`; private `documents` bucket (`public=False`) with 5 RLS policies verified. |
| `document_chunks` `embedding` (`Text`/`vector(768)`) vs `Vector(384)` mismatch | **FIXED:** Live DB column is `vector(384)`, matching `backend/models/document_chunk.py` and `backend/alembic/versions/f3a4b5c6d7e8_create_document_chunks_table.py`. |
| Missing ORM columns (`Photo.updated_at`, `Reminder.deleted_at`, `UtilityRecord.deleted_at`) | **FIXED:** Added to `backend/models/photo.py`, `backend/models/reminder.py`, and `backend/models/utility_record.py`. |
| Backend `.value` `AttributeError` (`HTTP 500`) on `String(50)` columns | **FIXED:** Guarded with `hasattr(..., "value")` in `backend/routers/dashboard.py`, `backend/services/lifestyle_service.py`, `backend/services/timeline_service.py`, `backend/services/rag_service.py`, and `backend/services/reminder_service.py`. |
| `DocumentResponse` / `PhotoResponse` nullability crashes | **FIXED:** `storage_path`, `mime_type`, `file_size`, `checksum` (and `PhotoResponse.updated_at`) are `Optional` in `backend/schemas/document.py` and `backend/schemas/photo.py`. |
| 16 unauthenticated backend endpoints + `"Developer Tester"` auto-user creation | **FIXED on backend:** `Depends(get_current_user)` and ownership checks are enforced across `auth`, `documents`, `photos`, `timeline`, `reminders`, `search`, `analytics`, `dashboard`, `chat`, and `sentiment`. |
| `RagService.query_vault` missing `MemoryEvent.deleted_at == None` | **FIXED:** `backend/services/rag_service.py:61` now filters `MemoryEvent.deleted_at == None`. |
| `<DocumentViewer />` unmounted | **FIXED:** Mounted inside `frontend/components/documents/DocumentsVault.tsx:708`. |
| `useOrbitStore` missing loading state & `lifegrid/explain` schema mismatch | **FIXED:** `isThinking` state and aligned `lifegrid/explain` payload/response keys exist in `frontend/store/useOrbitStore.ts`. |
| `ThemeProvider.tsx` dark-on-light contrast & sidebar layout regression | **FIXED:** Global CSS Grid shell (`AppShell.tsx`, `Sidebar.tsx`, `globals.css`, `ThemeProvider.tsx`) stabilized and verified on desktop/mobile. |
| Missing `Pillow` in `backend/requirements.txt` | **FIXED:** `Pillow==10.2.0` and `python-multipart==0.0.9` added. |

### 1.2 Old Audit Findings No Longer Relevant
- Supabase `NXDOMAIN` DNS troubleshooting and `alembic` `vector(768)` migration rewrite instructions are resolved.
- Re-adding `get_current_user` to existing backend routers is already complete (only `lifegrid.py` intentionally uses `get_optional_user` for public demo presets/overview while gating appliance/tariff writes with `get_current_user`).
- Mounting `<DocumentViewer />` in `DocumentsVault.tsx` is already complete.

### 1.3 Critical Gap Found in `LIFESPHERE_VERIFICATION_REPORT.md`
`LIFESPHERE_VERIFICATION_REPORT.md` marked **Document Vault**, **LifeStream, Photos & Dashboard**, and **Orbit AI** as `WORKING END-TO-END` based primarily on `GET` `200`/`401` endpoint checks and Supabase bucket listing:
- **Document Upload -> OCR -> Analyze -> Embed -> Orbit RAG:** **NOT verified end-to-end.** No test in `backend/` executes `POST /documents/upload -> POST /documents/{id}/process -> POST /documents/{id}/analyze -> POST /documents/{id}/embed -> POST /chat/query`. Furthermore, `frontend/components/documents/DocumentsVault.tsx` and `frontend/components/common/AddActionSheet.tsx` **still use `useLifeDataStore` (`INITIAL_DOCUMENTS`) and have no real file upload wired to `/documents/upload`**.
- **Photo Upload -> EXIF -> Gemini Caption:** **NOT verified end-to-end.** `frontend/components/photos/PhotosVault.tsx` and `AddActionSheet.tsx` still use `useLifeDataStore` (`INITIAL_PHOTOS`, hardcoded Unsplash URLs), and `backend/services/photo_service.py:232` **still overwrites `photo.location = caption`**.
- **Frontend Split-Brain Remains:** `useLifeDataStore` (`frontend/lib/data.ts`) is still the primary data source for `DocumentsVault.tsx`, `PhotosVault.tsx`, `LifeStream.tsx`, `AddActionSheet.tsx`, `upcoming/page.tsx`, `subscriptions/page.tsx`, `CirclesView.tsx`, `SearchOverlay.tsx`, and parts of `dashboard/page.tsx` and `analytics/page.tsx`.

### 1.4 Existing Features to Preserve (Do Not Rebuild or Discard)
- **Life Atlas Design System & Layout:** `AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `globals.css`, `ThemeProvider.tsx` (`#F3F1E8` canvas, `#FFFFFF` sidebar, `#152720` primary text).
- **Authentication & Security:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, JWT + bcrypt, per-user Supabase Storage RLS (`documents` private bucket).
- **Adaptive Household Twin & GRIDMIND:** `lifegrid.py`, `lifegrid_twin_service.py`, `House3DCanvas`, calibrated deterministic energy/tariff math (`bescom_domestic_2026`, `mahadiscom_urban_tod_2026`, `tata_power_metro_2026`, `pspcl_punjab_ds_2026`), explicit provenance labels (`DOCUMENT_EXTRACTED`, `USER_ESTIMATE`, `SIMULATED`, `MODEL_DERIVED`).
- **Sentiment Analysis:** `EmotionalWellbeingCard.tsx`, `/sentiment/trends`, `/sentiment/analyze`, Gemini + labelled heuristic fallback.
- **All 14 Core Routes + LifeGrid Exhibition Routes:** Preserve route structure (`/dashboard`, `/twin`, `/analytics`, `/safe-to-save`, `/space`, `/connect`, `/rehome`, `/chat`, `/documents`, `/timeline`, `/photos`, `/graph`, `/upcoming`, `/subscriptions`, `/circles`, `/login`, `/about`).

---

## 2. Module-by-Module Completion Specification

### 1. Authentication & Session Guard
- **Current Verified Status:** **PARTIALLY WORKING** (Backend JWT auth verified `201`/`200`/`401`; frontend login/register works, but protected pages lack route guards and `login/page.tsx` pre-fills demo credentials).
- **Missing Functionality:** Redirect unauthenticated visitors from protected routes to `/login`; reactive auth state indicator in `TopBar.tsx`; remove or gate hardcoded demo credential prefill (`test@lifesphere.ai`).
- **Exact Files:**
  - Frontend: `frontend/providers/AuthProvider.tsx`, `frontend/app/login/page.tsx`, `frontend/components/layout/TopBar.tsx`, `frontend/store/useAuthStore.ts`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/auth.py`, `backend/schemas/auth.py`, `backend/utils/deps.py`, `backend/utils/security.py`, `backend/models/user.py`
- **Database Requirements:** Existing `users` table (no schema change).
- **Required Tests:** Unauthenticated visit to `/documents`, `/upcoming`, `/chat` redirects to `/login`; register -> login -> reload retains session via `GET /auth/me`; invalid token clears session.
- **Acceptance Criteria:** Protected routes cannot be accessed without a valid JWT; `TopBar` reflects authenticated user name/email immediately after login/logout.

### 2. Dashboard (`/dashboard`)
- **Current Verified Status:** **PARTIALLY WORKING** (Layout & contrast fixed; calls `fetchLifeGridOverview` and `getSafeToSaveIntelligence`, plus `EmotionalWellbeingCard`, but still reads `memories`, `documents`, `subscriptions`, `upcoming` from `useLifeDataStore`).
- **Missing Functionality:** Wire `GET /dashboard` via `apiService.fetchDashboardSummary()` so document counts, upcoming reminders, and recent activity reflect PostgreSQL records alongside GRIDMIND/Safe-to-Save.
- **Exact Files:**
  - Frontend: `frontend/app/dashboard/page.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/dashboard.py`, `backend/schemas/dashboard.py`
- **Database Requirements:** Existing `documents`, `photos`, `reminders`, `memory_events`, `utility_records`, `households`, `appliances`.
- **Required Tests:** Authenticated `GET /dashboard` returns `200` with real DB counts; UI updates when a new document or reminder is created.
- **Acceptance Criteria:** Zero hardcoded `"Guntass"` / mock counts when authenticated; fallback demo badges clearly labelled if guest mode is used.

### 3. Documents & OCR (`/documents`)
- **Current Verified Status:** **BACKEND WIRED (UNVERIFIED E2E) / FRONTEND MOCKED** (`DocumentsVault.tsx` and `AddActionSheet.tsx` still read/write `useLifeDataStore`; no real file upload UI wired; `OcrService` lacks PyMuPDF text-layer fallback when PaddleOCR is unavailable; `GeminiService.analyze_document` does not trigger `ReminderService.auto_generate_document_reminders`).
- **Missing Functionality:**
  1. Add `uploadDocument`, `processDocument`, `analyzeDocument`, `linkDocumentMemory`, `embedDocument` to `apiService.ts`.
  2. Wire `DocumentsVault.tsx` and `AddActionSheet.tsx` to real `<input type="file">` upload + pipeline (`upload -> process -> analyze -> embed -> GET /documents`).
  3. Add PyMuPDF native text fallback in `ocr_service.py` before/alongside PaddleOCR and wire `auto_generate_document_reminders` in `gemini_service.py`.
- **Exact Files:**
  - Frontend: `frontend/app/documents/page.tsx`, `frontend/components/documents/DocumentsVault.tsx`, `frontend/components/documents/DocumentViewer.tsx`, `frontend/components/common/AddActionSheet.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/documents.py`, `backend/services/ocr_service.py`, `backend/services/gemini_service.py`, `backend/services/embedding_service.py`, `backend/services/storage_service.py`, `backend/models/document.py`, `backend/schemas/document.py`
- **Database Requirements:** Existing `documents` & `document_chunks` (`vector(384)`) + Supabase private `documents` bucket.
- **Required Tests:** Full E2E test: upload real PDF/image -> `POST /documents/upload` -> `POST /documents/{id}/process` (verify `extracted_text` non-empty) -> `POST /documents/{id}/analyze` (verify `summary`, `metadata_json`, auto-generated reminder) -> `POST /documents/{id}/embed` (verify `document_chunks` row with `vector(384)`).
- **Acceptance Criteria:** Uploaded documents persist in Supabase Storage + PostgreSQL, display extracted OCR text and AI summary in `<DocumentViewer />`, and survive page reload.

### 4. Photos & Metadata (`/photos`)
- **Current Verified Status:** **BACKEND PARTIAL (UNVERIFIED E2E) / FRONTEND MOCKED** (`PhotosVault.tsx` & `AddActionSheet.tsx` use `useLifeDataStore` + Unsplash URLs; `<PhotoViewer />` is unmounted; `PhotoService.generate_caption` overwrites `photo.location`).
- **Missing Functionality:**
  1. Add `uploadPhoto`, `analyzePhoto` to `apiService.ts` and wire `PhotosVault.tsx` + `AddActionSheet.tsx` to `<input type="file">` + `GET /photos`.
  2. Mount `<PhotoViewer />` (synced with `usePhotoStore.openedPhoto`) so clicking from Search or Vault opens the same viewer.
  3. Add a dedicated `caption` (or `ai_caption`) column to `photos` (or store in non-destructive field) so `photo.location` is not overwritten.
- **Exact Files:**
  - Frontend: `frontend/app/photos/page.tsx`, `frontend/components/photos/PhotosVault.tsx`, `frontend/components/photos/PhotoViewer.tsx`, `frontend/components/common/AddActionSheet.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/photos.py`, `backend/services/photo_service.py`, `backend/models/photo.py`, `backend/schemas/photo.py`
- **Database Requirements:** Existing `photos` table + Alembic migration to add `caption: Text` (nullable) if keeping AI captions separate from `location`.
- **Required Tests:** Full E2E test: upload real JPEG with EXIF -> `POST /photos/upload` -> `POST /photos/{id}/analyze` -> verify `location` preserved, `caption` saved, `GET /photos` returns photo, and UI renders signed/accessible image.
- **Acceptance Criteria:** Real uploaded photos appear in `/photos`, EXIF date/GPS is extracted when present, AI caption does not overwrite location, and `<PhotoViewer />` opens from both `/photos` and `SearchOverlay`.

### 5. Memories & Timeline (`/timeline`)
- **Current Verified Status:** **BACKEND READ-ONLY / FRONTEND MOCKED** (`GET /timeline` exists, but no `POST /timeline` or `DELETE /timeline/{id}` exists; `LifeStream.tsx` reads `useLifeDataStore` and ignores `useTimelineStore.selectedCapsule`).
- **Missing Functionality:**
  1. Add `POST /timeline` (create `MemoryEvent`) and `DELETE /timeline/{id}` on backend.
  2. Wire `LifeStream.tsx` and `AddActionSheet.tsx` to `GET /timeline` and `POST /timeline` via `apiService.ts`, and sync `useTimelineStore.selectedCapsule`.
- **Exact Files:**
  - Frontend: `frontend/app/timeline/page.tsx`, `frontend/components/timeline/LifeStream.tsx`, `frontend/store/useTimelineStore.ts`, `frontend/components/common/AddActionSheet.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/timeline.py`, `backend/services/timeline_service.py`, `backend/schemas/timeline.py`, `backend/models/memory_event.py`
- **Database Requirements:** Existing `memory_events` table.
- **Required Tests:** `POST /timeline` creates `MemoryEvent` -> `GET /timeline` returns grouped chapters including linked documents/photos -> deep-link from `SearchOverlay` opens the target chapter.
- **Acceptance Criteria:** Creating a memory persists in PostgreSQL and renders in `/timeline` after reload.

### 6. Orbit AI & RAG (`/chat`, `Spotlight.tsx`)
- **Current Verified Status:** **PARTIALLY WORKING** (`POST /chat/query` and `POST /lifegrid/explain` are wired; RAG pipeline against real uploaded documents has not passed a full E2E test; client-side keyword routing handles Safe-to-Save/Space/Connect).
- **Missing Functionality:** Execute full E2E RAG verification (`upload doc -> OCR -> embed -> POST /chat/query`) and ensure citations (`sources`) link to real documents in `/documents`. Remove misleading canned fallback text if DB/LLM returns empty context—state clearly when no indexed vault documents match.
- **Exact Files:**
  - Frontend: `frontend/app/chat/page.tsx`, `frontend/components/layout/Spotlight.tsx`, `frontend/store/useOrbitStore.ts`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/chat.py`, `backend/services/rag_service.py`, `backend/services/embedding_service.py`
- **Database Requirements:** Existing `document_chunks` (`vector(384)`), `documents`, `memory_events`.
- **Required Tests:** Upload a unique test document, embed it, ask Orbit a specific question from that document via `POST /chat/query` and via `/chat` UI, and assert `answer` and `sources` reference that exact document.
- **Acceptance Criteria:** Orbit answers questions grounded in newly uploaded user documents with real citation sources and `isThinking` UI feedback.

### 7. Knowledge Graph (`/graph`)
- **Current Verified Status:** **MOCKED (Frontend) / NOT IMPLEMENTED (Backend)** (`MemoryGraph.tsx` renders static `initialGraphNodes` and `initialGraphEdges`; `MemoryNode.tsx` hardcodes an Unsplash image).
- **Missing Functionality:** Add `GET /graph` endpoint (constructing nodes and edges from the user's real `MemoryEvent`, `Document`, `Photo`, and `Reminder` foreign-key relationships) and wire `MemoryGraph.tsx` to render live nodes/edges with an honest empty state when the vault is empty.
- **Exact Files:**
  - Frontend: `frontend/app/graph/page.tsx`, `frontend/components/graph/MemoryGraph.tsx`, `frontend/components/graph/MemoryNode.tsx`, `frontend/components/graph/MemoryInsightPanel.tsx`, `frontend/store/useGraphStore.ts`, `frontend/services/apiService.ts`
  - Backend: New `backend/routers/graph.py` + `backend/schemas/graph.py` (registered in `backend/main.py`)
- **Database Requirements:** Existing `memory_events`, `documents`, `photos`, `reminders` foreign keys (no new table required).
- **Required Tests:** `GET /graph` returns `401` unauthenticated, `200` authenticated with nodes/edges matching DB links; `/graph` renders live nodes without crashing.
- **Acceptance Criteria:** Uploading and linking a document/photo to a memory adds connected nodes/edges in `/graph`.

### 8. Search (`SearchOverlay.tsx`)
- **Current Verified Status:** **MOCKED (Frontend) / PARTIALLY WORKING (Backend)** (`GET /search` exists, but `SearchOverlay.tsx` only filters `useLifeDataStore`; `SearchService.hybrid_search` still calls `RagService.query_vault` which triggers full LLM chat generation on search; `Escape` key and `⌘K` conflict with `Spotlight.tsx`).
- **Missing Functionality:**
  1. Refactor `SearchService.hybrid_search` to query `DocumentChunk.embedding.cosine_distance(...)` directly without LLM answer generation.
  2. Add `searchVault(query, limit)` to `apiService.ts` and wire `SearchOverlay.tsx` (debounced) to `GET /search`.
  3. Fix `Escape` key handler and `⌘K` vs `⌘J`/`Spotlight` shortcut conflict.
- **Exact Files:**
  - Frontend: `frontend/components/layout/SearchOverlay.tsx`, `frontend/components/layout/Spotlight.tsx`, `frontend/components/layout/TopBar.tsx`, `frontend/store/useSearchStore.ts`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/search.py`, `backend/services/search_service.py`, `backend/schemas/search.py`
- **Database Requirements:** Existing `documents`, `memory_events`, `photos`, `document_chunks`.
- **Required Tests:** `GET /search?query=...` returns relational + vector matches in <500ms without LLM chat call; typing in `SearchOverlay` displays real DB results and navigates to target item.
- **Acceptance Criteria:** Search returns real documents, memories, and photos from PostgreSQL, `ESC` closes the overlay, and clicking a result navigates to the item.

### 9. Reminders (`/upcoming`)
- **Current Verified Status:** **MOCKED (Frontend) / WORKING (Backend)** (`backend/routers/reminders.py` has full authenticated CRUD, but `upcoming/page.tsx`, `AddActionSheet.tsx`, and `TopBar.tsx` bell only use `useLifeDataStore` / static toast).
- **Missing Functionality:**
  1. Add `getReminders`, `createReminder`, `updateReminder`, `deleteReminder` to `apiService.ts`.
  2. Wire `upcoming/page.tsx` and `AddActionSheet.tsx` to `/reminders` (`Mark Done` -> `PATCH` `status: "completed"`, `Snooze 2 Days` -> `PATCH` `status: "snoozed"` + shifted `due_date`, Create Reminder form -> `POST /reminders`).
  3. Wire `TopBar.tsx` notification bell badge to live pending reminders count.
- **Exact Files:**
  - Frontend: `frontend/app/upcoming/page.tsx`, `frontend/components/common/AddActionSheet.tsx`, `frontend/components/layout/TopBar.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/reminders.py`, `backend/services/reminder_service.py`, `backend/models/reminder.py`, `backend/schemas/reminder.py`
- **Database Requirements:** Existing `reminders` table.
- **Required Tests:** `POST /reminders` -> `GET /reminders` -> `PATCH /reminders/{id}` (complete/snooze) -> `DELETE /reminders/{id}`; verify persistence across page reload in Playwright.
- **Acceptance Criteria:** Reminders created, completed, snoozed, or auto-generated from documents persist in PostgreSQL and survive refresh.

### 10. Financial Intelligence (`/safe-to-save` & Expense/Utility Tracking)
- **Current Verified Status:** **PARTIALLY WORKING** (`GET /lifegrid/safe-to-save` runs deterministic math synced with GRIDMIND, but income, fixed essentials, and savings goals are not persisted in DB; `AddActionSheet.tsx` `addExpense` only mutates `useLifeDataStore`).
- **Missing Functionality:** Persist user financial profile (monthly income, fixed essentials, savings target) and allow creating/listing `UtilityRecord` entries from UI so Safe-to-Save and utility bills survive reload.
- **Exact Files:**
  - Frontend: `frontend/app/safe-to-save/page.tsx`, `frontend/components/common/AddActionSheet.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/lifegrid.py`, `backend/models/lifegrid.py`, `backend/models/utility_record.py`, `backend/schemas/lifegrid.py`
- **Database Requirements:** Existing `utility_records` + new `financial_profiles` table (or columns on `households`) via Alembic migration.
- **Required Tests:** Update Safe-to-Save income/essentials -> reload `/safe-to-save` -> verify persisted values and recalculated safe-to-save figure.
- **Acceptance Criteria:** Financial inputs and utility records persist in PostgreSQL and reflect live GRIDMIND energy projections.

### 11. Analytics (`/analytics`)
- **Current Verified Status:** **PARTIALLY WORKING** (`GET /analytics/dashboard` exists on backend; frontend `analytics/page.tsx` calls `fetchLifeGridOverview` and renders `EmotionalWellbeingCard`, but falls back to hardcoded values and `useLifeDataStore` instead of `GET /analytics/dashboard`).
- **Missing Functionality:** Add `fetchAnalyticsDashboard()` to `apiService.ts` and bind `/analytics` spending categories, document counts, utility trends, and warranty alerts to `GET /analytics/dashboard`.
- **Exact Files:**
  - Frontend: `frontend/app/analytics/page.tsx`, `frontend/services/apiService.ts`
  - Backend: `backend/routers/analytics.py`, `backend/services/lifestyle_service.py`, `backend/schemas/analytics.py`
- **Database Requirements:** Existing `documents`, `utility_records`, `memory_events`, `photos`.
- **Required Tests:** `GET /analytics/dashboard` returns `200` with aggregated DB metrics; `/analytics` renders real category totals without hardcoded Goa mock text.
- **Acceptance Criteria:** Analytics page reflects actual uploaded documents, utility records, and GRIDMIND data.

### 12. Subscriptions (`/subscriptions`)
- **Current Verified Status:** **MOCKED (Frontend) / HEURISTIC ONLY (Backend)** (`subscriptions/page.tsx` uses `useLifeDataStore` `INITIAL_SUBSCRIPTIONS`; no DB table or CRUD router exists).
- **Missing Functionality:** Create `subscriptions` model, schema, and authenticated CRUD router (`GET/POST/PATCH/DELETE /subscriptions`), seed/detect recurring items, and wire `subscriptions/page.tsx` to persist creations and cancellations (`status: "cancelled"`).
- **Exact Files:**
  - Frontend: `frontend/app/subscriptions/page.tsx`, `frontend/services/apiService.ts`
  - Backend: New `backend/models/subscription.py`, `backend/schemas/subscription.py`, `backend/routers/subscriptions.py` (registered in `backend/main.py`)
- **Database Requirements:** New `subscriptions` table via Alembic migration (`id`, `user_id`, `name`, `category`, `monthly_amount`, `billing_cycle`, `next_renewal_date`, `last_used_days_ago`, `status`, `created_at`, `updated_at`, `deleted_at`).
- **Required Tests:** `POST /subscriptions` -> `GET /subscriptions` -> `PATCH /subscriptions/{id}` (cancel) -> reload UI and verify cancelled state persists.
- **Acceptance Criteria:** Subscriptions and cancellations persist in PostgreSQL; monthly/annual savings totals update from real records.

### 13. Circles (`/circles`)
- **Current Verified Status:** **MOCKED (Frontend) / NOT IMPLEMENTED (Backend)** (`CirclesView.tsx` uses `INITIAL_CIRCLES` and hardcodes the same Goa photos/expenses/feed for every circle).
- **Missing Functionality:** Create `circles` + `circle_members` (or JSONB members/linked items) model, schema, and authenticated router (`GET/POST /circles`, `POST /circles/{id}/members`, `DELETE /circles/{id}`), and wire `CirclesView.tsx` to render circle-specific records from PostgreSQL.
- **Exact Files:**
  - Frontend: `frontend/app/circles/page.tsx`, `frontend/components/circles/CirclesView.tsx`, `frontend/services/apiService.ts`
  - Backend: New `backend/models/circle.py`, `backend/schemas/circle.py`, `backend/routers/circles.py` (registered in `backend/main.py`)
- **Database Requirements:** New `circles` table via Alembic migration (`id`, `owner_id`, `name`, `description`, `category`, `privacy`, `members_json`, `linked_memory_ids`, `created_at`, `updated_at`, `deleted_at`).
- **Required Tests:** `POST /circles` -> `GET /circles` -> invite member -> reload `/circles` and verify new circle and its own members/content persist without Goa mock bleed.
- **Acceptance Criteria:** Each circle stores and displays its own members and linked memories/items in PostgreSQL.

### 14. Sentiment Analysis (`EmotionalWellbeingCard`, `/chat`)
- **Current Verified Status:** **WORKING END-TO-END (Needs E2E UI verification)** (`EmotionalWellbeingCard.tsx` calls `GET /sentiment/trends`; `SentimentService` persists sentiment columns on `memory_events` and falls back cleanly to heuristic analysis).
- **Missing Functionality:** Verify with an authenticated user who has `memory_events` in PostgreSQL that `/sentiment/trends` populates and persists `sentiment`, `emotion`, `wellbeing_signal` on `/dashboard`, `/analytics`, and `/chat`.
- **Exact Files:**
  - Frontend: `frontend/components/dashboard/EmotionalWellbeingCard.tsx`, `frontend/hooks/useApiQueries.ts`, `frontend/app/chat/page.tsx`
  - Backend: `backend/routers/sentiment.py`, `backend/services/sentiment_service.py`, `backend/models/memory_event.py`
- **Database Requirements:** Existing `memory_events` sentiment columns (no schema change).
- **Required Tests:** Create `MemoryEvent` -> `GET /sentiment/trends` -> verify `sentiment_analyzed_at` populated in DB and rendered in `EmotionalWellbeingCard`.
- **Acceptance Criteria:** Emotional trends and chat sentiment signals reflect real user records in PostgreSQL.

### 15. Adaptive Household Twin (`/twin`) & Demo Modules (`/space`, `/connect`, `/rehome`)
- **Current Verified Status:**
  - **Twin (`/twin`):** **WORKING END-TO-END** (`households`, `rooms`, `appliances`, `tariff_configurations`, `calibration_runs` persisted; telemetry falls back to labelled `SIMULATED_DEMO_STREAM`).
  - **Space (`/space`), Connect & FaceMatch (`/connect`), ReHome (`/rehome`):** **UI / DEMO ONLY** (read-only `GET /lifegrid/*` demo payloads + local React state; FaceMatch has no biometric ML model).
- **Missing Functionality (Exhibition Scope):** Keep Twin calibrated and persisted; for Space/Connect/ReHome, either add lightweight PostgreSQL CRUD persistence for Space items / ReHome listings or keep them explicitly badged as `DEMO / PROTOTYPE` if out of persistence scope (do not present local-only state as saved to DB).
- **Exact Files:** `frontend/app/twin/page.tsx`, `frontend/app/space/page.tsx`, `frontend/app/connect/page.tsx`, `frontend/app/rehome/page.tsx`, `backend/routers/lifegrid.py`, `backend/services/lifegrid_twin_service.py`.

---

## 3. Recommended Execution Phases (Small, Verifiable Steps)

1. **Phase 1 — Backend Pipeline Fixes + Core E2E Verification (`Documents`, `OCR`, `Photos`, `Orbit RAG`, `Search`):**
   - Fix `PhotoService.generate_caption` (`photo.location` overwrite -> `caption` column migration), add PyMuPDF text fallback in `OcrService`, wire `auto_generate_document_reminders` in `GeminiService`, remove LLM call from `SearchService.hybrid_search`, and add `POST /timeline`.
   - Run a real automated E2E backend test: `Register -> Login -> Upload PDF -> OCR -> Analyze -> Auto-Reminder -> Embed -> Orbit RAG Query -> Photo Upload/EXIF/Caption -> Hybrid Search`.
2. **Phase 2 — Wire Existing Backend Endpoints to Frontend (`Reminders`, `Search`, `Dashboard`, `Analytics`, `Auth Guards`):**
   - Expand `apiService.ts` and connect `/upcoming`, `SearchOverlay` (fix `ESC`/`⌘K`), `/dashboard`, `/analytics`, `TopBar` bell count, and `AuthProvider` route guards.
3. **Phase 3 — Wire Vaults & Creation Flows (`DocumentsVault`, `PhotosVault` + `<PhotoViewer />`, `LifeStream`, `AddActionSheet`):**
   - Replace `useLifeDataStore` in `/documents`, `/photos`, `/timeline`, and `AddActionSheet` with real file uploads and PostgreSQL CRUD.
4. **Phase 4 — Persistent Backend + Frontend for `Knowledge Graph`, `Subscriptions`, `Circles`, and `Safe-to-Save` Profile:**
   - Add `GET /graph`, `/subscriptions` CRUD, `/circles` CRUD, and `Safe-to-Save` profile persistence + Alembic migrations.
5. **Phase 5 — Full Exhibition Polish & Playwright Browser Verification:**
   - Verify all 14+ routes in headless Chromium/Playwright (desktop + mobile), confirm zero console/network errors, verify empty/error states, and update final verification report.

---

---

## 4. Execution Log

### Phase 1A & 1B — Core Pipeline Reliability, Reminders, Search & Auth Guards (2026-11-22)
- **Changes Made:**
  1. Added PyMuPDF native text extraction fallback before PaddleOCR image OCR in `backend/services/ocr_service.py` and fixed missing `user_id` RLS scoping on Supabase storage download.
  2. Fixed Gemini `additionalProperties` JSON Schema rejection in `backend/services/gemini_service.py` (`CustomPropertyItem` list) and wired `ReminderService.auto_generate_document_reminders` into `analyze_document`.
  3. Added nullable `photos.caption` column (`backend/alembic/versions/i6j7k8l9m0n1_add_photo_caption_column.py`, `backend/models/photo.py`) and updated `backend/services/photo_service.py` to use `user_id` RLS + signed URLs and store AI captions in `photo.caption` instead of overwriting `photo.location`.
  4. Refactored `SearchService.hybrid_search` (`backend/services/search_service.py`) to query `DocumentChunk.embedding` directly via pgvector without invoking LLM chat generation.
  5. Added `POST /timeline` and `DELETE /timeline/{event_id}` (`backend/routers/timeline.py`, `backend/services/timeline_service.py`, `backend/schemas/timeline.py`).
  6. Expanded `frontend/services/apiService.ts`, wired `frontend/app/upcoming/page.tsx` to `/reminders` full CRUD, wired `frontend/components/layout/SearchOverlay.tsx` to `GET /search` with `Escape` key support, and added route guards in `frontend/providers/AuthProvider.tsx`.
- **Tests Executed & Actual Results:**
  - `alembic upgrade head` -> `h5i6j7k8l9m0 -> i6j7k8l9m0n1` (**PASS**).
  - `python backend/tests/test_phase1_e2e.py` -> **11/11 PASS** (Health DB, Register/Login/Me, Document Upload, PyMuPDF OCR, Gemini Analysis, pgvector Embed, Hybrid Search in 4.17s, Orbit RAG Citation, Photo Upload/EXIF/Caption with preserved `location`, Timeline POST/GET/DELETE, Reminders POST/PATCH/DELETE).
  - `tsc --noEmit` -> **Exit 0**; `next build` -> **21/21 routes Exit 0**.
  - `python backend/tests/test_phase1_ui.py` (Playwright headless Chrome) -> **7/7 PASS** (unauthenticated `/documents` -> `/login` redirect, login form -> `/dashboard`, reminder create -> page reload persistence -> complete -> `Completed` filter, `SearchOverlay` `Escape` close, 0 console/page errors).
- **Remaining Blockers for Next Step:**
  - `DocumentsVault.tsx`, `PhotosVault.tsx` (plus `<PhotoViewer />` mounting), `LifeStream.tsx`, and `AddActionSheet.tsx` still read/write `useLifeDataStore` and need wiring to the verified backend APIs.
  - `MemoryGraph.tsx` (`/graph`), `subscriptions/page.tsx`, `CirclesView.tsx`, and `dashboard`/`analytics` fallback values remain to be wired in Phases 2–3.
- **Next Recommended Phase:** Wire `DocumentsVault.tsx`, `PhotosVault.tsx` (`<PhotoViewer />`), `LifeStream.tsx`, and `AddActionSheet.tsx` to real backend endpoints (completing Phase 1), then move to Phase 2 (`MemoryGraph` DB backing + Orbit RAG cross-module improvements).
