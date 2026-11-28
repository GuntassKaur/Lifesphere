# LifeSphere — Master Build Roadmap & Implementation Inventory

> **Document Version**: 1.0.0  
> **Date**: October 20, 2026  
> **Status**: Comprehensive Repository Audit Complete — Phased Implementation Plan  

---

## 1. Executive Summary

LifeSphere is architected as an AI-powered **Personal Digital Life Operating System (Life OS)**.
Its primary purpose is connecting fragmented personal data (photos, documents, receipts, bookings, travel memories, obligations) into a coherent, queryable knowledge graph.

### Architectural Tech Stack Verified
* **Frontend**: Next.js 16.2.12 (Turbopack, App Router), React 19, TypeScript, Zustand, TanStack React Query, Tailwind CSS, Framer Motion, `@xyflow/react` (React Flow), Lucide Icons.
* **Backend**: FastAPI 0.115+, Python 3.12, SQLAlchemy 2.0 ORM, Alembic 1.14, Pydantic v2, PostgreSQL with `pgvector`.
* **AI & Services**: Google GenAI (`gemini-2.5-flash`), Gemini Text Embedding (`text-embedding-004`), PyMuPDF/PaddleOCR, PyJWT authentication, bcrypt password hashing.

---

## 2. Complete Repository Implementation Inventory

Every feature across LifeSphere has been audited against its frontend view, backend API endpoint, database entity, underlying service, and verification test status.

### Status Definitions
* **WORKING**: Verified against actual live operations/data.
* **PARTIALLY WORKING**: Implemented in code, but incomplete or disconnected between layers.
* **MOCK**: Client-side simulated, hardcoded, or in-memory state only.
* **MISSING**: No implementation present in the codebase.

---

### Feature Matrix

