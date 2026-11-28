# LifeSphere — Full Project Recovery Audit Report

**Audit Date:** 2026-11-10  
**Audit Mode:** Strictly Read-Only (Zero code, dependency, or database modifications performed)  
**Scope:** Full-stack inspection of `frontend/` (Next.js 16 / React 19 / Zustand / TanStack Query), `backend/` (FastAPI / SQLAlchemy 2.0 / Pydantic v2 / Gemini `google-genai`), and PostgreSQL + `pgvector` / Supabase / Alembic migrations.

---

## 1. Current Architecture Map

### 1.1 High-Level Topology

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (Next.js App Router, :3000)                         │
│                                                                                        │
│  Pages (app/*) ──► Zustand Stores (store/*)                                            │
│     │                 ├─► useLifeDataStore (IN-MEMORY MOCK DATA from lib/data.ts)      │
│     │                 │     Used by: /dashboard, /documents, /photos, /timeline,       │
│     │                 │     /upcoming, /analytics, /subscriptions, /circles,           │
│     │                 │     SearchOverlay, AddActionSheet                              │
│     │                 ├─► useAuthStore ──────────────► apiService (/auth/*)            │
│     │                 ├─► useOrbitStore ─────────────► apiService (/chat/query)        │
│     │                 └─► UI Stores (useDocumentStore, usePhotoStore, useGraphStore,   │
│     │                       useTimelineStore, useSearchStore, useNotificationStore)    │
│     │                                                                                  │
│     └─► EmotionalWellbeingCard ──► useSentimentTrendsQuery ──► apiService (/sentiment) │
└───────────────────────────────────────────────┬────────────────────────────────────────┘
                                                │ HTTP / JSON (NEXT_PUBLIC_API_URL=:8000)
                                                │ Only 5 of 10 apiService methods called!
                                                ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              BACKEND (FastAPI, :8000)                                  │
│                                                                                        │
│  main.py (CORSMiddleware, /health, /health/db)                                         │
│   ├─► /auth       (routers/auth.py)       ──► JWT (HS256, PyJWT) + bcrypt              │
│   ├─► /sentiment  (routers/sentiment.py)  ──► SentimentService (Gemini + heuristic)    │
│   ├─► /chat       (routers/chat.py)       ──► RagService (Sentiment + pgvector + LLM)  │
│   ├─► /documents  (routers/documents.py)  ──► StorageService + OcrService +            │
│   │                                           GeminiService + MemoryEventService +     │
│   │                                           EmbeddingService                         │
│   ├─► /photos     (routers/photos.py)     ──► PhotoService (PIL EXIF + Storage + LLM)  │
│   ├─► /timeline   (routers/timeline.py)   ──► TimelineService                          │
│   ├─► /reminders  (routers/reminders.py)  ──► ReminderService                          │
│   ├─► /search     (routers/search.py)     ──► SearchService (SQL ILIKE + RagService)   │
│   ├─► /analytics  (routers/analytics.py)  ──► LifestyleService                         │
│   └─► /dashboard  (routers/dashboard.py)  ──► Aggregates Docs/Photos/Reminders/etc.    │
└───────────────┬───────────────────────────────────────────────┬────────────────────────┘
                │ SQLAlchemy 2.0 (psycopg2)                     │ REST / SDK
                ▼                                               ▼
┌───────────────────────────────────────────┐   ┌────────────────────────────────────────┐
│   SUPABASE POSTGRESQL + PGVECTOR (:5432)  │   │  EXTERNAL SERVICES                     │
│   Host: db.rmoquozpvjjpnsixdphr.supabase.co│   │  • Google Gemini API (google-genai)    │
│   STATUS: UNREACHABLE (DNS NXDOMAIN)      │   │    - gemini-2.5-flash                  │
│   Tables (7): users, documents,           │   │    - gemini-embedding-001 (384-dim)    │
│   document_chunks, memory_events, photos, │   │  • Supabase Storage ("documents" bkt)  │
│   reminders, utility_records              │   │    Host: rmoquozpvjjpnsixdphr... (FAIL)│
└───────────────────────────────────────────┘   └────────────────────────────────────────┘
```

### 1.2 Key Architectural Disconnections Discovered

1. **Split-Brain Frontend State:** Almost the entire frontend UI (`/dashboard`, `/documents`, `/photos`, `/timeline`, `/upcoming`, `/analytics`, `/subscriptions`, `/circles`, `SearchOverlay`, and `AddActionSheet`) reads and mutates `frontend/store/useLifeDataStore.ts`, which is seeded statically from `frontend/lib/data.ts` (Guntass Kaur's hardcoded mock dataset). Only **Authentication** (`/auth/*`), **Sentiment Trends** (`GET /sentiment/trends`), and **Orbit AI Chat** (`POST /chat/query`) ever contact the FastAPI backend.
2. **Dead Frontend API Hooks & Methods:** `apiService.fetchDocuments`, `apiService.fetchPhotos`, `apiService.fetchTimeline`, `apiService.fetchDashboardSummary`, and `apiService.analyzeSentiment` (`frontend/services/apiService.ts:56-101`), along with `useDocumentsQuery`, `usePhotosQuery`, and `useTimelineQuery` (`frontend/hooks/useApiQueries.ts:10-38`), are defined in code but **never imported or called anywhere**.
3. **Unreachable Supabase Host (`NXDOMAIN`):** Both `db.rmoquozpvjjpnsixdphr.supabase.co` (`DATABASE_URL`) and `rmoquozpvjjpnsixdphr.supabase.co` (`SUPABASE_URL`) fail DNS resolution (`[Errno 11001] getaddrinfo failed` / `Non-existent domain` on `8.8.8.8`), blocking every database and storage operation.
4. **Backend Runtime Crashes on Valid Data:** Even when the database is reachable, `GET /dashboard`, `GET /analytics/dashboard`, `GET /timeline`, and `GET /photos` crash with `500 Internal Server Error` due to `.value` being called on `String(50)` columns (`Document.document_type`, `UtilityRecord.utility_type`) and missing `updated_at` in `models/photo.py`.

---

## 2. Complete Module-by-Module Status

> **Classification Key:**
> * **WORKING** — Verified end-to-end (Note: **0 modules** are marked `WORKING` because the configured Supabase project domain currently fails DNS resolution, and even code-complete modules have security/integration defects documented below).
> * **PARTIALLY WORKING** — Real frontend + backend + DB integration code exists, but is degraded by the unreachable database, missing route guards, or runtime bugs.
> * **BROKEN** — Code paths exist in backend/frontend, but crash at runtime or fail due to broken contracts/unmounted components.
> * **MOCKED** — Primarily simulated or hardcoded in-memory on the frontend with no end-to-end persistence.
> * **NOT IMPLEMENTED** — Absent backend/database functionality.

---

### Module 1: Authentication
* **Classification:** **PARTIALLY WORKING** *(Code wired end-to-end, blocked by unreachable Supabase DB and missing route guards)*
* **Frontend Status:**
  * Login/Register UI in `frontend/app/login/page.tsx:1-173` calls `useAuthStore.login()` and `useAuthStore.register()` (`frontend/store/useAuthStore.ts:53-107`).
  * `AuthProvider` (`frontend/providers/AuthProvider.tsx:1-15`) calls `initAuth()` on mount, reading `localStorage.getItem('token')` and calling `GET /auth/me`.
  * **Bugs:**
    1. **Zero route protection:** No `middleware.ts` and no auth checks in `frontend/app/page.tsx:1-17` or any feature page. Unauthenticated visitors can browse every route in the app.
    2. **Non-reactive TopBar auth UI:** `frontend/components/layout/TopBar.tsx:147,162,166` calls `useAuthStore.getState().isAuthenticated` directly during render instead of subscribing via hook selector, so `TopBar` fails to re-render when `initAuth()` completes asynchronously.
    3. **Hardcoded demo credentials:** `frontend/app/login/page.tsx:15-16` initializes state with `'test@lifesphere.ai'` and `'Password123!'`.
* **Backend Status:**
  * `POST /auth/register`, `POST /auth/login`, and `GET /auth/me` in `backend/routers/auth.py:20-118`.
  * Uses custom `bcrypt` password hashing and `PyJWT` (`HS256`) in `backend/utils/security.py:1-60` and `backend/utils/deps.py:1-60`. Does **not** use Supabase Auth.
  * **Security Bug:** Only 4 of 20 backend endpoints actually depend on `get_current_user` (`/auth/me`, `/sentiment/analyze`, `/sentiment/trends`, `/chat/query`). All other 16 endpoints are completely unauthenticated!
* **Database Status:**
  * `User` model (`backend/models/user.py:16-78`, table `users`) aligns with migrations `b46a48f4e5da` and `d1e2f3a4b5c6` (`deleted_at`). Currently blocked by Supabase DNS `NXDOMAIN`.
* **API Integration Status:** Connected (`POST /auth/login`, `POST /auth/register`, `GET /auth/me` in `frontend/services/apiService.ts:21-54`).
* **Actual End-to-End Functionality:** When DB is reachable, register/login/session restore work and return a valid JWT, but the JWT is ignored by 16 backend endpoints and unauthenticated users are never redirected to `/login`.
* **Mock or Incomplete Sections:** Pre-filled demo credentials in `frontend/app/login/page.tsx:15-16`; unused `frontend/lib/supabase/client.ts:1-12`.
* **Exact Files Involved:**
  * `frontend/app/login/page.tsx`
  * `frontend/store/useAuthStore.ts`
  * `frontend/providers/AuthProvider.tsx`
  * `frontend/components/layout/TopBar.tsx`
  * `frontend/services/apiService.ts`
  * `backend/routers/auth.py`
  * `backend/utils/security.py`
  * `backend/utils/deps.py`
  * `backend/models/user.py`
  * `backend/schemas/auth.py`
* **Required Fixes:**
  1. Restore valid `DATABASE_URL` in `backend/.env`.
  2. Enforce `Depends(get_current_user)` across all protected backend routers (`documents`, `photos`, `timeline`, `reminders`, `search`, `analytics`, `dashboard`).
  3. Add client/middleware route guards on protected Next.js routes and subscribe `TopBar.tsx` reactively to `useAuthStore`.

---

### Module 2: Dashboard
* **Classification:** **BROKEN / MOCKED** *(Frontend is 95% hardcoded/mocked; backend endpoint crashes with `AttributeError`)*
* **Frontend Status:**
  * `frontend/app/dashboard/page.tsx:1-472` reads exclusively from mock `useLifeDataStore` (`upcoming`, `memories`, `documents`, line 20).
  * Only `<EmotionalWellbeingCard compact={false} />` (line 355) makes a real API call (`GET /sentiment/trends`).
  * `apiService.fetchDashboardSummary` (`frontend/services/apiService.ts:83-90`) is **never called**.
* **Backend Status:**
  * `GET /dashboard` (`backend/routers/dashboard.py:19-93`) is unauthenticated (`user_id: uuid.UUID = Query(...)`).
  * **Runtime Crash (`backend/routers/dashboard.py:39`):** Executes `category=doc.document_type.value`. Because `Document.document_type` is mapped as `String(50)` (`backend/models/document.py:41`), `doc.document_type` is a `str`, raising `AttributeError: 'str' object has no attribute 'value'` (HTTP 500) whenever the user has any documents. It also calls `TimelineService.get_timeline` and `LifestyleService.get_dashboard_analytics`, which crash with the exact same `.value` bug (`backend/services/timeline_service.py:84`, `backend/services/lifestyle_service.py:60,137`).
* **Database Status:** Reads `documents`, `photos`, `reminders`, `memory_events`, `utility_records`.
* **API Integration Status:** Disconnected (`apiService.fetchDashboardSummary` is dead code; response shape `DashboardOverviewResponse` in `backend/schemas/dashboard.py:21-29` does not match frontend `useLifeDataStore` shapes).
* **Actual End-to-End Functionality:** Renders static mock data for Guntass Kaur (`INITIAL_UPCOMING`, `INITIAL_MEMORIES`, `INITIAL_DOCUMENTS`) plus live sentiment card if logged in.Clicking "Open" on a document alert (`frontend/app/dashboard/page.tsx:51-56`) navigates to `/documents` and sets `openedDoc`, which fails to open any modal because `<DocumentViewer />` is unmounted.
* **Mock or Incomplete Sections:**
  * Hardcoded greeting `"Guntass"` (`frontend/app/dashboard/page.tsx:91`) and location `"Delhi, India"` (`line 86`).
  * Hardcoded featured memory subtitle `"4 Days by the Sea"` (`line 297`) and counts `"128 photos"`, `"3 people"`, `"5 places"`, `"2 documents"` (`lines 335-339`).
  * Hardcoded Orbit synthesis & Adobe CC narrative cards (`lines 436-438, 455-457`).
  * Hardcoded `search_suggestions` in `backend/routers/dashboard.py:91`.
* **Exact Files Involved:**
  * `frontend/app/dashboard/page.tsx`
  * `frontend/services/apiService.ts`
  * `backend/routers/dashboard.py`
  * `backend/schemas/dashboard.py`
* **Required Fixes:**
  1. Fix `doc.document_type.value` in `backend/routers/dashboard.py:39`, `backend/services/timeline_service.py:84`, and `backend/services/lifestyle_service.py:60,137`.
  2. Secure `GET /dashboard` with `Depends(get_current_user)` instead of query param `user_id`.
  3. Wire `frontend/app/dashboard/page.tsx` to `GET /dashboard` and `useAuthStore().user` instead of hardcoded `"Guntass"` and `useLifeDataStore`.

---

### Module 3: Documents and OCR
* **Classification:** **MOCKED (Frontend) / PARTIALLY WORKING (Backend)**
* **Frontend Status:**
  * `frontend/app/documents/page.tsx:1-27` and `frontend/components/documents/DocumentsVault.tsx:1-246` read exclusively from `useLifeDataStore().documents` (`INITIAL_DOCUMENTS` in `frontend/lib/data.ts:102-169`).
  * **Critical UI Bug:** Clicking any document card or "Inspect" button calls `setOpenedDoc(doc)` (`DocumentsVault.tsx:62-65, 134, 161, 187`), which updates `useDocumentStore.openedDoc`. However, `<DocumentViewer />` (`frontend/components/documents/DocumentViewer.tsx:1-174`) is **never mounted anywhere in the component tree**, so clicking a document does nothing!
  * **Fake Document Creation:** Adding a document in `frontend/components/common/AddActionSheet.tsx:146-167` has **no `<input type="file">`**; it creates an in-memory object with fake OCR text (`"Document: ${docTitle}. Category: ${docCategory}. Parsed by LifeSphere."`).
  * Unused dead components: `frontend/components/documents/DocumentViewer.tsx`, `frontend/components/documents/DocumentCard.tsx`, `frontend/components/dashboard/UploadPortal.tsx`, and `useDocumentsQuery` in `frontend/hooks/useApiQueries.ts:10-18`.
* **Backend Status:**
  * `backend/routers/documents.py:28-276` implements 6 endpoints:
    * `GET /documents?user_id=...`
    * `POST /documents/upload?user_id=...`
    * `POST /documents/{document_id}/process` (PaddleOCR + PyMuPDF in `backend/services/ocr_service.py:1-143`)
    * `POST /documents/{document_id}/analyze` (Gemini structured JSON analysis in `backend/services/gemini_service.py:61-177`)
    * `POST /documents/{document_id}/link-memory` (`backend/services/memory_event_service.py:16-195`)
    * `POST /documents/{document_id}/embed` (`backend/services/embedding_service.py:110-186`)
  * **Backend Bugs:**
    1. **Zero authentication/authorization:** None of the 6 endpoints use `get_current_user`.
    2. **Rogue user creation (`backend/routers/documents.py:73-84`):** `POST /documents/upload` automatically creates a dummy `User` (`full_name="Developer Tester"`) if the passed `user_id` does not exist!
    3. **Schema Nullability Crash (`backend/schemas/document.py:14-17` vs `backend/models/document.py:50-53`):** `DocumentResponse` requires non-null `storage_path: str`, `mime_type: str`, `file_size: int`, `checksum: str`, whereas the DB model allows `NULL` (and seeded rows in `seed_real_data.py:105-140` have `NULL`), causing `GET /documents` to throw a 500 `ValidationError` on seeded documents.
    4. **Commented-out OCR dependency (`backend/requirements.txt:9-11`):** `paddleocr` and `paddlepaddle` are commented out in `requirements.txt`.
    5. **Dead reminder auto-generation:** `ReminderService.auto_generate_document_reminders` (`backend/services/reminder_service.py:77-150`) is never called by `POST /documents/{document_id}/analyze`.
* **Database Status:** Table `documents` (`backend/models/document.py:16-112`) matches migrations `b46a48f4e5da` and `e2f3a4b5c6d7`. Blocked by unreachable Supabase DB and Supabase Storage (`rmoquozpvjjpnsixdphr.supabase.co`).
* **API Integration Status:** Completely disconnected. None of the 6 `/documents` endpoints are called by the frontend UI.
* **Actual End-to-End Functionality:** Frontend displays 5 static mock documents; clicking them does nothing; adding a document via `+ Add` fabricates an in-memory record that disappears on refresh.
* **Mock or Incomplete Sections:** `INITIAL_DOCUMENTS` (`lib/data.ts:102-169`), hardcoded proactive intelligence cards for `doc-passport` and `doc-electricity` (`DocumentsVault.tsx:48-49, 117-169`), fake OCR in `AddActionSheet.tsx:149-155`, `setTimeout` upload simulation in `UploadPortal.tsx:47-69`.
* **Exact Files Involved:**
  * `frontend/app/documents/page.tsx`
  * `frontend/components/documents/DocumentsVault.tsx`
  * `frontend/components/documents/DocumentViewer.tsx`
  * `frontend/components/documents/DocumentCard.tsx`
  * `frontend/components/common/AddActionSheet.tsx`
  * `frontend/hooks/useApiQueries.ts`
  * `frontend/services/apiService.ts`
  * `backend/routers/documents.py`
  * `backend/services/storage_service.py`
  * `backend/services/ocr_service.py`
  * `backend/services/gemini_service.py`
  * `backend/services/embedding_service.py`
  * `backend/models/document.py`
  * `backend/schemas/document.py`
* **Required Fixes:**
  1. Mount `<DocumentViewer />` inside `DocumentsVault.tsx` (or `app/documents/page.tsx`).
  2. Make `storage_path`, `mime_type`, `file_size`, `checksum` optional in `backend/schemas/document.py:14-17`.
  3. Enforce `Depends(get_current_user)` on all `/documents` endpoints and remove dummy user creation in `backend/routers/documents.py:73-84`.
  4. Connect `DocumentsVault.tsx` and `AddActionSheet.tsx` to `GET /documents` and `POST /documents/upload` → `process` → `analyze` → `link-memory` → `embed`.

---

### Module 4: Photos and Metadata
* **Classification:** **BROKEN (Backend) / MOCKED (Frontend)**
* **Frontend Status:**
  * `frontend/app/photos/page.tsx:1-33` and `frontend/components/photos/PhotosVault.tsx:1-201` read exclusively from `useLifeDataStore().photos` (`INITIAL_PHOTOS` in `frontend/lib/data.ts:171-266`).
  * `AddActionSheet.tsx:130-144` has **no file input** for photos; it hardcodes an Unsplash beach URL (`https://images.unsplash.com/photo-1507525428034-b723cf961d3e...`) and fake `iPhone 15 Pro` EXIF metadata.
  * `<PhotoViewer />` (`frontend/components/photos/PhotoViewer.tsx:1-234`) is never mounted anywhere; `PhotosVault.tsx` uses local `viewPhoto` state (`line 21`), which breaks opening photos from `SearchOverlay.tsx:130` (`setOpenedPhoto`).
* **Backend Status:**
  * `backend/routers/photos.py:15-99` defines `GET /photos`, `POST /photos/upload`, and `POST /photos/{id}/analyze` (`backend/services/photo_service.py:1-233`).
  * **Critical Backend Bugs:**
    1. **`GET /photos` crashes with HTTP 500 (`ValidationError`):** `PhotoResponse` (`backend/schemas/photo.py:24`) requires `updated_at: datetime.datetime` (and non-null `storage_path`, `mime_type`, `file_size`, `checksum` at lines 13–16), but `Photo` (`backend/models/photo.py:14-70`) **does not define `updated_at` at all**! Any non-empty `GET /photos` response crashes immediately.
    2. **AI caption overwrites `photo.location` (`backend/services/photo_service.py:225`):** `PhotoService.generate_caption` saves the generated visual description into `photo.location = caption`, overwriting the geographic location field because `Photo` has no `caption` column!
    3. **Missing dependency (`backend/requirements.txt`):** `from PIL import Image, ExifTags` is imported in `backend/services/photo_service.py:6`, but `Pillow` is not listed in `backend/requirements.txt`.
    4. **No authentication:** All 3 endpoints lack `get_current_user`.
* **Database Status:** Table `photos` has `updated_at` in migration `e2f3a4b5c6d7` (`line 36`) and storage/GPS columns in `g4h5i6j7k8l9`, but `models/photo.py` is out of sync with the migration (`updated_at` missing in ORM model) and `schemas/photo.py` expects `title`, `caption`, `metadata_json` which do not exist in the DB table.
* **API Integration Status:** Completely disconnected (`apiService.fetchPhotos` is never called).
* **Actual End-to-End Functionality:** Renders 5 static Unsplash photos from `lib/data.ts`; `GET /photos` on backend crashes if called.
* **Mock or Incomplete Sections:** `INITIAL_PHOTOS` (`lib/data.ts:171-266`); fake Unsplash URL and fake `iPhone 15 Pro` EXIF in `AddActionSheet.tsx:100-102, 134-141`.
* **Exact Files Involved:**
  * `frontend/app/photos/page.tsx`
  * `frontend/components/photos/PhotosVault.tsx`
  * `frontend/components/photos/PhotoViewer.tsx`
  * `frontend/components/common/AddActionSheet.tsx`
  * `backend/routers/photos.py`
  * `backend/services/photo_service.py`
  * `backend/models/photo.py`
  * `backend/schemas/photo.py`
* **Required Fixes:**
  1. Add `updated_at` to `backend/models/photo.py` and make `updated_at`, `storage_path`, `mime_type`, `file_size`, `checksum` optional in `backend/schemas/photo.py`.
  2. Stop overwriting `photo.location` with `caption` in `backend/services/photo_service.py:225`.
  3. Add `Depends(get_current_user)` to `backend/routers/photos.py` and connect `PhotosVault.tsx` + `AddActionSheet.tsx` to `/photos`.

---

### Module 5: Memories and Timeline
* **Classification:** **BROKEN (Backend) / MOCKED (Frontend)**
* **Frontend Status:**
  * `frontend/app/timeline/page.tsx:1-28` and `frontend/components/timeline/LifeStream.tsx:1-372` read exclusively from `useLifeDataStore().memories` (`INITIAL_MEMORIES` in `frontend/lib/data.ts:268-372`).
  * `apiService.fetchTimeline` (`frontend/services/apiService.ts:74-81`) and `useTimelineQuery` (`frontend/hooks/useApiQueries.ts:30-38`) are **never called**.
  * Clicking a memory result in `SearchOverlay.tsx:88, 160` sets `useTimelineStore.selectedCapsule`, which `LifeStream.tsx` ignores because `LifeStream.tsx:29` uses local `useState` (`selectedMemory`).
  * Creating a memory in `AddActionSheet.tsx:182-196` only appends to in-memory `useLifeDataStore` with hardcoded `date: 'Aug 2026'`, `confidenceScore: 99`, and an Unsplash photo URL.
* **Backend Status:**
  * `GET /timeline` (`backend/routers/timeline.py:14-31`) calls `TimelineService.get_timeline` (`backend/services/timeline_service.py:17-128`).
  * **Critical Runtime Crash (`backend/services/timeline_service.py:84`):** Evaluates `category=d.document_type.value` when building `TimelineDocumentSnippet` for linked documents. Because `d.document_type` is a `str`, any `MemoryEvent` with a linked `Document` causes `GET /timeline` to fail with `AttributeError: 'str' object has no attribute 'value'` (HTTP 500)!
  * **Missing CRUD Endpoints:** There are **no backend endpoints** (`POST /timeline` or `/memories`) to manually create, update, or delete a `MemoryEvent`. `MemoryEvent` records can only be created via document auto-linking (`POST /documents/{document_id}/link-memory`) or seed scripts.
* **Database Status:** Table `memory_events` (`backend/models/memory_event.py:15-95`) matches migrations `b46a48f4e5da`, `c8f1e2d3a4b5`, and `e2f3a4b5c6d7`.
* **API Integration Status:** Disconnected (`apiService.fetchTimeline` is dead code; response shape `TimelineResponse` `{ total_events, timeline_groups: [{ year, month, events }] }` in `backend/schemas/timeline.py:42-45` does not match `ConnectedMemory[]` expected by `LifeStream.tsx`).
* **Actual End-to-End Functionality:** Frontend displays 4 hardcoded memories; backend `GET /timeline` crashes when events have linked documents.
* **Mock or Incomplete Sections:** `INITIAL_MEMORIES` (`lib/data.ts:268-372`), hardcoded `"2026 LIFE ARCHIVE"` badge (`LifeStream.tsx:103`), fake memory creation in `AddActionSheet.tsx:182-196`.
* **Exact Files Involved:**
  * `frontend/app/timeline/page.tsx`
  * `frontend/components/timeline/LifeStream.tsx`
  * `frontend/store/useTimelineStore.ts`
  * `frontend/components/common/AddActionSheet.tsx`
  * `backend/routers/timeline.py`
  * `backend/services/timeline_service.py`
  * `backend/services/memory_event_service.py`
  * `backend/models/memory_event.py`
  * `backend/schemas/timeline.py`
* **Required Fixes:**
  1. Fix `d.document_type.value` in `backend/services/timeline_service.py:84`.
  2. Add `Depends(get_current_user)` to `GET /timeline` and add `POST /timeline` (or `/memories`) so users can create memory events from the UI.
  3. Connect `LifeStream.tsx` to `GET /timeline` and sync `useTimelineStore.selectedCapsule` so search deep-linking works.

---

### Module 6: Orbit AI
* **Classification:** **PARTIALLY WORKING** *(End-to-end API & RAG pipeline wired, but blocked by Supabase DNS failure and migration/model vector column mismatch)*
* **Frontend Status:**
  * `frontend/app/chat/page.tsx:1-189` and `frontend/components/layout/Spotlight.tsx:1-178` use `useOrbitStore` (`frontend/store/useOrbitStore.ts:1-126`).
  * `useOrbitStore.sendMessage` (`line 67`) calls `apiService.queryChat(text)` (`POST /chat/query`), renders `res.answer`, `res.sentiment_signal`, and `res.sources` citations (`app/chat/page.tsx:115-145`).
  * **Bugs:**
    1. No `isLoading` / thinking state in `useOrbitStore.ts` while `await apiService.queryChat(text)` is pending.
    2. Action cards (`useOrbitStore.ts:77-107`) are generated by client-side keyword matching (`command.includes('electricity')`, `'goa'`, `'passport'`, `'adobe'`) rather than backend intent data.
* **Backend Status:**
  * `POST /chat/query` (`backend/routers/chat.py:16-39`) enforces `Depends(get_current_user)` and calls `RagService.query_vault(user_id=current_user.id, query=payload.query, db=db)` (`backend/services/rag_service.py:21-191`).
  * **RAG & AI Bugs:**
    1. **Silent error swallowing (`backend/services/rag_service.py:53-55`):** If `EmbeddingService.generate_embeddings` or `DocumentChunk.embedding.cosine_distance` fails (e.g., due to vector column mismatch or API failure), it logs a warning and sets `results = []`.
    2. **Unfiltered MemoryEvent dump (`backend/services/rag_service.py:59-61, 94-101, 189`):** Queries `db.query(MemoryEvent).filter(MemoryEvent.user_id == user_id).limit(10).all()` **without `deleted_at == None` and without relevance filtering**, injecting up to 10 arbitrary memory events into every prompt and returning all their IDs in `memory_events`.
    3. **Misleading canned fallback strings (`backend/services/rag_service.py:107-120`):** When `context_blocks` is empty and Gemini is unavailable, returns hardcoded strings like `"Connected to your LifeSphere network, I can confirm your system is active..."`.
* **Database Status:**
  * **CRITICAL MIGRATION vs MODEL MISMATCH (`backend/alembic/versions/f3a4b5c6d7e8_create_document_chunks_table.py:28,44` vs `backend/models/document_chunk.py:36-39`):**
    * Migration `f3a4b5c6d7e8` creates `document_chunks.embedding` as `sa.Text()` and adds a separate column `embedding_vec vector(768)`.
    * However, `models/document_chunk.py:36` maps `embedding: Mapped[list[float]] = mapped_column(Vector(384), nullable=False)`, and `EmbeddingService` (`backend/services/embedding_service.py:15,123`) generates **384-dimensional** vectors via `gemini-embedding-001`.
* **API Integration Status:** Connected (`POST /chat/query` with Bearer JWT).
* **Actual End-to-End Functionality:** Works when DB + `GEMINI_API_KEY` are reachable and `document_chunks.embedding` is `vector(384)`, otherwise degrades to fallback error message.
* **Mock or Incomplete Sections:** Welcome message (`useOrbitStore.ts:37-44`), client-side keyword action cards (`useOrbitStore.ts:77-107`), canned fallback responses (`rag_service.py:107-120`).
* **Exact Files Involved:**
  * `frontend/app/chat/page.tsx`
  * `frontend/components/layout/Spotlight.tsx`
  * `frontend/store/useOrbitStore.ts`
  * `frontend/services/apiService.ts`
  * `backend/routers/chat.py`
  * `backend/services/rag_service.py`
  * `backend/services/embedding_service.py`
  * `backend/models/document_chunk.py`
  * `backend/alembic/versions/f3a4b5c6d7e8_create_document_chunks_table.py`
* **Required Fixes:**
  1. Verify/align `document_chunks.embedding` column type to `vector(384)` in PostgreSQL once DB is reachable.
  2. Filter `MemoryEvent.deleted_at == None` and filter memory events by relevance in `RagService.query_vault`.
  3. Add `isLoading` state to `useOrbitStore` and render a thinking indicator in `/chat` and `Spotlight`.

---

### Module 7: Knowledge Graph
* **Classification:** **MOCKED (Frontend) / NOT IMPLEMENTED (Backend)**
* **Frontend Status:**
  * `frontend/app/graph/page.tsx:1-28` and `frontend/components/graph/MemoryGraph.tsx:1-177` render a ReactFlow (`@xyflow/react`) canvas using **100% hardcoded static arrays** `initialGraphNodes` (`lines 28-42`) and `initialGraphEdges` (`lines 44-52`).
  * `MemoryNode.tsx:33` hardcodes a single Unsplash beach image URL for every `'photo'` node.
  * Does not even read from `useLifeDataStore` or any API service!
* **Backend Status:** **NOT IMPLEMENTED.** No router, service, or schema exists for graph nodes/edges.
* **Database Status:** Only foreign keys `Document.event_id -> MemoryEvent.id`, `Photo.event_id -> MemoryEvent.id`, and `Reminder.document_id -> Document.id` exist.
* **API Integration Status:** None (`0` endpoints).
* **Actual End-to-End Functionality:** Displays a static 10-node demo graph (`Goa Trip 2025`, `LG OLED TV`, `Netflix`, `Blood Test Report`).
* **Mock or Incomplete Sections:** `initialGraphNodes` and `initialGraphEdges` in `frontend/components/graph/MemoryGraph.tsx:28-52`; hardcoded photo URL in `frontend/components/graph/MemoryNode.tsx:33`.
* **Exact Files Involved:**
  * `frontend/app/graph/page.tsx`
  * `frontend/components/graph/MemoryGraph.tsx`
  * `frontend/components/graph/MemoryNode.tsx`
  * `frontend/components/graph/MemoryEdge.tsx`
  * `frontend/components/graph/MemoryInsightPanel.tsx`
  * `frontend/store/useGraphStore.ts`
* **Required Fixes:**
  1. Either build a backend graph aggregation endpoint (constructing nodes/edges from real `MemoryEvent`, `Document`, `Photo`, and `Reminder` relationships) or dynamically derive graph nodes/edges from fetched user vault data instead of `initialGraphNodes`.

---

### Module 8: Search
* **Classification:** **MOCKED (Frontend) / PARTIALLY WORKING (Backend)**
* **Frontend Status:**
  * `frontend/components/layout/SearchOverlay.tsx:1-304` searches in-memory `useLifeDataStore` arrays (`memories`, `documents`, `photos`, `expenses`, lines 20, 73–150). It **never calls the backend `GET /search` endpoint**.
  * **UI Bugs:**
    1. **Broken keyboard shortcut (`⌘K`):** `TopBar.tsx:77` and `Sidebar.tsx:157` show `<kbd>⌘K</kbd>` on the Search button, but `Spotlight.tsx:24-27` intercepts `Cmd+K` / `Ctrl+K` to open Orbit AI instead of `SearchOverlay`!
    2. **Broken `ESC` key:** `SearchOverlay.tsx:221` renders `<kbd>ESC</kbd>`, but has no `keydown` listener for `Escape`.
    3. **Broken result click navigation:** Clicking a document result sets `openedDoc` (`line 109`), clicking a photo result sets `openedPhoto` (`line 130`), and clicking a memory result sets `selectedCapsule` (`line 88`), none of which open their detail modals on `/documents`, `/photos`, or `/timeline`!
* **Backend Status:**
  * `GET /search` (`backend/routers/search.py:13-30`) calls `SearchService.hybrid_search` (`backend/services/search_service.py:14-121`).
  * **Backend Bugs:**
    1. Unauthenticated (`user_id: uuid.UUID = Query(...)`).
    2. **Severe Performance/Latency Bug (`backend/services/search_service.py:102-103`):** To perform vector search, `SearchService.hybrid_search` calls `RagService.query_vault(user_id=user_id, query=query_str, db=db, top_k=5)`, which executes **full Gemini sentiment analysis + query embedding + full Gemini LLM chat answer generation** on every search keystroke/request, then throws away the LLM answer and only reads `rag_response.get("sources", [])`!
* **Database Status:** Queries `documents`, `memory_events`, `photos`, `document_chunks`.
* **API Integration Status:** Disconnected (`GET /search` is not even defined in `frontend/services/apiService.ts`).
* **Actual End-to-End Functionality:** Filters hardcoded mock data in-memory; clicking results navigates to target pages without opening the selected item.
* **Mock or Incomplete Sections:** `recentSearches` in `frontend/store/useSearchStore.ts:17`; default suggestions in `SearchOverlay.tsx:153-186`.
* **Exact Files Involved:**
  * `frontend/components/layout/SearchOverlay.tsx`
  * `frontend/store/useSearchStore.ts`
  * `frontend/components/layout/TopBar.tsx`
  * `frontend/components/layout/Sidebar.tsx`
  * `frontend/components/layout/Spotlight.tsx`
  * `backend/routers/search.py`
  * `backend/services/search_service.py`
  * `backend/schemas/search.py`
* **Required Fixes:**
  1. Refactor `SearchService.hybrid_search` (`backend/services/search_service.py:102`) to run vector similarity search directly on `DocumentChunk` without invoking `RagService.query_vault`'s LLM generation.
  2. Secure `GET /search` with `Depends(get_current_user)`, add `search(query)` to `frontend/services/apiService.ts`, and wire `SearchOverlay.tsx` to it.
  3. Fix `Escape` listener, `⌘K` shortcut conflict, and detail modal mounting on target pages.

---

### Module 9: Reminders
* **Classification:** **MOCKED (Frontend) / PARTIALLY WORKING (Backend)**
* **Frontend Status:**
  * `frontend/app/upcoming/page.tsx:1-186` and `frontend/app/dashboard/page.tsx:116-245` read/mutate `useLifeDataStore().upcoming` (`INITIAL_UPCOMING` in `frontend/lib/data.ts:407-476`).
  * `markUpcomingDone`, `snoozeUpcoming`, and `addUpcomingItem` (`frontend/store/useLifeDataStore.ts:177-196`) only mutate in-memory state.
* **Backend Status:**
  * `backend/routers/reminders.py:15-73` implements `GET /reminders`, `POST /reminders`, `PATCH /reminders/{id}`, and `DELETE /reminders/{id}` via `ReminderService` (`backend/services/reminder_service.py:1-151`).
  * **Backend Bugs:**
    1. **Zero authentication & IDOR vulnerability:** None of the 4 endpoints use `get_current_user`. `PATCH /reminders/{id}` and `DELETE /reminders/{id}` do not even check `user_id`, allowing any caller to modify or delete any reminder by UUID.
    2. **Dead auto-reminder logic:** `ReminderService.auto_generate_document_reminders` (`backend/services/reminder_service.py:77-150`) is never called when documents are analyzed.
    3. **Model vs Migration mismatch:** Migration `e2f3a4b5c6d7` (`line 39`) added `deleted_at` to `reminders`, but `models/reminder.py` does not define `deleted_at`, and `ReminderService.delete_reminder` performs a hard `db.delete(reminder)`.
* **Database Status:** Table `reminders` (`backend/models/reminder.py:14-81`).
* **API Integration Status:** Completely disconnected (`apiService.ts` has no `/reminders` methods).
* **Actual End-to-End Functionality:** Frontend displays 5 hardcoded reminders; marking done, snoozing, or adding reminders resets on page refresh.
* **Mock or Incomplete Sections:** `INITIAL_UPCOMING` (`lib/data.ts:407-476`); hardcoded notification bell toast in `TopBar.tsx:107-112`.
* **Exact Files Involved:**
  * `frontend/app/upcoming/page.tsx`
  * `frontend/components/common/AddActionSheet.tsx`
  * `frontend/store/useLifeDataStore.ts`
  * `backend/routers/reminders.py`
  * `backend/services/reminder_service.py`
  * `backend/models/reminder.py`
  * `backend/schemas/reminder.py`
* **Required Fixes:**
  1. Secure all `/reminders` endpoints with `Depends(get_current_user)` and enforce `Reminder.user_id == current_user.id` on `PATCH` and `DELETE`.
  2. Call `ReminderService.auto_generate_document_reminders` inside `GeminiService.analyze_document` (`backend/services/gemini_service.py:173`).
  3. Add `/reminders` CRUD methods to `frontend/services/apiService.ts` and connect `/upcoming`, `/dashboard`, and `AddActionSheet.tsx`.

---

### Module 10: Financial Intelligence
* **Classification:** **MOCKED (Frontend) / BROKEN (Backend)**
* **Frontend Status:**
  * Expenses are stored in `INITIAL_EXPENSES` (`frontend/lib/data.ts:93-100`) and inside `INITIAL_MEMORIES[].expenses` in `useLifeDataStore`.
  * Adding an expense in `AddActionSheet.tsx:169-180` (`addExpense` in `useLifeDataStore.ts:137-159`) updates only in-memory state.
  * Spending breakdown in `frontend/app/analytics/page.tsx:71-89` is hardcoded JSX (`Goa Coastal Journey accounts for ₹18,400`, `₹8,200 Taj Hotel`, etc.).
* **Backend Status:**
  * No dedicated `/expenses` or `/utilities` router exists.
  * Financial metrics are computed inside `LifestyleService.get_dashboard_analytics` (`backend/services/lifestyle_service.py:23-204`) from `Document.metadata_json` (`total_amount`, `vendor`) and `UtilityRecord` (`backend/models/utility_record.py:14-68`).
  * **Runtime Crash (`backend/services/lifestyle_service.py:60, 137`):** Calls `doc.document_type.value` and `ur.utility_type.value` on `String(50)` columns, crashing with `AttributeError: 'str' object has no attribute 'value'`.
* **Database Status:** Table `utility_records` exists (`models/utility_record.py`), plus `documents.metadata_json`. No standalone `expenses` table exists.
* **API Integration Status:** Disconnected.
* **Actual End-to-End Functionality:** 100% static/in-memory mock data on frontend; backend analytics aggregation crashes when documents or utility records exist.
* **Mock or Incomplete Sections:** `INITIAL_EXPENSES` (`lib/data.ts:93-100`), hardcoded Goa spending breakdown in `frontend/app/analytics/page.tsx:76-85`.
* **Exact Files Involved:**
  * `frontend/app/analytics/page.tsx`
  * `frontend/components/common/AddActionSheet.tsx`
  * `frontend/store/useLifeDataStore.ts`
  * `backend/services/lifestyle_service.py`
  * `backend/models/utility_record.py`
  * `backend/schemas/analytics.py`
* **Required Fixes:**
  1. Fix `.value` crashes in `backend/services/lifestyle_service.py:60, 137`.
  2. Expose endpoints to create/list utility/expense records or connect `GET /analytics/dashboard` to `/analytics`.

---

### Module 11: Analytics
* **Classification:** **BROKEN (Backend) / MOCKED (Frontend, except Sentiment Card)**
* **Frontend Status:**
  * `frontend/app/analytics/page.tsx:1-154` computes its top 6 summary tiles (`Total Spend`, `Documents`, `Photos`, `Memories`, `Recurring / Mo`, `Active Alerts`, lines 12–64) from mock `useLifeDataStore`.
  * Renders `<EmotionalWellbeingCard compact={false} />` at line 68 (which calls `GET /sentiment/trends`).
  * All 4 insight panels below (`Spending Analysis`, `Subscription Intelligence`, `Document Alerts`, `Visual Archive`, lines 71–148) contain **hardcoded static text** (`Goa Coastal Journey accounts for ₹18,400`, `Adobe Creative Cloud has had no usage in 45 days`, `Your passport renewal is the only high-priority item with 18 days remaining`).
* **Backend Status:**
  * `GET /analytics/dashboard` (`backend/routers/analytics.py:13-29`) is unauthenticated and calls `LifestyleService.get_dashboard_analytics(user_id, db)`, which crashes at `backend/services/lifestyle_service.py:60` (`doc.document_type.value`) and `line 137` (`ur.utility_type.value`).
* **Database Status:** Reads `documents`, `utility_records`, `memory_events`, `photos`.
* **API Integration Status:** Disconnected (`GET /analytics/dashboard` is not even in `frontend/services/apiService.ts`).
* **Actual End-to-End Functionality:** Displays mock counts and static text alongside the live `EmotionalWellbeingCard`.
* **Mock or Incomplete Sections:** `frontend/app/analytics/page.tsx:12-64, 71-148`.
* **Exact Files Involved:**
  * `frontend/app/analytics/page.tsx`
  * `backend/routers/analytics.py`
  * `backend/services/lifestyle_service.py`
  * `backend/schemas/analytics.py`
* **Required Fixes:**
  1. Fix `.value` crashes in `backend/services/lifestyle_service.py:60, 137`.
  2. Secure `GET /analytics/dashboard` with `Depends(get_current_user)`, add it to `apiService.ts`, and bind `frontend/app/analytics/page.tsx` to real backend data.

---

### Module 12: Subscriptions
* **Classification:** **MOCKED (Frontend) / PARTIALLY WORKING (Backend Heuristic Only)**
* **Frontend Status:**
  * `frontend/app/subscriptions/page.tsx:1-164` reads `useLifeDataStore().subscriptions` (`INITIAL_SUBSCRIPTIONS`: Netflix ₹649, Spotify ₹179, Adobe CC ₹1,299 in `frontend/lib/data.ts:374-405`).
  * Clicking "Cancel Subscription" calls `cancelSubscription(id)` (`useLifeDataStore.ts:198-202`), which filters the item out of in-memory state until page refresh.
* **Backend Status:**
  * No dedicated `/subscriptions` router, model, or table exists.
  * `LifestyleService.get_dashboard_analytics` (`backend/services/lifestyle_service.py:150-183`) heuristically detects `recurring_payments` by grouping `Document` rows by `metadata_json.get("vendor")` where `count >= 2` (hardcoding `frequency_months=1`).
* **Database Status:** No `subscriptions` table exists in PostgreSQL/Alembic.
* **API Integration Status:** None (`0` endpoints in `apiService.ts`).
* **Actual End-to-End Functionality:** Purely in-memory mock list on `/subscriptions`.
* **Mock or Incomplete Sections:** `INITIAL_SUBSCRIPTIONS` (`lib/data.ts:374-405`), hardcoded Adobe Creative Cloud banner on `/dashboard` (`line 455`) and `/analytics` (`line 100`).
* **Exact Files Involved:**
  * `frontend/app/subscriptions/page.tsx`
  * `frontend/lib/data.ts`
  * `frontend/store/useLifeDataStore.ts`
  * `backend/services/lifestyle_service.py`
* **Required Fixes:**
  1. Either connect `/subscriptions` to `recurring_payments` from `GET /analytics/dashboard` or persist subscription state via backend endpoints.

---

### Module 13: Circles
* **Classification:** **MOCKED (Frontend) / NOT IMPLEMENTED (Backend)**
* **Frontend Status:**
  * `frontend/app/circles/page.tsx:1-5` renders `<CirclesView />` (`frontend/components/circles/CirclesView.tsx:1-394`), backed by `INITIAL_CIRCLES` in `frontend/store/useLifeDataStore.ts:28-72`.
  * **Severe Mock Distortion (`CirclesView.tsx:312-385`):** Regardless of which circle the user selects (`Family Vault`, `Goa Coastal Trip`, `College Archive`, or a newly created circle), the detail view **hardcodes the exact same 3 Goa beach photos (`lines 312-323`), the exact same 4 Goa trip expenses (`lines 343-356`), and the exact same 3 activity feed items (`lines 372-385`)**!
  * Creating a new circle (`CirclesView.tsx:35-52`) only appends to in-memory Zustand state with hardcoded members `Guntass (You)` and `Aman`.
* **Backend Status:** **NOT IMPLEMENTED.** Zero routers, services, schemas, or models exist for Circles.
* **Database Status:** **NOT IMPLEMENTED.** Zero tables exist for Circles.
* **API Integration Status:** None (`0` endpoints).
* **Actual End-to-End Functionality:** 100% static UI mockup.
* **Mock or Incomplete Sections:** `INITIAL_CIRCLES` (`useLifeDataStore.ts:28-72`) and the entire detail view in `CirclesView.tsx:230, 308, 312-385`.
* **Exact Files Involved:**
  * `frontend/app/circles/page.tsx`
  * `frontend/components/circles/CirclesView.tsx`
  * `frontend/store/useLifeDataStore.ts`
* **Required Fixes:**
  1. At minimum, scope circle detail content per circle in state or implement backend persistence if Circles is in scope for production recovery.

---

### Module 14: Sentiment Analysis
* **Classification:** **PARTIALLY WORKING** *(Best-implemented end-to-end feature in the codebase; currently blocked only by the unreachable Supabase DB)*
* **Frontend Status:**
  * `frontend/components/dashboard/EmotionalWellbeingCard.tsx:1-276` (rendered on `/dashboard` line 355 and `/analytics` line 68) uses `useSentimentTrendsQuery()` (`frontend/hooks/useApiQueries.ts:65-71`), which calls `apiService.fetchSentimentTrends()` (`GET /sentiment/trends`).
  * Properly implements loading skeleton (`lines 50-67`), backend connection error UI (`lines 70-91`), empty state (`lines 97-116`), and full sentiment/emotion/wellbeing visualizations (`lines 118-275`).
  * Orbit Chat (`frontend/app/chat/page.tsx:115-122`) also renders real-time `msg.sentiment_signal` badges returned from `POST /chat/query`.
  * Note: `apiService.analyzeSentiment` (`POST /sentiment/analyze`, `frontend/services/apiService.ts:92-101`) is defined on the frontend but never directly called by any component.
* **Backend Status:**
  * `POST /sentiment/analyze` and `GET /sentiment/trends` (`backend/routers/sentiment.py:21-80`) both enforce `Depends(get_current_user)`.
  * `SentimentService` (`backend/services/sentiment_service.py:1-271`) uses Gemini (`GEMINI_MODEL`) with structured output (`SentimentAnalysisResult`) and falls back gracefully to `_fallback_heuristic_analysis` (`is_ai_generated=False, source="heuristic"`).
  * `get_user_sentiment_trends` queries up to 15 `MemoryEvent` rows for `current_user.id` (`deleted_at == None`), lazily analyzes and persists sentiment for up to 5 unanalyzed events per request (`lines 150-185`), and computes distributions and insights.
* **Database Status:**
  * All 7 sentiment columns (`sentiment`, `emotion`, `confidence`, `intensity`, `wellbeing_signal`, `sentiment_analyzed_at`, `sentiment_source`) exist in `models/memory_event.py:48-57` and migration `c8f1e2d3a4b5_add_sentiment_fields_to_memory_events.py`. Blocked only by Supabase DNS `NXDOMAIN`.
* **API Integration Status:** Fully wired (`GET /sentiment/trends` with Bearer JWT).
* **Actual End-to-End Functionality:** Works end-to-end when the database is reachable and user is authenticated; currently renders its built-in `"Unable to load emotional insights"` error state when DB/auth is unavailable.
* **Mock or Incomplete Sections:** Heuristic word-list fallback in `backend/services/sentiment_service.py:18-71` (explicitly marked with `is_ai_generated=False, source="heuristic"`).
* **Exact Files Involved:**
  * `frontend/components/dashboard/EmotionalWellbeingCard.tsx`
  * `frontend/hooks/useApiQueries.ts`
  * `frontend/services/apiService.ts`
  * `backend/routers/sentiment.py`
  * `backend/services/sentiment_service.py`
  * `backend/schemas/sentiment.py`
  * `backend/models/memory_event.py`
  * `backend/alembic/versions/c8f1e2d3a4b5_add_sentiment_fields_to_memory_events.py`
* **Required Fixes:**
  1. Restore valid `DATABASE_URL` in `backend/.env` so `GET /sentiment/trends` can query `memory_events`.

---

## 3. Critical Blockers

1. **Unreachable Supabase Project Hostname (`NXDOMAIN`):**
   * `backend/.env` configures `DATABASE_URL` with host `db.rmoquozpvjjpnsixdphr.supabase.co:5432` and `SUPABASE_URL` with `https://rmoquozpvjjpnsixdphr.supabase.co`.
   * Both hostnames fail DNS resolution (`socket.getaddrinfo` `[Errno 11001]` and public DNS `8.8.8.8` `Non-existent domain` across both IPv4 `A` and IPv6 `AAAA` records).
   * **Impact:** 100% of database queries (`/auth/*`, `/sentiment/*`, `/chat/query`, `/documents/*`, `/photos/*`, `/timeline`, `/reminders/*`, `/search`, `/analytics/dashboard`, `/dashboard`, `/health/db`) and Supabase Storage uploads/downloads fail.
2. **Frontend Disconnected from Backend (In-Memory Mock Store Dominance):**
   * 11 out of 14 modules on the frontend read/write exclusively to `frontend/store/useLifeDataStore.ts` (seeded from `frontend/lib/data.ts`) and make **zero API calls**.
3. **Backend `.value` Crash on `String(50)` Columns (`HTTP 500`):**
   * `Document.document_type` (`backend/models/document.py:41`) and `UtilityRecord.utility_type` (`backend/models/utility_record.py:30`) are mapped as `String(50)`, returning plain Python `str` values.
   * Calling `.value` on them in `backend/routers/dashboard.py:39`, `backend/services/lifestyle_service.py:60, 137`, and `backend/services/timeline_service.py:84` crashes `GET /dashboard`, `GET /analytics/dashboard`, and `GET /timeline` with `AttributeError: 'str' object has no attribute 'value'`.
4. **Backend `GET /photos` Schema Crash (`HTTP 500`):**
   * `PhotoResponse` (`backend/schemas/photo.py:24`) requires `updated_at: datetime.datetime`, which does not exist on `Photo` (`backend/models/photo.py:14-70`), crashing `GET /photos` whenever a user has any photo.
5. **Unmounted `<DocumentViewer />` & `<PhotoViewer />` Modals:**
   * `<DocumentViewer />` (`frontend/components/documents/DocumentViewer.tsx`) is never mounted anywhere in the app, making it impossible to open or inspect any document on `/documents`, `/dashboard`, `/timeline`, or `SearchOverlay`.
6. **`document_chunks` Vector Column & Dimension Mismatch (`Text` / `vector(768)` vs `Vector(384)`):**
   * Alembic migration `f3a4b5c6d7e8` (`lines 28, 44`) defines `embedding` as `sa.Text()` and adds `embedding_vec vector(768)`, whereas `models/document_chunk.py:36` and `services/embedding_service.py:15` read/write `DocumentChunk.embedding` as `Vector(384)`.

---

## 4. Broken API Contracts

| Endpoint | Backend Contract | Frontend Contract / Usage | Contract Defect |
|---|---|---|---|
| `GET /documents` | Requires `?user_id=<UUID>` (`routers/documents.py:30`); returns `List[DocumentResponse]` (`id`, `title`, `document_type`, `file_url`, non-null `storage_path`, `mime_type`, `file_size`, `checksum`, `extracted_text`, `summary`, `metadata_json`, `processing_status`, `upload_date`, `created_at`, `updated_at`) | `apiService.fetchDocuments(userId?)` (`apiService.ts:56-63`, unused) expects `DocumentData[]` (`category`, `dateUploaded`, `ocrText`, `extractedFields`, `tags`, `linkedIds`) | 1. Field names/types completely mismatched (`document_type` vs `category`, `extracted_text` vs `ocrText`, `metadata_json` vs `extractedFields`).<br>2. Backend `DocumentResponse` crashes if `storage_path`/`mime_type`/`file_size`/`checksum` are `NULL` in DB. |
| `GET /photos` | Requires `?user_id=<UUID>` (`routers/photos.py:17`); returns `List[PhotoResponse]` | `apiService.fetchPhotos(userId?)` (`apiService.ts:65-72`, unused) expects `PhotoData[]` (`url`, `title`, `dateTaken`, `category`, `people`, `detectedObjects`, `exif`) | 1. Backend crashes with `ValidationError: Field required [updated_at]` (`schemas/photo.py:24` vs `models/photo.py`).<br>2. Response schema (`file_url`, `captured_date`) does not match frontend `PhotoData` (`url`, `dateTaken`, `exif`). |
| `GET /timeline` | Requires `?user_id=<UUID>` (`routers/timeline.py:16`); returns `TimelineResponse` (`{ total_events, timeline_groups: [{ year, month, events }] }`) | `apiService.fetchTimeline(userId?)` (`apiService.ts:74-81`, unused) types return as `Promise<MemoryCapsuleData[]>` (an array, not an object with `timeline_groups`!) | 1. Backend crashes at `timeline_service.py:84` (`d.document_type.value`).<br>2. Backend returns `{ total_events, timeline_groups }` object while `apiService.fetchTimeline` expects a flat array. |
| `GET /dashboard` | Requires `?user_id=<UUID>` (`routers/dashboard.py:21`); returns `DashboardOverviewResponse` | `apiService.fetchDashboardSummary(userId?)` (`apiService.ts:83-90`, unused) | 1. Backend crashes at `routers/dashboard.py:39` (`doc.document_type.value`).<br>2. If called without `userId`, `GET /dashboard` returns `422 Unprocessable Entity` because `user_id` is a required query param on the backend. |
| `GET /analytics/dashboard` | Requires `?user_id=<UUID>` (`routers/analytics.py:15`); returns `DashboardAnalyticsResponse` | Not in `apiService.ts` | Backend crashes at `lifestyle_service.py:60, 137` (`doc.document_type.value`, `ur.utility_type.value`). |
| `GET /reminders`, `POST /reminders`, `PATCH /reminders/{id}`, `DELETE /reminders/{id}` | Implemented in `routers/reminders.py:15-73` | Not in `apiService.ts` | Completely missing from `frontend/services/apiService.ts`. |
| `GET /search` | Requires `?user_id=<UUID>&query=<str>` (`routers/search.py:15`) | Not in `apiService.ts` | Completely missing from `frontend/services/apiService.ts`; backend redundantly invokes full LLM chat generation inside `SearchService.hybrid_search` (`search_service.py:102`). |

---

## 5. Database Connection and Schema Issues

1. **Database Connection (`backend/.env` & `backend/utils/database.py`):**
   * `DATABASE_URL` in `backend/.env` points to `db.rmoquozpvjjpnsixdphr.supabase.co:5432` (direct connection format).
   * DNS resolution fails with `NXDOMAIN` (`[Errno 11001] getaddrinfo failed`). Either the Supabase project was recreated under a new reference ID or requires the updated connection string from **Supabase Dashboard → Connect** (preferably the IPv4-compatible Session Pooler `aws-0-<region>.pooler.supabase.com:5432`).
2. **Alembic Migration vs ORM Model Discrepancies (`backend/alembic/versions/` vs `backend/models/`):**
   * **`document_chunks` (`f3a4b5c6d7e8_create_document_chunks_table.py` vs `models/document_chunk.py`):**
     * Migration creates `embedding` (`TEXT`) and `embedding_vec` (`vector(768)`).
     * ORM model `DocumentChunk` maps `embedding` as `Vector(384)` and has no `embedding_vec` attribute.
   * **`photos` (`e2f3a4b5c6d7` & `g4h5i6j7k8l9` vs `models/photo.py` & `schemas/photo.py`):**
     * Migration `e2f3a4b5c6d7` adds `updated_at` to `photos`, and `schemas/photo.py:24` requires `updated_at`, but `models/photo.py` omits `updated_at`.
     * `schemas/photo.py:9,21,22` defines `title`, `caption`, and `metadata_json`, none of which exist in `models/photo.py` or in any Alembic migration.
     * `services/photo_service.py:225` overwrites `photo.location` with the AI-generated caption.
   * **`reminders` (`e2f3a4b5c6d7` vs `models/reminder.py`):**
     * Migration `e2f3a4b5c6d7` (`line 39`) adds `deleted_at` to `reminders`, but `models/reminder.py` omits `deleted_at`.
   * **`utility_records` (`e2f3a4b5c6d7` vs `models/utility_record.py`):**
     * Migration `e2f3a4b5c6d7` (`line 47`) adds `deleted_at` to `utility_records`, but `models/utility_record.py` omits `deleted_at`.
   * **`memory_events` (`e2f3a4b5c6d7` vs `models/memory_event.py`):**
     * Migration `e2f3a4b5c6d7` (`line 20`) adds `updated_at` as `nullable=True` without a server default, whereas `models/memory_event.py:66` declares `nullable=False`.

---

## 6. Mock Data and Simulated Functionality Inventory

| # | File Path & Lines | Description of Mock Data / Simulated Functionality |
|---|---|---|
| 1 | `frontend/lib/data.ts:93-476` | Master mock dataset: `INITIAL_EXPENSES` (L93-100), `INITIAL_DOCUMENTS` (L102-169), `INITIAL_PHOTOS` (L171-266), `INITIAL_MEMORIES` (L268-372), `INITIAL_SUBSCRIPTIONS` (L374-405), `INITIAL_UPCOMING` (L407-476). |
| 2 | `frontend/store/useLifeDataStore.ts:28-72, 102-209` | `INITIAL_CIRCLES` (L28-72) and in-memory-only Zustand store initializing and mutating all app entities locally with `Date.now()` IDs. |
| 3 | `frontend/app/login/page.tsx:15-16, 34-37` | Pre-fills email/password state with `'test@lifesphere.ai'` and `'Password123!'`. |
| 4 | `frontend/app/dashboard/page.tsx:86, 91, 297, 335-339, 436-457` | Hardcodes `"Delhi, India"`, `"{greeting}, Guntass."`, `"4 Days by the Sea"`, `"128 photos / 3 people / 5 places / 2 documents"`, electricity/passport synthesis text, and Adobe Creative Cloud cancellation prompt. |
| 5 | `frontend/app/analytics/page.tsx:76-85, 100, 114-115, 130` | Hardcodes Goa trip spending breakdown (`₹18,400`), Adobe CC (`45 days`, `₹15,588/year`), Passport (`18 days remaining`), and photo location summary. |
| 6 | `frontend/components/documents/DocumentsVault.tsx:48-49, 117-169` | Hardcodes lookup for `doc-passport` and `doc-electricity` to render static "Proactive Document Intelligence" cards. |
| 7 | `frontend/components/graph/MemoryGraph.tsx:28-52` & `MemoryNode.tsx:33` | 100% static `initialGraphNodes` and `initialGraphEdges`; hardcoded Unsplash beach image on all photo nodes. |
| 8 | `frontend/components/circles/CirclesView.tsx:40-41, 230, 308, 312-385` | Hardcodes banner image, `"Synced 2h ago"`, and the exact same Goa photos, Goa expense splits, and activity feed for every circle. |
| 9 | `frontend/components/common/AddActionSheet.tsx:100-102, 134-155, 185-193` | Fake photo upload (hardcodes Unsplash URL & iPhone 15 Pro EXIF), fake document upload (fabricates OCR string without file input), fake memory creation (hardcodes Unsplash URL & `'Aug 2026'`). |
| 10 | `frontend/components/layout/TopBar.tsx:107-112, 143` | Notification bell hardcodes badge `2` and triggers a static toast (`"Electricity due tomorrow (₹4,230)..."`). |
| 11 | `frontend/store/useSearchStore.ts:17` & `SearchOverlay.tsx:153-186` | Hardcoded `recentSearches` and default search overlay recommendations. |
| 12 | `frontend/components/dashboard/UploadPortal.tsx:47-69, 94-97` | Unused component with `setTimeout` loops simulating upload progress, OCR extraction, and memory linking. |
| 13 | `frontend/hooks/useApiQueries.ts:10-38` | Unused React Query hooks configured with `initialData: fallbackData` + `staleTime: 300000`, which suppresses backend fetching for 5 minutes even if mounted. |
| 14 | `backend/routers/documents.py:73-84` | Auto-creates a mock `User` (`full_name="Developer Tester"`) in PostgreSQL if `POST /documents/upload` receives an unknown `user_id`. |
| 15 | `backend/routers/dashboard.py:91` | Returns hardcoded `search_suggestions` array (`["Find my last electricity bill", ...]`). |

---

## 7. Security and Authentication Issues

1. **16 out of 20 Backend Endpoints Lack Authentication (`CRITICAL`):**
   * Only `GET /auth/me`, `POST /sentiment/analyze`, `GET /sentiment/trends`, and `POST /chat/query` use `Depends(get_current_user)`.
   * All endpoints in `routers/documents.py`, `routers/photos.py`, `routers/timeline.py`, `routers/reminders.py`, `routers/search.py`, `routers/analytics.py`, and `routers/dashboard.py` do **not** verify JWT tokens at all.
2. **Insecure Direct Object Reference (IDOR) & Tenant Isolation Bypass (`CRITICAL`):**
   * 10 endpoints accept an arbitrary `user_id: uuid.UUID` in the query string or request body without checking who the caller is (`GET /documents`, `POST /documents/upload`, `GET /photos`, `POST /photos/upload`, `GET /reminders`, `POST /reminders`, `GET /timeline`, `GET /search`, `GET /analytics/dashboard`, `GET /dashboard`).
   * 7 endpoints (`POST /documents/{document_id}/process`, `analyze`, `link-memory`, `embed`, `POST /photos/{id}/analyze`, `PATCH /reminders/{id}`, `DELETE /reminders/{id}`) take only the resource primary key UUID and do **not** filter by `user_id` at all—allowing anyone to mutate, analyze, or delete any user's documents, photos, or reminders.
3. **Hardcoded Fallback `JWT_SECRET_KEY` (`HIGH`):**
   * `backend/utils/config.py:28` falls back to a hardcoded secret `"lifesphere_secure_jwt_secret_key_production_2026_v1_8e94a"` if `JWT_SECRET_KEY` is unset.
4. **No Frontend Route Guards (`HIGH`):**
   * Protected routes (`/dashboard`, `/documents`, `/photos`, `/timeline`, `/chat`, `/graph`, `/upcoming`, `/analytics`, `/subscriptions`, `/circles`) do not redirect unauthenticated users to `/login`.

---

## 8. Dependency and Environment Issues

1. **Unreachable Supabase Host in `backend/.env` & `frontend/.env.local`:**
   * `DATABASE_URL` (`db.rmoquozpvjjpnsixdphr.supabase.co`) and `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` (`https://rmoquozpvjjpnsixdphr.supabase.co`) do not resolve in DNS (`NXDOMAIN`).
2. **Missing `Pillow` in `backend/requirements.txt`:**
   * `backend/services/photo_service.py:6` imports `from PIL import Image, ExifTags`, and `backend/services/gemini_service.py:13` imports `from PIL import Image`, but `Pillow` is not listed in `backend/requirements.txt`.
3. **Commented-Out `paddleocr` / `paddlepaddle` in `backend/requirements.txt:9-11`:**
   * Commented out due to Render free-tier memory limits, while `backend/services/ocr_service.py:21` imports `from paddleocr import PaddleOCR` inside `get_ocr_engine()`. If `paddleocr` is absent in a fresh environment, `POST /documents/{document_id}/process` fails with `ModuleNotFoundError` instead of falling back to PyMuPDF text extraction or Gemini Vision OCR.
4. **Theme Class Conflict (`frontend/providers/ThemeProvider.tsx:15-16`):**
   * `ThemeProvider.tsx` forces `document.documentElement.classList.add('dark')` and `colorScheme = 'dark'`, while `frontend/app/globals.css:7-30` and `layout.tsx:35` style the entire application in a light theme (`#F7F6F2` background), causing dark native browser form controls/scrollbars against light surfaces.

---

## 9. Prioritised Recovery Roadmap

### Phase 1: Database & Environment Recovery (Foundation)
1. Update `DATABASE_URL` and `SUPABASE_URL` in `backend/.env` (and `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `frontend/.env.local`) with the active connection details from **Supabase Dashboard → Connect** (using the IPv4-compatible Session Pooler URI if on an IPv4 network).
2. Verify DNS resolution, SQLAlchemy connection (`GET /health/db`), and Alembic migration state (`alembic current` vs `g4h5i6j7k8l9`).
3. Inspect the live `document_chunks` table in PostgreSQL and ensure `embedding` is `vector(384)` matching `models/document_chunk.py:36` and `EmbeddingService` (`384` dims).

### Phase 2: Backend Crash Fixes & Schema Alignment
1. Fix `.value` `AttributeError` crashes on `Document.document_type` and `UtilityRecord.utility_type` in `backend/routers/dashboard.py:39`, `backend/services/lifestyle_service.py:60,137`, and `backend/services/timeline_service.py:84`.
2. Fix `Photo` model and `PhotoResponse` schema mismatch (`backend/models/photo.py` missing `updated_at`; `backend/schemas/photo.py` non-optional fields; stop overwriting `photo.location` with caption in `backend/services/photo_service.py:225`).
3. Fix `DocumentResponse` nullability mismatch (`backend/schemas/document.py:14-17`) so `storage_path`, `mime_type`, `file_size`, and `checksum` are `Optional`.
4. Add missing `deleted_at` columns to `models/reminder.py` and `models/utility_record.py` to match migration `e2f3a4b5c6d7`.

### Phase 3: Backend Authentication & User-Isolation Hardening
1. Add `current_user: User = Depends(get_current_user)` to all endpoints in `routers/documents.py`, `routers/photos.py`, `routers/timeline.py`, `routers/reminders.py`, `routers/search.py`, `routers/analytics.py`, and `routers/dashboard.py`.
2. Enforce `user_id == current_user.id` ownership checks on all single-record operations (`process`, `analyze`, `link-memory`, `embed`, `photos/{id}/analyze`, `PATCH /reminders/{id}`, `DELETE /reminders/{id}`) and remove dummy user creation in `routers/documents.py:73-84`.
3. Add `POST /timeline` (or `/memories`) endpoint so users can create `MemoryEvent` items directly, and invoke `ReminderService.auto_generate_document_reminders` after document analysis.

### Phase 4: AI, Search & OCR Hardening
1. Fix `SearchService.hybrid_search` (`backend/services/search_service.py:102`) to query `DocumentChunk` embeddings directly instead of calling `RagService.query_vault` (eliminating redundant LLM generation during search).
2. Filter `MemoryEvent.deleted_at == None` and rank/filter memory events in `RagService.query_vault` (`backend/services/rag_service.py:59-61`).
3. Add graceful fallback in `OcrService.process_document` (`backend/services/ocr_service.py`) when `paddleocr` is not installed (using PyMuPDF text extraction for PDFs and Gemini Vision fallback for images/scans).

### Phase 5: Frontend-to-Backend Wiring & UI Bug Fixes
1. Add route protection in `AuthProvider.tsx` (redirecting unauthenticated users to `/login`) and fix reactive `useAuthStore` subscription in `TopBar.tsx:147`.
2. Expand `frontend/services/apiService.ts` to cover all backend endpoints (`uploadDocument`, `processDocument`, `analyzeDocument`, `linkDocumentMemory`, `embedDocument`, `uploadPhoto`, `analyzePhoto`, `fetchReminders`, `createReminder`, `updateReminder`, `deleteReminder`, `searchVault`, `fetchAnalyticsDashboard`).
3. Replace static `useLifeDataStore` mock data across `/dashboard`, `/documents`, `/photos`, `/timeline`, `/upcoming`, `/analytics`, `/subscriptions`, `SearchOverlay`, and `AddActionSheet` with real API queries and mutations.
4. Mount `<DocumentViewer />` in `DocumentsVault.tsx`, unify `<PhotoViewer />` / `openedPhoto` state in `PhotosVault.tsx`, sync `useTimelineStore.selectedCapsule` in `LifeStream.tsx`, fix `SearchOverlay` `Escape` key and `⌘K` shortcut conflict, and add `isLoading` state to `useOrbitStore`.

---

## 10. Exact Files That Would Need Changes in Each Phase

* **Phase 1 (Database & Environment):**
  * `backend/.env`
  * `frontend/.env.local`
  * *(If migration adjustment needed after live DB inspection)*: `backend/alembic/versions/`
* **Phase 2 (Backend Crash Fixes & Schema Alignment):**
  * `backend/routers/dashboard.py`
  * `backend/services/lifestyle_service.py`
  * `backend/services/timeline_service.py`
  * `backend/services/photo_service.py`
  * `backend/models/photo.py`
  * `backend/models/reminder.py`
  * `backend/models/utility_record.py`
  * `backend/schemas/photo.py`
  * `backend/schemas/document.py`
* **Phase 3 (Backend Authentication & User Isolation):**
  * `backend/routers/documents.py`
  * `backend/routers/photos.py`
  * `backend/routers/timeline.py`
  * `backend/routers/reminders.py`
  * `backend/routers/search.py`
  * `backend/routers/analytics.py`
  * `backend/routers/dashboard.py`
  * `backend/services/gemini_service.py`
* **Phase 4 (AI, Search & OCR Hardening):**
  * `backend/services/search_service.py`
  * `backend/services/rag_service.py`
  * `backend/services/ocr_service.py`
  * `backend/requirements.txt`
* **Phase 5 (Frontend Integration & UI Fixes):**
  * `frontend/services/apiService.ts`
  * `frontend/hooks/useApiQueries.ts`
  * `frontend/providers/AuthProvider.tsx`
  * `frontend/providers/ThemeProvider.tsx`
  * `frontend/components/layout/TopBar.tsx`
  * `frontend/components/layout/SearchOverlay.tsx`
  * `frontend/components/layout/Spotlight.tsx`
  * `frontend/components/common/AddActionSheet.tsx`
  * `frontend/components/documents/DocumentsVault.tsx`
  * `frontend/components/photos/PhotosVault.tsx`
  * `frontend/components/timeline/LifeStream.tsx`
  * `frontend/components/graph/MemoryGraph.tsx`
  * `frontend/components/circles/CirclesView.tsx`
  * `frontend/store/useOrbitStore.ts`
  * `frontend/store/useLifeDataStore.ts`
  * `frontend/app/dashboard/page.tsx`
  * `frontend/app/upcoming/page.tsx`
  * `frontend/app/analytics/page.tsx`
  * `frontend/app/subscriptions/page.tsx`

---

## Top 5 Most Critical Issues to Fix First

1. **Restore Reachable Supabase Connection (`backend/.env` & `frontend/.env.local`):**  
   `db.rmoquozpvjjpnsixdphr.supabase.co` and `rmoquozpvjjpnsixdphr.supabase.co` fail DNS resolution (`NXDOMAIN`). Until `DATABASE_URL` and `SUPABASE_URL` are updated from **Supabase Dashboard → Connect** (using the active project ref and IPv4 Session Pooler URI), every database and storage operation in the backend is dead on arrival.
2. **Fix Backend `HTTP 500` Runtime Crashes on `.value` and `PhotoResponse` (`dashboard.py`, `lifestyle_service.py`, `timeline_service.py`, `models/photo.py`, `schemas/photo.py`, `schemas/document.py`):**  
   `GET /dashboard`, `GET /analytics/dashboard`, and `GET /timeline` crash with `AttributeError: 'str' object has no attribute 'value'` on `document_type.value` / `utility_type.value`, and `GET /photos` crashes with `ValidationError: Field required [updated_at]`.
3. **Enforce JWT Authentication (`Depends(get_current_user)`) & User Isolation Across All 16 Unprotected Backend Endpoints:**  
   Currently, 16 of 20 endpoints accept unauthenticated requests with arbitrary `user_id` query parameters or bare resource UUIDs (IDOR), and `POST /documents/upload` even fabricates dummy `User` rows in PostgreSQL.
4. **Resolve `document_chunks` Vector Column Mismatch (`f3a4b5c6d7e8` vs `models/document_chunk.py`):**  
   Migration `f3a4b5c6d7e8` created `embedding TEXT` and `embedding_vec vector(768)`, while `DocumentChunk.embedding` (`models/document_chunk.py:36`) and `EmbeddingService` expect `embedding` to be `vector(384)`.
5. **Connect Frontend Pages & `AddActionSheet` to Real Backend Endpoints and Mount `<DocumentViewer />`:**  
   Replace the static `useLifeDataStore` (`INITIAL_*` mock data from `frontend/lib/data.ts`) across `/dashboard`, `/documents`, `/photos`, `/timeline`, `/upcoming`, `/analytics`, and `SearchOverlay` with real authenticated API calls, and mount `<DocumentViewer />` so documents can actually be inspected.



---

## 11. Phase 1 Implementation Log — Database & Environment Recovery (VERIFIED PASS)

**Execution Date:** 2026-11-12  
**Scope:** Strictly Phase 1 (`TASK 1 — Database Connection`, `TASK 2 — Database Schema`, `TASK 3 — Local Environment`, `TASK 4 — Verification`). No changes were made to dashboard, documents, photos, AI, graph, or frontend UI components during this phase.

---

### 11.1 Task 1 — Database Connection & Environment Configuration Verification

1. **Backend Environment (`backend/.env` & `backend/utils/config.py`, `backend/utils/database.py`):**
   * `DATABASE_URL` verified and updated to the Supabase IPv4 Session Pooler (`scheme=postgresql`, `user=postgres.rmoquozpvjjpnsixdphr`, `host=aws-1-ap-northeast-2.pooler.supabase.com`, `port=5432`, `dbname=postgres`).
   * `SUPABASE_URL` verified (`https://rmoquozpvjjpnsixdphr.supabase.co`).
   * `SUPABASE_KEY` (publishable key `sb_publishable_...`) and `SUPABASE_SERVICE_ROLE_KEY` (optional server-only key) are kept strictly separate in `backend/utils/config.py`, `backend/.env`, and `backend/.env.example`. `SUPABASE_SERVICE_ROLE_KEY` is never exposed to frontend code.
   * `GEMINI_API_KEY`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, and `ACCESS_TOKEN_EXPIRE_MINUTES` are present and loaded cleanly.
2. **Frontend Environment (`frontend/.env.local`):**
   * `NEXT_PUBLIC_API_URL=http://localhost:8000` (matches `frontend/services/apiService.ts:5` default `http://localhost:8000`).
   * `NEXT_PUBLIC_SUPABASE_URL=https://rmoquozpvjjpnsixdphr.supabase.co`.
   * `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is present (publishable key only; no service-role key).
3. **Resumed Supabase Project & Session Pooler Connectivity (`rmoquozpvjjpnsixdphr`):**
   * **Session Pooler IPv4 DNS Resolution (`aws-1-ap-northeast-2.pooler.supabase.com:5432`):** **PASS** → `['15.164.188.235', '43.202.154.182']` (`AF_INET`)
   * **Direct Host DNS Resolution (`db.rmoquozpvjjpnsixdphr.supabase.co:5432`):** IPv6-only (`2406:da12:557:f800:8a2d:5a40:63fb:d88b`); replaced in `backend/.env` with `aws-1-ap-northeast-2.pooler.supabase.com:5432` (`user=postgres.rmoquozpvjjpnsixdphr`) so the application uses the IPv4 Session Pooler.
   * **SQLAlchemy Engine `SELECT 1` (via Session Pooler):** **PASS (`val=1`)**
   * **FastAPI Health Endpoints:**
     * `GET /health` → **PASS (`200 OK`, `{"status": "ok"}`)**
     * `GET /health/db` → **PASS (`200 OK`, `{"status": "ok", "database": "connected"}`)**

---

### 11.2 Task 2 — Live Database Schema, Extensions & Migration Verification

1. **Installed PostgreSQL Extensions Verified on Live DB:**
   * `vector` (`0.8.2`), `uuid-ossp` (`1.1`), `pgcrypto` (`1.3`), `pg_stat_statements` (`1.11`), `supabase_vault` (`0.3.1`), `plpgsql` (`1.0`).
2. **Alembic Current Revision vs. Local Heads:**
   * **Live Database `alembic_version` (`current`):** `['g4h5i6j7k8l9']`
   * **Local Alembic `heads`:** `['g4h5i6j7k8l9']`
   * **Match Status:** **PASS (`matches heads = True`)** — Zero destructive migrations or table resets required.
3. **Live Tables & Columns Verified in `public` Schema (8 tables):**
   * `alembic_version`: `version_num:character varying(32)`
   * `users`: `id:uuid, full_name:character varying(100), email:character varying(255), password_hash:character varying(255), created_at:timestamp with time zone, updated_at:timestamp with time zone, deleted_at:timestamp with time zone`
   * `documents`: `id:uuid, user_id:uuid, title:character varying(255), document_type:character varying(50), file_url:character varying(2048), extracted_text:text, summary:text, metadata_json:json, upload_date:timestamp with time zone, created_at:timestamp with time zone, updated_at:timestamp with time zone, event_id:uuid, storage_path:character varying(1024), mime_type:character varying(100), file_size:integer, checksum:character varying(64), processing_status:character varying(50), error_message:text, deleted_at:timestamp with time zone`
   * `document_chunks`: `id:uuid, document_id:uuid, chunk_index:integer, content:text, created_at:timestamp with time zone, embedding:vector(384)`
   * `memory_events`: `id:uuid, user_id:uuid, title:character varying(255), description:text, event_date:timestamp with time zone, city:character varying(100), country:character varying(100), created_at:timestamp with time zone, sentiment:character varying(50), emotion:character varying(50), confidence:double precision, intensity:double precision, wellbeing_signal:character varying(50), sentiment_analyzed_at:timestamp with time zone, sentiment_source:character varying(50), latitude:numeric(9,6), longitude:numeric(9,6), updated_at:timestamp with time zone, deleted_at:timestamp with time zone`
   * `photos`: `id:uuid, user_id:uuid, event_id:uuid, file_url:character varying(2048), thumbnail_url:character varying(2048), captured_date:timestamp with time zone, location:character varying(255), created_at:timestamp with time zone, updated_at:timestamp with time zone, deleted_at:timestamp with time zone, storage_path:character varying(1024), mime_type:character varying(100), file_size:integer, checksum:character varying(64), latitude:numeric(9,6), longitude:numeric(9,6)`
   * `reminders`: `id:uuid, user_id:uuid, title:character varying(255), reminder_type:character varying(50), due_date:timestamp with time zone, status:character varying(20), created_at:timestamp with time zone, updated_at:timestamp with time zone, deleted_at:timestamp with time zone, notes:text, description:text, document_id:uuid`
   * `utility_records`: `id:uuid, user_id:uuid, utility_type:character varying(50), amount:numeric(10,2), units:numeric(10,2), bill_date:date, created_at:timestamp with time zone, updated_at:timestamp with time zone, deleted_at:timestamp with time zone, provider:character varying(255), notes:text`
4. **ORM Model & Migration File Alignment Completed:**
   * Live inspection confirmed `document_chunks.embedding` in Supabase PostgreSQL is **already `vector(384)`** (matching `DocumentChunk.embedding = mapped_column(Vector(384))` in `backend/models/document_chunk.py:36-39` and `EMBEDDING_DIMENSION = 384` in `backend/services/embedding_service.py:15`). Updated `backend/alembic/versions/f3a4b5c6d7e8_create_document_chunks_table.py` so the migration file matches the actual live database column (`embedding vector(384)`).
   * Added `updated_at` to `backend/models/photo.py:60-65`, `deleted_at` to `backend/models/reminder.py:75-78`, and `deleted_at` to `backend/models/utility_record.py:63-66` so all 7 SQLAlchemy models match the live Supabase table definitions 100%.

---

### 11.3 Task 3 — Local Environment Verification

1. **Backend Python Environment (`C:\Python312\python.exe`, Python `3.12.6`):**
   * Verified installed packages: `fastapi==0.115.0`, `uvicorn==0.30.6`, `sqlalchemy==2.0.32`, `psycopg2-binary==2.9.9`, `pydantic==2.13.4`, `python-dotenv==1.0.1`, `supabase==2.6.0`, `python-multipart==0.0.9`, `PyMuPDF==1.24.9`, `google-genai==1.72.0`, `pgvector==0.3.2`, `alembic==1.13.2`, `bcrypt==5.0.0`, `PyJWT==2.11.0`, `Pillow==10.2.0`, `paddleocr==3.7.0`.
   * Added `Pillow==10.2.0` and `python-multipart==0.0.9` to `backend/requirements.txt` (preserving all existing pinned versions).
2. **Frontend Node Environment & CORS:**
   * `frontend/package.json` dependencies (`next@16.2.12`, `react@19.2.4`, `@tanstack/react-query@^5.101.4`, `zustand@^5.0.14`, `@xyflow/react@^12.11.2`, etc.) are installed in `frontend/node_modules`.
   * `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local` matches `backend/main.py:22-39` `CORSMiddleware` (`allow_origins` includes `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:3001`).

---

### 11.4 Changes Made & Exact Files Modified in Phase 1

1. `backend/.env` — Updated `DATABASE_URL` to use the Supabase IPv4 Session Pooler (`aws-1-ap-northeast-2.pooler.supabase.com:5432`, user `postgres.rmoquozpvjjpnsixdphr`), configured `SUPABASE_URL=https://rmoquozpvjjpnsixdphr.supabase.co` and `SUPABASE_KEY` (`sb_publishable_...`), and added a separate `SUPABASE_SERVICE_ROLE_KEY=` entry.
2. `backend/.env.example` — Separated `SUPABASE_KEY` (publishable key) and optional server-only `SUPABASE_SERVICE_ROLE_KEY`.
3. `backend/utils/config.py` — Added `SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")` kept strictly separate from `SUPABASE_KEY`.
4. `backend/services/storage_service.py` — Initialized Supabase Storage via the official `storage3.create_client` SDK (`SyncStorageClient`) using the current publishable credentials without any unsafe validation bypasses; added user-scoped `x-lifesphere-token` header attachment (`create_access_token`) for per-user RLS enforcement; added `list_buckets`, `download_document`, `delete_document`, and `create_signed_url` support for the private `documents` bucket.
5. `backend/sql/storage_policies.sql` — Configured the `documents` bucket as **PRIVATE** (`public = false`) and defined `public.lifesphere_storage_user_id()` + 5 PostgreSQL RLS policies (`documents_bucket_select`, `documents_objects_select_own`, `documents_objects_insert_own`, `documents_objects_update_own`, `documents_objects_delete_own`) enforcing strict per-user folder isolation (`(storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text`).
6. `backend/models/photo.py` — Added `updated_at` column definition (`lines 60-65`) to match live `photos.updated_at` column.
7. `backend/models/reminder.py` — Added `deleted_at` column definition (`lines 75-78`) to match live `reminders.deleted_at` column.
8. `backend/models/utility_record.py` — Added `deleted_at` column definition (`lines 63-66`) to match live `utility_records.deleted_at` column.
9. `backend/alembic/versions/f3a4b5c6d7e8_create_document_chunks_table.py` — Aligned DDL definition of `document_chunks.embedding` (`vector(384)`) with the live database schema and `DocumentChunk` ORM model.
10. `backend/requirements.txt` — Recorded `Pillow==10.2.0` and `python-multipart==0.0.9` alongside existing dependencies.
11. `implementation-progress/LIFESPHERE_RECOVERY_AUDIT.md` — Updated with verified Phase 1 Database, Session Pooler, and Private Storage execution results.

---

### 11.5 Commands Executed & Verification Results (Task 4 & Storage Verification)

| Check | Command / Operation Executed | Result | Details |
|---|---|---|---|
| **1. Session Pooler Host & IPv4 DNS** | `socket.getaddrinfo('aws-1-ap-northeast-2.pooler.supabase.com', 5432, AF_INET)` | **PASS** | Resolved to `['15.164.188.235', '43.202.154.182']`; `user=postgres.rmoquozpvjjpnsixdphr`, `port=5432` (Session Pooler) and `6543` (Transaction Pooler) both verified. |
| **2. SQLAlchemy Connection & `SELECT 1`** | `engine.connect().execute(text("SELECT 1"))` | **PASS** | Returned `1` over the IPv4 Session Pooler; verified `vector` (`0.8.2`) extension and all 8 public tables. |
| **3. Alembic Current Revision vs. Heads** | `SELECT version_num FROM alembic_version` vs `ScriptDirectory.get_heads()` | **PASS** | Database `current` (`['g4h5i6j7k8l9']`) == Local `heads` (`['g4h5i6j7k8l9']`). |
| **4. Private `documents` Bucket & RLS Policies** | `SELECT id, public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id='documents'` | **PASS** | `id='documents'`, `public=False` (**PRIVATE**), `file_size_limit=10485760`, 5 RLS policies active on `storage.buckets` and `storage.objects`. |
| **5. Bucket Listing (`storage3`)** | `StorageService.list_buckets()` | **PASS** | Returned `[Bucket(id='documents', name='documents', public=False)]`. |
| **6. Unauthenticated Upload Rejection** | `get_supabase_client(user_id=None).storage.from_('documents').upload(...)` | **PASS** | Rejected with `400 Unauthorized: new row violates row-level security policy (AccessDenied)`. |
| **7. Authenticated Upload (User A)** | `StorageService.upload_document(..., user_id=user_a_id)` | **PASS** | Uploaded temporary PDF (`116` bytes) to `{user_a_id}/{uuid}_temp_phase1_verify.pdf` with verified SHA-256 checksum. |
| **8. Cross-User Upload Spoofing Rejection** | `get_supabase_client(user_id=user_b_id)` uploading to `{user_a_id}/spoofed.pdf` | **PASS** | Rejected with `400 Unauthorized: new row violates row-level security policy (AccessDenied)`. |
| **9. Authorized Download (User A)** | `StorageService.download_document(storage_path, user_id=user_a_id)` | **PASS** | Downloaded `116` bytes; SHA-256 matches uploaded file 100%. |
| **10. Unauthorized Download Rejection** | User B download, unauthenticated download, and `/object/public/` GET | **PASS** | User B & unauthenticated downloads rejected (`Object not found / NoSuchKey`); public URL rejected (`400/404` on private bucket). |
| **11. Unauthorized Delete Rejection (User B)** | `StorageService.delete_document(storage_path, user_id=user_b_id)` | **PASS** | Rejected with `PermissionError`; verified User A's file remained intact in storage. |
| **12. Authorized Delete & Cleanup (User A)** | `StorageService.delete_document(storage_path, user_id=user_a_id)` | **PASS** | Removed `1` object; local temporary file deleted; `0` test objects remaining in `storage.objects`. |
| **13. Backend Health Endpoints** | `TestClient(app).get("/health")` & `get("/health/db")` | **PASS** | `GET /health` → `200 OK {"status": "ok"}`<br>`GET /health/db` → `200 OK {"status": "ok", "database": "connected"}` |
| **14. Backend Python Compilation** | `py_compile.compile` across all `.py` files in `backend/` | **PASS** | `Compiled 58 Python files: 0 errors`. |
| **15. Frontend TypeScript Check** | `npx --prefix frontend tsc -p frontend/tsconfig.json --noEmit` | **PASS** | Exited with code `0` (`0` TypeScript errors). |

---

### 11.6 Remaining Blockers

* **Phase 1 Blockers:** **NONE.** IPv4 Session Pooler connectivity (`aws-1-ap-northeast-2.pooler.supabase.com:5432`), `pgvector` (`0.8.2`), `document_chunks.embedding` (`vector(384)`), `memory_events` sentiment columns, Alembic revision alignment (`g4h5i6j7k8l9`), private `documents` bucket with per-user ownership RLS policies, `storage3` client initialization with publishable credentials, and end-to-end storage security checks are all **PASS**.
* Ready to proceed to **Phase 2** upon approval.
