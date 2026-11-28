# LIFEGRID — Complete Existing Project Audit (`LifeSphere` → `LIFEGRID`)

**Audit Date:** 2026-11-14  
**Workspace Root:** `c:\Users\Guntass Kaur\New folder (19)\boi\Dineva\dineva\New folder\simplifymoney\Lifesphere`  
**Target Platform:** **LIFEGRID — Life-Aware Predictive Digital Twin** (*Understand Your Home Today. Simulate Your Choices Tomorrow.*)

---

## 1. Executive Summary

The existing repository implements **LifeSphere**, a full-stack Personal Intelligence platform built with **Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS v4, Zustand, TanStack Query, React Flow, Recharts)** on the frontend and **FastAPI (Python 3.12, SQLAlchemy 2.0, Alembic, Supabase PostgreSQL + `pgvector`, Supabase Storage, Gemini 2.5 Flash, PyMuPDF + PaddleOCR)** on the backend.

Crucially, LifeSphere **already contains foundational personal + utility primitives** (`documents`, `utility_records` with `UtilityType.ELECTRICITY`, `amount`, `units` in kWh, `bill_date`, `provider`, plus `reminders`, `memory_events`, `photos`, `document_chunks`, and Orbit AI chat). Rather than discarding or rewriting these systems, **LIFEGRID** bridges **LifeSphere (Personal Intelligence)** and **GRIDMIND (Energy Intelligence)** through the **Adaptive Household Twin** engine.

---

## 2. Inventory of Existing Architecture & Modules

### 2.1 Backend Architecture (`backend/`)

* **Application Entrypoint:** `backend/main.py`
  * Registers 9 routers: `auth.py`, `documents.py`, `timeline.py`, `photos.py`, `reminders.py`, `search.py`, `analytics.py`, `dashboard.py`, `chat.py`.
  * Exposes `/health` and `/health/db` (verified against live Supabase Session Pooler `aws-1-ap-northeast-2.pooler.supabase.com:5432`).
* **Authentication (`backend/routers/auth.py`, `backend/utils/security.py`, `backend/utils/deps.py`):**
  * `POST /auth/register`, `POST /auth/login`, `GET /auth/me`.
  * Uses `bcrypt` password hashing and `HS256` JWT tokens (`create_access_token`, `decode_access_token`).
* **Supabase PostgreSQL & Alembic Migrations (`backend/models/`, `backend/alembic/versions/`):**
  * Live database is at Alembic head `g4h5i6j7k8l9` with 8 public tables:
    1. `users` (`backend/models/user.py`)
    2. `documents` (`backend/models/document.py`) — stores uploaded PDFs/images, `document_type`, `extracted_text`, `summary`, `metadata_json`, `processing_status`.
    3. `document_chunks` (`backend/models/document_chunk.py`) — stores `vector(384)` embeddings for RAG and hybrid search.
    4. `memory_events` (`backend/models/memory_event.py`) — timeline events with coordinates and 7 sentiment/wellbeing fields.
    5. `photos` (`backend/models/photo.py`) — EXIF-extracted timestamps/GPS linked to `memory_events`.
    6. `reminders` (`backend/models/reminder.py`) — due dates, status, linked `document_id`.
    7. `utility_records` (`backend/models/utility_record.py`) — stores `utility_type` (`electricity`, `water`, `gas`, `internet`), `amount` (`Numeric(10, 2)`), `units` (`Numeric(10, 2)` kWh), `bill_date`, `provider`, `notes`.
    8. `alembic_version`
* **Supabase Storage (`backend/services/storage_service.py`, `backend/sql/storage_policies.sql`):**
  * Uses official `storage3.create_client` SDK with publishable key `SUPABASE_KEY` (`sb_publishable_...`) kept strictly separate from `SUPABASE_SERVICE_ROLE_KEY`.
  * Configured with a **PRIVATE** `documents` bucket (`public = false`) and 5 PostgreSQL RLS policies enforcing per-user folder isolation (`(storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text`).
* **Document Ingestion, OCR & Gemini AI Extraction (`backend/services/ocr_service.py`, `backend/services/gemini_service.py`):**
  * `POST /documents/upload` → `POST /documents/{id}/process` (PyMuPDF + PaddleOCR) → `POST /documents/{id}/analyze` (`GeminiService.analyze_document`).
  * **Key Evidence for LIFEGRID:** `backend/services/gemini_service.py:130-166` **already extracts electricity bills** (`vendor`, `amount`, `units` in kWh, `bill_date`, `due_date`) and inserts a `UtilityRecord(utility_type=UtilityType.ELECTRICITY, amount=..., units=..., bill_date=..., provider=...)` plus a due-date `Reminder`!
