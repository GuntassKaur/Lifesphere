# Timeline Bugfix Report (`/timeline`)

**Date:** 2026-11-28  
**Scope:** Exclusive investigation and targeted fixes for `http://localhost:3000/timeline` (`frontend/components/timeline/LifeStream.tsx` & `backend/utils/database.py`).  
**Untouched Files:** `globals.css`, `layout.tsx`, `Sidebar.tsx`, and `TopBar.tsx` were NOT modified.

---

## 1. Exact Root Causes Identified

1. **Journal Entries Misclassified in `LifeStream.tsx`:**
   - `GET /timeline` returns items with `type: "journal"` alongside `memory_event`, `document`, and `photo`.
   - `frontend/components/timeline/LifeStream.tsx` only typed `itemType` as `'memory_event' | 'document' | 'photo'`, mapping `journal` entries into `'memory_event'`. As a result, Journal entries were counted under **Memory Events**, had no **Journal** filter chip, and could trigger `404` on `DELETE /timeline/{id}`.
2. **Broken Empty State, Missing Deep-Link & Anchor:**
   - When a user had `0` timeline items (`memories.length === 0`), `LifeStream.tsx` rendered `No timeline chapters match ""` instead of an honest empty state.
   - `LifeStream.tsx` lacked `id="memories"` for `/timeline#memories`, ignored `?highlight=<id>` deep-links, and `handleOpenDoc` ignored `docId` (pushing `/documents` without `?highlight=`).
3. **Database Session Pooler Exhaustion (`EMAXCONNSESSION`):**
   - `backend/utils/database.py` configured `pool_size=10, max_overflow=20` against Supabase Session Mode (`aws-1-ap-northeast-2.pooler.supabase.com:5432`, hard cap `pool_size: 15`), holding persistent idle connections and triggering `FATAL: (EMAXCONNSESSION) max clients reached in session mode`.

---

## 2. Files Changed

- `frontend/components/timeline/LifeStream.tsx`:
  - Added `'journal'` to `TimelineEntry.itemType`, `mapTimelineItem`, and `filterOptions` (`Journal` filter chip).
  - Updated `handleOpenDoc(docId)` to route to `/documents?highlight=${docId}`.
  - Added `?highlight=<id>` auto-open support in `loadTimeline()` and `id="memories"` on the header section.
  - Updated empty-state copy when `memories.length === 0` (`"Your timeline is empty"`).
- `backend/utils/database.py`:
  - Switched SQLAlchemy engine from `pool_size=10, max_overflow=20` to `NullPool` so FastAPI releases Supabase Session Mode connections immediately after each request.

---

## 3. Build, Typecheck & Test Results

- **TypeScript Typecheck:** `node frontend/node_modules/typescript/bin/tsc -p frontend/tsconfig.json --noEmit --incremental false` → **Exit Code `0`** (run after final edit).
- **Next.js Production Build:** `npm --prefix frontend run build` → **Exit Code `0`** (22 routes compiled, run after final edit).
- **Pre-Edit Playwright Reproduction (`repro_timeline.py`):** Confirmed `GET /timeline` returned `200` with `journal` + `memory_event` items and reproduced the misclassification (`Memory Events: 2`, `Journal` missing) with `0` console/page errors.
- **Database Health & Authenticated Timeline Endpoint (post-restart with `NullPool`):**
  - `GET http://127.0.0.1:8000/health/db` → `200 {"status":"ok","database":"connected"}`
  - Authenticated `GET /timeline` → `200 {"items":[],"total_count":0}`
- **Post-Fix Playwright Timeline Verification (`repro_timeline_interactions.py`):** **PASSED (Exit Code `0`)**
  - Verified empty state (`All Chapters 0, Memory Events 0, Journal 0, Documents 0, Photos 0`, `"Your timeline is empty"`).
  - Verified populated state (`All Chapters 4, Memory Events 1, Journal 1, Documents 1, Photos 1` showing `Photo in Vault`, `flight_ticket.pdf`, `Beach Trip`, `Evening Note`).
  - Verified clicking `Evening Note` opened the chapter modal (`MODAL OPENED: Yes`), mobile viewport (`390x844`) had `MOBILE OVERFLOW: False`, and `PAGE_ERRORS: []`, `CONSOLE_ERRORS: []`, `BAD_RESPS: []`.
- **Phase 4B Memory Book Tests (`backend/tests/test_phase4b_memory_book.py`):** **PASSED (Exit Code `0`)** — 3/3 checks passed (Mocked Gemini, Real API/OCR/OnThisDay/Timeline/Search/Orbit, Playwright `/journal` + Full-Screen Book with 0 errors).
- **Phase 4A Core Integration Tests (`backend/tests/test_phase4a_core_integration.py`):** **PASSED (Exit Code `0`)** — 2/2 checks passed (`Workflows A, B, C, E + cross-user isolation` and `Browser deep-link (?highlight=) & Sign Out` with 0 console/page errors).

---

## 4. Supabase Pooler Configuration & Safety Assessment

- **Effective `DATABASE_URL` (sanitized):** `postgresql` (`psycopg2`) on `aws-1-ap-northeast-2.pooler.supabase.com:5432`, database `postgres`, empty query string (`QUERY: ""`) — i.e., **Supabase Session Pooler** (`pool_size: 15`).
- **Running Backend & Engine Verification:** Confirmed only one FastAPI `python.exe` process running (`task-3949` on port `8000`), `ENGINE_POOL: NullPool` active in `backend/utils/database.py`, and `get_db()` guarantees `db.close()` in `finally:`.
- **Transaction Pooler (`port 6543`) Assessment (no automatic switch performed):**
  - `DATABASE_URL` was left unchanged as requested.
  - Because this project uses synchronous `psycopg2` (not `asyncpg` or `psycopg3`), `psycopg2` does **not** use server-side prepared statements by default, so no `prepared_statements=False` connection-string or dialect flag adjustment is required if you choose to switch to Transaction Mode (`port 6543`).
  - However, Transaction Mode does not support session-scoped state across transactions (`SET` variables, `LISTEN`/`NOTIFY`, advisory locks). With `NullPool` and short request-scoped sessions, Session Mode (`5432`) is currently passing all health and integration checks cleanly.