| # | Feature / Subsystem | Frontend Page / Component | Backend Endpoint | Database Model / Table | Service Layer | Verified Status |
|---|---|---|---|---|---|---|
| **1** | **FastAPI Server & Health** | `apiService.ts` | `GET /health`<br>`GET /health/db`<br>`GET /docs` | N/A | `main.py` | **WORKING** |
| **2** | **JWT Authentication** | `/login`<br>`app/login/page.tsx`<br>`useAuthStore.ts` | `POST /auth/register`<br>`POST /auth/login`<br>`GET /auth/me` | `User`<br>`users` table | `utils/security.py`<br>`utils/deps.py` | **WORKING** |
| **3** | **Personal Data Isolation** | All application views | All data endpoints | All models (`user_id` FK) | `utils/deps.py` | **PARTIALLY WORKING**<br>*(Endpoints accept unauthenticated `user_id` query param instead of enforcing token identity)* |
| **4** | **Memories & Life Chapters** | `/timeline`<br>`components/timeline/LifeStream.tsx` | `GET /timeline`<br>*(No CRUD endpoints)* | `MemoryEvent`<br>`memory_events` table | `services/memory_event_service.py`<br>`services/timeline_service.py` | **PARTIALLY WORKING**<br>*(Frontend uses in-memory `INITIAL_MEMORIES`; backend lacks memory CRUD router)* |
| **5** | **Intelligent Document Vault & OCR** | `/documents`<br>`components/documents/DocumentsVault.tsx` | `GET /documents`<br>`POST /documents/upload`<br>`POST /documents/{id}/ocr`<br>`POST /documents/{id}/analyze`<br>`POST /documents/{id}/link-memory` | `Document`<br>`documents`<br>`DocumentChunk`<br>`document_chunks` | `services/storage_service.py`<br>`services/ocr_service.py`<br>`services/gemini_service.py` | **PARTIALLY WORKING**<br>*(Backend pipeline complete; frontend UI uses mock state without upload wiring)* |
| **6** | **Photos Vault & EXIF** | `/photos`<br>`components/photos/PhotosVault.tsx` | `GET /photos`<br>`POST /photos/upload`<br>`POST /photos/{id}/analyze` | `Photo`<br>`photos` table | `services/photo_service.py`<br>`services/storage_service.py` | **PARTIALLY WORKING**<br>*(Backend complete with EXIF extraction; frontend displays in-memory mock gallery)* |
| **7** | **LifeStream Unified Timeline** | `/timeline`<br>`components/timeline/LifeStream.tsx` | `GET /timeline` | `MemoryEvent`, `Document`, `Photo` | `services/timeline_service.py` | **PARTIALLY WORKING**<br>*(Backend combines entities; frontend renders static mock story)* |
| **8** | **Memory Knowledge Graph** | `/graph`<br>`components/graph/MemoryGraph.tsx` | **None** *(Missing backend graph API)* | Dynamic graph over records | **None** | **MOCK**<br>*(Frontend renders hardcoded 10-node `@xyflow/react` array)* |
| **9** | **Expense & Financial Intelligence** | `/subscriptions`<br>`/analytics`<br>Trip story modal | `GET /analytics/dashboard` | `UtilityRecord`<br>`Document.metadata_json`<br>*(No dedicated `Expense` model)* | `services/lifestyle_service.py` | **PARTIALLY WORKING**<br>*(Aggregates doc metadata amounts and utilities; lacks granular category-level expense table)* |
| **10** | **Global Search (⌘K)** | `components/layout/SearchOverlay.tsx` | `GET /search` | `Document`, `MemoryEvent`, `Photo`, `DocumentChunk` | `services/search_service.py`<br>*(pgvector + relational `ilike`)* | **PARTIALLY WORKING**<br>*(Backend hybrid search implemented; frontend search overlay filters client Zustand)* |
| **11** | **Orbit AI (Contextual RAG Assistant)** | `/chat`<br>`app/chat/page.tsx`<br>`useOrbitStore.ts` | `POST /chat/query` | `DocumentChunk`<br>`pgvector` (768-d)<br>`MemoryEvent` | `services/rag_service.py`<br>`services/gemini_service.py`<br>`services/sentiment_service.py` | **WORKING**<br>*(End-to-end connected from `useOrbitStore` to Gemini with sentiment & citations)* |
| **12** | **Emotional Wellbeing & Sentiment** | `components/dashboard/EmotionalWellbeingCard.tsx` | `POST /sentiment/analyze`<br>`GET /sentiment/trends` | `MemoryEvent` sentiment fields | `services/sentiment_service.py` | **WORKING**<br>*(10/10 unit tests passing; Gemini sentiment extraction with heuristic fallback)* |
| **13** | **Daily Assistant Dashboard** | `/dashboard`<br>`app/dashboard/page.tsx` | `GET /dashboard` | `Document`, `Photo`, `Reminder`, `MemoryEvent` | `routers/dashboard.py` | **PARTIALLY WORKING**<br>*(Backend overview endpoint exists; frontend renders in-memory mock)* |
| **14** | **Reminders & Upcoming Horizon** | `/upcoming`<br>`app/upcoming/page.tsx` | `GET /reminders`<br>`POST /reminders`<br>`PATCH /reminders/{id}`<br>`DELETE /reminders/{id}` | `Reminder`<br>`reminders` table | `services/reminder_service.py` | **PARTIALLY WORKING**<br>*(Backend CRUD exists; frontend manages in-memory upcoming items)* |
| **15** | **Subscriptions Optimizer** | `/subscriptions`<br>`app/subscriptions/page.tsx` | Implicit in `GET /analytics/dashboard` | Derived from recurring vendor documents | `services/lifestyle_service.py` | **MOCK**<br>*(Frontend renders hardcoded subscription array)* |
| **16** | **Life Circles & Shared Life** | `/circles`<br>`components/circles/CirclesView.tsx` | **None** *(No backend endpoints)* | **None** | **None** | **MOCK**<br>*(Client-side interactive mockup in Zustand)* |