* **RAG, Embeddings & Search (`backend/services/embedding_service.py`, `backend/services/rag_service.py`, `backend/services/search_service.py`):**
  * `EmbeddingService` generates 384-d vectors via `gemini-embedding-001` (`output_dimensionality=384`).
  * `RagService.query_vault` performs cosine distance (`<=>`) retrieval on `document_chunks`.
* **Analytics & Lifestyle Service (`backend/services/lifestyle_service.py`, `backend/routers/analytics.py`):**
  * `LifestyleService.get_utility_analytics` aggregates monthly expenditure, electricity kWh trend, and bill spikes (`> 1.35 × mean`).

### 2.2 Frontend Architecture (`frontend/`)

* **Framework & Libraries (`frontend/package.json`):**
  * Next.js `16.2.12` (App Router), React `19.2.4`, TypeScript `5`, Tailwind CSS v4, Framer Motion `12.38.0`, Zustand `5.0.14`, TanStack React Query `5.101.4`, Recharts `3.8.1`, `@xyflow/react` `12.11.2`, Lucide React `1.16.0`.
* **Routes (`frontend/app/`):**
  * `/` (Landing), `/login`, `/register`, `/dashboard`, `/documents`, `/photos`, `/timeline`, `/graph`, `/circles`, `/upcoming`, `/analytics`, `/subscriptions`.
* **State Stores (`frontend/store/`):**
  * `useAuthStore.ts`, `useLifeDataStore.ts`, `useOrbitStore.ts`, `useGraphStore.ts`, `useTimelineStore.ts`, `useThemeStore.ts`, `useUIStore.ts`.

---

## 3. Classification of Existing Features (7 Audit Categories)

### 3.1 Fully Implemented Features
1. **JWT Registration, Login & Profile (`/auth/register`, `/auth/login`, `/auth/me`)** — `backend/routers/auth.py:20-114`, `frontend/services/authService.ts`.
2. **Private Supabase Storage with Per-User Ownership RLS** — `backend/services/storage_service.py:15-261`, `backend/sql/storage_policies.sql:1-165`.
3. **IPv4 Session Pooler Database Connectivity & Health Checks (`/health`, `/health/db`)** — `backend/main.py:42-67`, `backend/utils/database.py:1-54`.
4. **384-d `pgvector` Document Chunking & Embedding Service** — `backend/services/embedding_service.py:15-169`, `backend/models/document_chunk.py:16-43`.
5. **Interactive Knowledge Graph (`@xyflow/react`) & Orbit AI Drawer UI** — `frontend/components/graph/MemoryGraph.tsx`, `frontend/components/layout/OrbitDrawer.tsx`.

### 3.2 Partially Implemented Features
1. **Electricity Bill Extraction (`backend/services/gemini_service.py:130-166`):**
   * Extracts `amount`, `units` (kWh), `bill_date`, and `vendor` into `utility_records`, **but** does not yet feed into a Household Digital Twin, tariff slab calculator, or appliance calibration pipeline.
2. **Utility Analytics (`backend/services/lifestyle_service.py:13-85`):**
   * Calculates basic historical sums and `1.35x` spike alerts from `utility_records`, **but** lacks appliance breakdown, baseline vs. actual comparison, tariff slab modelling, or scenario simulation.
3. **Orbit AI Assistant (`backend/routers/chat.py:21-151`, `backend/services/rag_service.py`):**
   * Answers questions from document chunks and memory events, **but** has no tool access to household twin parameters, electricity bills, tariff slabs, or deterministic scenario simulations.

### 3.3 Mock or Hardcoded Features
1. **Frontend `useLifeDataStore` (`frontend/store/useLifeDataStore.ts:36-45` & `frontend/lib/data.ts`):**
   * Initializes with static mock arrays (`INITIAL_DOCUMENTS`, `INITIAL_PHOTOS`, `INITIAL_CAPSULES`, `INITIAL_REMINDERS`, `INITIAL_SUBSCRIPTIONS`, `INITIAL_ANALYTICS`).