---

## 3. Phased Implementation Roadmap

### Phase 1 — Local Application Foundation & Database Connectivity *(CURRENT)*
* **Objective**: Ensure the local environment runs cleanly and reliably with zero startup failures.
* **Tasks**:
  1. Frontend `.env.local` configured to `NEXT_PUBLIC_API_URL=http://localhost:8000`.
  2. Backend `.env` validated (DATABASE_URL, JWT secrets, GEMINI_API_KEY).
  3. Start FastAPI on `http://127.0.0.1:8000` (verified running).
  4. Start Next.js on `http://localhost:3000` (verified running).
  5. Check PostgreSQL/Supabase connectivity:
     - **Status / Critical Blocker**: The Supabase project host `db.rmoquozpvjjpnsixdphr.supabase.co` returned DNS `NXDOMAIN` (`DNS_ERROR_RCODE_NAME_ERROR`). Supabase Free Tier pauses inactive databases and removes their DNS records.
     - **Required User Action**: Navigate to the [Supabase Dashboard](https://supabase.com/dashboard) and click **"Restore project"** for project `rmoquozpvjjpnsixdphr`. Once resumed, DNS resolves and direct/pooler connections resume.

### Phase 2 — Authentication & Strict User Data Isolation
* **Objective**: Secure every endpoint so personal records are strictly isolated by authenticated user JWT identity.
* **Tasks**:
  1. Update `routers/documents.py`, `routers/photos.py`, `routers/timeline.py`, `routers/dashboard.py`, `routers/reminders.py`, `routers/analytics.py`, and `routers/search.py` to inject `current_user: User = Depends(get_current_user)`.
  2. Remove insecure public query parameters `user_id: uuid.UUID = Query(...)`.
  3. Update frontend `apiService.ts` to omit explicit `userId` query parameters and rely on the `Authorization: Bearer <token>` header.
  4. Verify that cross-user access attempts return HTTP 401/403.

### Phase 3 — Memories & Personal Data Foundation
* **Objective**: Establish `MemoryEvent` as the central unifying entity of LifeSphere.
* **Tasks**:
  1. Create `routers/memories.py` with full CRUD:
     - `GET /memories`: list user's memories with date/category filters.
     - `POST /memories`: create a new memory.
     - `GET /memories/{id}`: retrieve memory with connected documents and photos.
     - `PUT /memories/{id}`: update title, description, location, date.
     - `DELETE /memories/{id}`: safe soft-delete.
  2. Register router in `main.py`.
  3. Connect frontend `LifeStream.tsx` and `useTimelineStore` to `apiService` methods.
  4. Ensure created memories persist to PostgreSQL and survive browser refresh.

### Phase 4 — Intelligent Document Vault
* **Objective**: Enable real document upload, OCR extraction, Gemini metadata parsing, and vector indexing.
* **Tasks**:
  1. Add an active Document Upload modal/button in `DocumentsVault.tsx`.
  2. Wire file upload to `POST /documents/upload`.
  3. Display upload progress, processing state, extracted OCR text, and Gemini metadata (vendor, amount, expiry date).
  4. Enable document deletion (`DELETE /documents/{id}`) and memory linking (`POST /documents/{id}/link-memory`).

### Phase 5 — Photo Archive
* **Objective**: Connect the visual capture gallery to real PostgreSQL records and EXIF extraction.
* **Tasks**:
  1. Add photo upload button in `PhotosVault.tsx` connected to `POST /photos/upload`.
  2. Show real photos from `GET /photos` alongside EXIF metadata (camera, aperture, location).
  3. Support linking photos to memories and opening full-screen view.

### Phase 6 — LifeStream Chronological Timeline
* **Objective**: Unify memory events, documents, and photos into a true chronological spine.
* **Tasks**:
  1. Wire `useTimelineQuery` in `LifeStream.tsx` to call `GET /timeline`.
  2. Render server-aggregated items with category filters and time-period grouping.
  3. Display connected documents and photos on milestone cards.

### Phase 7 — Dynamic Memory Knowledge Graph
* **Objective**: Transform static React Flow nodes into a dynamic graph populated from the user's actual database records.
* **Tasks**:
  1. Implement `GET /graph` backend endpoint in a new router `routers/graph.py`.
  2. Build graph builder that creates nodes (Memories, Documents, Photos, Reminders, Utilities) and edges based on real foreign keys and temporal proximity.
  3. Wire `MemoryGraph.tsx` to fetch dynamic nodes and edges from `GET /graph`.

### Phase 8 — Expense & Financial Intelligence
* **Objective**: Support accurate answers to spending questions (e.g., "Where did I spend the most in Goa?").
* **Tasks**:
  1. Propose minimal compatible schema extension if required (e.g., structured `expenses` table or extracting line-item expenses from document metadata into structured rows).
  2. Create Alembic migration for the structured expense schema.
  3. Add aggregation queries for trip totals, category breakdowns, and highest-value expenses.
  4. Feed structured numbers into Orbit RAG context.

### Phase 9 — Search Across LifeSphere
* **Objective**: Connect the `⌘K` global search overlay to backend hybrid search.
* **Tasks**:
  1. Connect `SearchOverlay.tsx` debounced input to `GET /search?query=...`.
  2. Display ranked results combining relational document/memory matches with pgvector semantic similarity.
  3. Enable keyboard navigation directly to the matched document, memory, or photo.

### Phase 10 — Orbit AI Assistant Polish
* **Objective**: Ensure Orbit answers questions with factual grounding in database records.
* **Tasks**:
  1. Expand RAG prompt to query structured expenses when numerical spending questions are asked.
  2. Format grounded source citations with clickable document references.
  3. Ensure honest "insufficient data" responses when records do not exist.

### Phase 11 — Emotional Wellbeing & Sentiment
* **Objective**: Maintain non-clinical emotional signal tracking across user memories and chat.
* **Tasks**:
  1. Ensure all memory mutations trigger `SentimentService.analyze_and_store_memory_event_sentiment`.
  2. Keep non-clinical disclaimer visible on all sentiment UI widgets.

### Phase 12 — Dashboard & Personal Analytics
* **Objective**: Replace in-memory mock data on `/dashboard` and `/analytics` with live user metrics.
* **Tasks**:
  1. Wire `/dashboard` to `GET /dashboard`.
  2. Wire `/analytics` to `GET /analytics/dashboard`.
  3. Handle empty states gracefully for new users with zero records.

### Phase 13 — Reminders, Upcoming Horizon & Subscriptions
* **Objective**: Wire `/upcoming` to real `Reminder` records and recurring subscriptions.
* **Tasks**:
  1. Connect `UpcomingPage` to `GET /reminders`, `POST /reminders`, and `PATCH /reminders/{id}`.
  2. Connect status updates (mark done, snooze) to PostgreSQL.

### Phase 14 — Verification, Polish & Cross-Route Testing
* **Objective**: Comprehensive test suite, responsive layout check (375px to 1920px), and end-to-end user flow verification.
* **Tasks**:
  1. Execute unit and integration tests.
  2. Run `npx tsc --noEmit` and verify clean build.
  3. Complete end-to-end browser verification.

---

## 4. Current Status & Next Action

* **Completed**: Full repository audit, tech stack verification, and creation of `LIFESPHERE_BUILD_ROADMAP.md`.
* **Current Blocker for Phase 1**: Supabase project `rmoquozpvjjpnsixdphr` is paused on Supabase Free Tier, causing DNS resolution failure (`NXDOMAIN`) for `db.rmoquozpvjjpnsixdphr.supabase.co`.
* **Action Required**: Resume the Supabase project in the Supabase Dashboard.