2. **Frontend `/analytics` (`frontend/app/analytics/page.tsx:10-20`):**
   * Reads hardcoded `analytics.electricity`, `analytics.spending`, and `analytics.INSIGHT_CARDS` from `useLifeDataStore` instead of querying backend analytics or twin simulation APIs.
3. **Frontend `/dashboard` (`frontend/app/dashboard/page.tsx:24-35`):**
   * Uses `useLifeDataStore` static lists and hardcoded `totalMonthlySpend = 1690` (`line 30`).

### 3.4 Broken Integrations (Verified Bugs)
1. **Enum `.value` AttributeError Crashes (`HTTP 500`):**
   * Because SQLAlchemy models store `document_type` and `utility_type` as `String(50)` (`backend/models/document.py:33`, `backend/models/utility_record.py:31`), accessing `.value` crashes at:
     * `backend/routers/dashboard.py:66` (`d.document_type.value`)
     * `backend/services/lifestyle_service.py:38` (`r.utility_type.value`)
     * `backend/services/timeline_service.py:59` (`doc.document_type.value`)
2. **`DocumentViewer` Never Mounted (`frontend/components/documents/DocumentsVault.tsx:24`):**
   * Sets `selectedDoc` on click (`line 176`), but `<DocumentViewer />` is never rendered in JSX.

### 3.5 Security Issues
1. **Client-Supplied `user_id` Query Parameter on Legacy Routers:**
   * Several legacy LifeSphere endpoints (`backend/routers/dashboard.py:22`, `backend/routers/analytics.py:16`, `backend/routers/documents.py:25`, `backend/routers/reminders.py:20`, `backend/routers/timeline.py:17`) accept `user_id: uuid.UUID = Query(...)` instead of enforcing `current_user: User = Depends(get_current_user)` (or allowing `get_current_user` fallback).
   * All new **LIFEGRID** endpoints must strictly enforce authenticated user ownership, and existing endpoints must be hardened against IDOR.

### 3.6 Reusable Components
* **Backend:** `utils/database.py` (Session Pooler engine), `utils/security.py` & `utils/deps.py` (JWT auth), `services/storage_service.py` (private bucket `storage3` client), `models/utility_record.py` (`UtilityRecord`), `models/document.py` (`Document`), `services/gemini_service.py` (`get_gemini_client`).
* **Frontend:** `components/layout/AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `OrbitDrawer.tsx`, `services/apiService.ts`, Recharts & Framer Motion UI primitives.

### 3.7 Missing Functionality (Required for LIFEGRID)
1. **Structured Household Digital Twin Domain Model & Persistence:**
   * Missing entities for `households`, `rooms`, `appliances`, `tariff_configurations`, `calibration_runs`, `simulation_scenarios`, `simulation_results`, `energy_devices`, `energy_readings`, and `recommendation_records`.
2. **Data Provenance & Confidence Tracking (`A–E` Taxonomy):**
   * Missing explicit provenance metadata (`MEASURED`, `DOCUMENT_EXTRACTED`, `USER_ESTIMATE`, `MODEL_DERIVED`, `SIMULATED`), timestamps, units, and confidence scores `[0.0, 1.0]`.
3. **Digital Twin Calibration Engine:**
   * Missing appliance baseline formula $\text{kWh} = \frac{W \times h \times d}{1000}$ and bounded calibration procedure comparing appliance baseline against historical electricity bills (`utility_records`).
4. **Deterministic Python What-If Scenario Simulation & Slab Tariff Engine:**
   * Missing configurable progressive slab tariff engine (`INR/kWh` slabs + fixed charge + electricity duty) and Python scenario simulator comparing **Baseline**, **Modified**, and **Recommended** scenarios with uncertainty ranges.
5. **Constraint-Based Appliance Scheduling Optimiser:**
   * Missing deterministic constraint solver generating multiple feasible schedules respecting comfort & budget limits.
6. **What-If Living Simulator & 2D Interactive Floor-Plan UI (`/twin`):**
   * Missing clickable 2D room/appliance floor-plan, 3 preconfigured exhibition demo scenarios (*Normal Working*, *Work-From-Home*, *High-Energy*), live What-If controls, and Orbit AI quantitative explanation integration.
7. **ESP32 Energy Node Ingestion API & Telemetry Simulator:**
   * Missing authenticated device registration and reading ingestion endpoint with real vs. simulated telemetry separation.

