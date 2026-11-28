# LifeSphere Phase 3C — Remaining Core Module Integration Audit Report

**Date:** 2026-11-24  
**Scope:** Read-only architectural, security, database, backend, and frontend audit of all remaining LifeSphere core modules prior to Phase 3C implementation.  
**Constraint:** Preserve existing UI/UX, styling, layouts, and all completed Phase 1, 2A, 2B, 3A, and 3B implementations. Full UI/UX redesign is reserved for the final phase.

---

## Executive Summary

Across the 5 remaining module groups, **Search**, **Orbit AI Assistant**, and **LifeGrid Adaptive Household Twin** have substantive backend/frontend foundations with targeted bugs, schema drift, and missing persistence, whereas **Safe-to-Save** and the **4 LifeGrid lifestyle modules (Space Intelligence, Connect, FaceMatch Memories, ReHome Marketplace)** currently rely primarily on static/hardcoded backend responses, unauthenticated `get_optional_user` endpoints, and ephemeral React/Zustand state (including broken writes to the legacy `useLifeDataStore` that never reach PostgreSQL).

### Critical Cross-Cutting Findings
1. **Alembic vs ORM Schema Drift (High Risk):** [h5i6j7k8l9m0_add_lifegrid_digital_twin_tables.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/alembic/versions/h5i6j7k8l9m0_add_lifegrid_digital_twin_tables.py) is out of sync with [backend/models/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/models/lifegrid.py) across all 8 LifeGrid tables (`tariff_configurations`, `households`, `rooms`, `appliances`, `calibration_runs`, `simulation_scenarios`, `energy_devices`, `energy_readings`). Any fresh migration-built DB will fail authenticated LifeGrid ORM queries with `UndefinedColumn` / `NotNullViolation`.
2. **Unauthenticated `get_optional_user` Exposure:** Multiple endpoints in [backend/routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) (`/explain`, `/safe-to-save`, `/space-inventory`, `/connect-state`, `/rehome-listings`, `/overview`, `/simulate`, `/calibrate`, `/optimize`, `/devices/telemetry`) allow unauthenticated access and/or silently swallow invalid JWTs.
3. **Broken Legacy `useLifeDataStore` Writes:** [frontend/app/space/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/space/page.tsx) (`addUpcomingItem`) and [frontend/app/connect/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/connect/page.tsx) (`addMemory`) still write to [frontend/store/useLifeDataStore.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/store/useLifeDataStore.ts), while `/upcoming` and `/timeline` read strictly from PostgreSQL—causing silent data loss.
4. **Missing `UtilityRecord` Ingestion:** Gemini utility-bill analysis updates `Document` and creates a `Reminder`, but never inserts into `utility_records`.

---

## Module 1: Orbit AI Assistant

### Existing Frontend Components
- [frontend/app/chat/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/chat/page.tsx) (`OrbitPage`)
- [frontend/components/layout/Spotlight.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/layout/Spotlight.tsx) (global `⌘K`/`Ctrl+K` modal mounted in [AppShell.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/layout/AppShell.tsx))
- [frontend/store/useOrbitStore.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/store/useOrbitStore.ts) (`useOrbitStore`, `OrbitMessage`, `OrbitSimulationCard`)
- [frontend/services/apiService.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/services/apiService.ts) (`queryChat`, `explainLifeGridSimulation`, plus LifeGrid intent fetches)
- Unused/orphaned: [frontend/components/three/OrbitCore.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/three/OrbitCore.tsx)

### Existing Backend Routers, Services, Models & Schemas
- **Routers:** [backend/routers/chat.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/chat.py) (`POST /chat/query`), [backend/routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) (`POST /lifegrid/explain`)
- **Services:** [backend/services/rag_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/rag_service.py), [backend/services/gemini_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/gemini_service.py), [backend/services/embedding_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/embedding_service.py), [backend/services/graph_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/graph_service.py), [backend/services/sentiment_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/sentiment_service.py)
- **Schemas:** [backend/schemas/chat.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/schemas/chat.py) (`ChatQueryRequest`, `ChatQueryResponse`, `SourceReference`)
- **Models:** **None** for conversations/messages in [backend/models/__init__.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/models/__init__.py).

### APIs Currently Connected
- `POST /chat/query` (authenticated RAG single-turn)
- `POST /lifegrid/simulate` + `POST /lifegrid/explain` (Twin co-pilot queries)
- `GET /lifegrid/safe-to-save`, `/space-inventory`, `/connect-state`, `/rehome-listings` (routed via client-side keyword matching in `useOrbitStore`)

### Status Breakdown
- **Genuinely Working End-to-End:** Authenticated `POST /chat/query` -> Gemini embedding (`gemini-embedding-001`) -> pgvector `DocumentChunk` retrieval -> verified `GraphService` edge enrichment -> Gemini generation (`GEMINI_MODEL` with candidate fallbacks) -> document citation chips rendered in UI.
- **Partially Working:**
  - Citations render `document_title` only as static non-clickable `<span>` chips; `src.content` is ignored and there is no similarity score or deep-link to the document.
  - `POST /lifegrid/explain` works with Gemini but accepts client-supplied `simulation_summary` without DB verification.
  - Graph + Memory context enrichment works, but pulls unranked `MemoryEvent` rows (`.limit(10)` without `order_by`) and `edges[:12]` blindly.
- **Mock / Static / Ephemeral:**
  - **Conversation persistence:** Completely stateless on backend and ephemeral in-memory Zustand on frontend (lost on page reload).
  - Client-side `useOrbitStore` intent responses for Connect/FaceMatch hardcode `"Aman Gupta (@aman.ls) has 318 matched photos..."`; Space intent always searches `'winter'` or `belongings[1]` even when asked `"Where is my camera?"`.

### Database Dependencies & Missing Relationships
- Missing `ChatConversation` and `ChatMessage` tables (linked to `User.id`, storing `role`, `content`, `sources_json`, `memory_event_ids`, `sentiment_signal`, `created_at`).
- RAG does not query `Photo`, `Reminder` (directly), `Subscription`, or `UtilityRecord`.

### Authentication & User-Isolation Checks
- `POST /chat/query`: Enforces `get_current_user`, checks `payload.user_id == current_user.id` (403 on mismatch), scopes DB queries to `current_user.id` and `deleted_at == None`.
- **Gap:** `POST /lifegrid/explain` uses `get_optional_user`, allowing unauthenticated Gemini API usage.

### Bugs, Risks & Missing Functionality
1. **No rate limiting or input length caps:** `ChatQueryRequest.query` and `TwinExplanationRequest.question` have no `max_length`; one `/chat/query` triggers up to 3 Gemini calls (sentiment + embedding + generation) with no rate limiter.
2. **Graph HTTP overhead in RAG:** `RagService` calls `GraphService.get_user_graph`, which generates Supabase signed URLs over HTTP for every photo node even though RAG only needs node titles/edges.
3. **Naive LifeGrid trigger in `RagService`:** `"ac "` misses `"ac"` at end of query; hardcodes `ac_delta=2.0` and `wfh_days=5/2`.
4. **Frontend UX gaps:** `app/chat/page.tsx` never renders `actionCard`; neither `chat/page.tsx` nor `Spotlight.tsx` renders `sentimentSignal`; `sendMessage` leaks `"Please verify the FastAPI server on port 8000"` on 401/errors; no double-submit disable while `isThinking` is true; `map`/`graph` keyword immediately redirects to `/graph`.

### Implementation & Testing Plan
1. Add `ChatConversation` & `ChatMessage` models + additive Alembic migration + `GET /chat/conversations`, `GET /chat/conversations/{id}`, `POST /chat/query` (with `conversation_id` & history window), `DELETE /chat/conversations/{id}`.
2. Add `max_length=2000` validation, per-user rate limiting, `include_signed_urls=False` option on `GraphService.get_user_graph`, similarity cutoff (`cosine_distance <= 0.45`) + SQL keyword fallback + ranked `MemoryEvent` / `Reminder` / `Subscription` retrieval.
3. Require `get_current_user` on `POST /lifegrid/explain`.
4. Update `useOrbitStore`, `app/chat/page.tsx`, and `Spotlight.tsx` to load/persist conversations, make citation chips clickable (opening DocumentViewer/route), render `actionCard` cleanly, fix `isSpaceQuery` / hardcoded FaceMatch string, and handle 401/errors cleanly.
5. **Tests:** Unauthenticated `401` on `/chat/*`, conversation persistence across reload, cross-user isolation (`403`/`404`), RAG citation accuracy + rate/length guard, Playwright UI test.

---

## Module 2: Safe-to-Save / Financial Intelligence

### Existing Frontend Components
- [frontend/app/safe-to-save/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/safe-to-save/page.tsx)
- [frontend/services/apiService.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/services/apiService.ts) (`getSafeToSaveIntelligence`, `fetchAnalyticsDashboard`, `getSubscriptions`)
- [frontend/components/ui/LifeGridPrimitives.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/ui/LifeGridPrimitives.tsx) (`ProvenanceBadge`) & [frontend/styles/designTokens.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/styles/designTokens.ts) (`PROVENANCE_STYLES`)

### Existing Backend Routers, Services, Models & Schemas
- **Routers:** [backend/routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) (`GET /lifegrid/safe-to-save`), [backend/routers/analytics.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/analytics.py) (`GET /analytics/dashboard`), [backend/routers/subscriptions.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/subscriptions.py)
- **Services:** [backend/services/lifestyle_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/lifestyle_service.py)
- **Models:** `Subscription`, `Document`, `UtilityRecord` (no Safe-to-Save profile/goal models exist).

### APIs Currently Connected
- `GET /lifegrid/safe-to-save` is called by `app/safe-to-save/page.tsx` and `app/dashboard/page.tsx`.

### Status Breakdown
- **Genuinely Working End-to-End:** Active subscriptions (`GET /subscriptions`) and Phase 3B `/analytics/dashboard` monetary sums (`Decimal`).
- **Partially Working:** Electricity cost line item in `/lifegrid/safe-to-save` calls `LifeGridTwinService.run_what_if_simulation`, though it uses uncalibrated presets when unauthenticated.
- **Mock / Static / Demo Data:**
  - `GET /lifegrid/safe-to-save` returns hardcoded `fixed_essentials` (`exp-rent`: 32000, `exp-groceries`: 14500, `exp-subs`: 2849, `exp-storage`: 1800), hardcoded `variable_living_inr` (`18500`), hardcoded 3 `savings_goals`, and static 6-month seasonal adjustments (`+280`/`-140`), while **falsely tagging** groceries/subscriptions/storage as `DOCUMENT_EXTRACTED` and electricity as `CALIBRATED`.
  - Frontend `app/safe-to-save/page.tsx` silently falls back to hardcoded mock numbers on any API error with no error banner, has a 100% static "Virtual Round-Up Savings Planner" card (`+₹2,160/month`), and keeps slider inputs in ephemeral React state.

### Database Dependencies & Missing Relationships
- Missing `FinancialProfile` (user income, emergency buffer target months, current emergency fund, discretionary baseline) and `SavingsGoal` (title, target_amount, current_amount, target_date, priority) models linked to `User.id`.
- Missing `UtilityRecord` creation when Gemini analyzes `utility_bill` documents.

### Authentication & User-Isolation Checks
- `GET /lifegrid/safe-to-save` uses `get_optional_user` (unauthenticated access).
- `/analytics/dashboard` and `/subscriptions` strictly enforce `get_current_user` and user isolation.

### Bugs, Risks & Missing Functionality
1. **Float math & formula inconsistency in `/safe-to-save`:** Uses `float` instead of `Decimal`; `safe_to_save_monthly_inr` deducts `monthly_buffer_topup_inr`, whereas `forecast_6m` omits `monthly_buffer_topup_inr`; `savings_goals` enforce hardcoded floors (`>= 15000`) even when surplus is `<= 0`; query params lack `ge=0`.
2. **Broken `CALIBRATED` provenance badge:** `PROVENANCE_STYLES` in `designTokens.ts` does not define `'CALIBRATED'`, silently rendering as `SIMULATED`.
3. **Slider API spam & race conditions:** Every slider `onChange` triggers an un-debounced request without `AbortController`.
4. **Bugs in `LifestyleService.get_dashboard_analytics`:** `utility_trends_map` overwrites (`=`) instead of accumulating (`+=`) same-month bills; `shopping_amount` applies all-time spend to every month; `Decimal`/`datetime.strptime` at lines 182 & 188 lack `try/except`; `total_tracked_spend` can double-count if a utility bill exists in both `Document` and `UtilityRecord`.

### Implementation & Testing Plan
1. Add `FinancialProfile` and `SavingsGoal` models + additive Alembic migration; create `GET/PUT /lifegrid/safe-to-save/profile` and `POST/PATCH/DELETE /lifegrid/safe-to-save/goals`.
2. Refactor `GET /lifegrid/safe-to-save` to require `get_current_user`, compute with `Decimal`, pull real `Subscription` normalized monthly total + verified `Document`/`UtilityRecord` spend + real `LifeGridTwinService` electricity forecast, label verified DB totals `DOCUMENT_EXTRACTED` and user-entered estimates `USER_ESTIMATE`/`SIMULATED` honestly, and align `forecast_6m` math with `safe_to_save_monthly_inr`.
3. Fix `LifestyleService.get_dashboard_analytics` trend accumulation, date-scoped `shopping_amount`, safe `strptime`/`Decimal` guards, and double-count prevention.
4. Update `app/safe-to-save/page.tsx` with debounced + abortable fetches, persisted profile/goal saves, explicit error banner (no silent fake fallback), and `CALIBRATED` token fix in `designTokens.ts`.
5. **Tests:** Unauthenticated `401`, `Decimal` parity between `safe_to_save_monthly_inr` and month-1 forecast, subscription/document changes reflected in Safe-to-Save, goal CRUD persistence across reload, cross-user isolation.

---

## Module 3: LifeGrid / Adaptive Household Twin

### Existing Frontend Components
- [frontend/app/twin/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/twin/page.tsx)
- [frontend/components/twin/House3DCanvas.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/twin/House3DCanvas.tsx)
- [frontend/app/analytics/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/analytics/page.tsx) (GRIDMIND Energy Intelligence)
- [frontend/services/apiService.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/services/apiService.ts) (`fetchLifeGridPresets`, `fetchLifeGridOverview`, `simulateLifeGridWhatIf`, `calibrateLifeGridTwin`, `optimizeLifeGridSchedule`, `explainLifeGridSimulation`)
- Unused/orphaned: [frontend/components/twin/LivingWorldHero.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/twin/LivingWorldHero.tsx)

### Existing Backend Routers, Services, Models & Schemas
- **Router:** [backend/routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py)
- **Service:** [backend/services/lifegrid_twin_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/lifegrid_twin_service.py)
- **Models:** [backend/models/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/models/lifegrid.py), [backend/models/utility_record.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/models/utility_record.py)
- **Schemas:** [backend/schemas/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/schemas/lifegrid.py)
- **Migration:** [h5i6j7k8l9m0_add_lifegrid_digital_twin_tables.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/alembic/versions/h5i6j7k8l9m0_add_lifegrid_digital_twin_tables.py)

### APIs Currently Connected
- `GET /lifegrid/overview`, `POST /lifegrid/simulate`, `POST /lifegrid/calibrate`, `POST /lifegrid/optimize`, `POST /lifegrid/explain` (via `app/twin/page.tsx`). `GET /lifegrid/presets` is defined in `apiService.ts` but unused.

### Status Breakdown
- **Genuinely Working End-to-End:** Stateless/preset-based electricity kWh & slab billing simulation, schedule optimization, and provenance badges on `PRESET_CARDS`.
- **Partially Working:**
  - Authenticated household/appliance/calibration/tariff endpoints exist in `routers/lifegrid.py`, but are blocked by **migration-vs-ORM schema drift** and lack `DELETE /appliances/{id}`, `Room` CRUD, `PATCH /household`, and `SimulationScenario` persistence.
  - `UtilityRecord` model supports `electricity`, `water`, and `gas`, but Twin only filters `electricity` and no CRUD/ingestion creates `UtilityRecord` rows.
- **Mock / Static / Demo Data:**
  - `EnergyDevice`/`EnergyReading` telemetry falls back to hardcoded 12-point `SIMULATED_DEMO_STREAM`.
  - Calibration without a bill fabricates `ref_kwh = original_total_kwh * 1.11`.
  - New authenticated households are auto-seeded with `EXHIBITION_PRESETS["normal_working"]`.
  - `app/twin/page.tsx` hardcodes `PRESET_CARDS` and tariffs; `Sidebar.tsx` Settings (`defaultTariff`, `climateZone`) are local-only.

### Database Dependencies & Missing Relationships
- **Critical Schema Drift:** Migration `h5i6j7k8l9m0` vs `models/lifegrid.py` mismatch on all 8 tables (missing `user_id` on `tariff_configurations`/`calibration_runs`/`energy_devices`/`energy_readings`, mismatched column names like `fixed_monthly_charge` vs `fixed_charge_inr`, `star_rating` NOT NULL missing from ORM, `last_calibrated_at` missing from migration).
- Water & Gas records: `UtilityRecord` exists, but no Twin meter/tariff/unit-consumption model exists for water (liters/kL) or gas (SCM/cylinders).

### Authentication & User-Isolation Checks
- `POST /appliances`, `PATCH /appliances/{id}`, `POST /tariffs` enforce `get_current_user` and ownership.
- **Gaps:** `get_tariff_by_code` queries `TariffConfiguration.code` without `user_id` scoping (cross-user custom tariff leak); `overview`/`simulate`/`calibrate`/`optimize`/`explain`/`devices/telemetry` use `get_optional_user`.

### Bugs, Risks & Missing Functionality
1. `evaluate_scenario_breakdown` iterates over hardcoded `DEFAULT_ROOMS_LAYOUT` instead of DB `Room` rows, omitting custom-room appliances.
2. `WhatIfSimulationRequest.monthly_budget_inr` defaults to `3000.0`, overriding persisted `Household.monthly_budget_inr` when omitted.
3. ToD off-peak discount uses post-slab `avg_rate`; `tod_peak_multiplier` is never applied.
4. `today_accumulated_kwh` sums latest 12 telemetry readings regardless of date.
5. Frontend `app/twin/page.tsx` swallows `/simulate` and `/overview` errors silently, spams un-debounced requests on slider drag, ignores deep-link query/hash params (`/twin#appliances`, `?focus=calibration`), and `House3DCanvas` slices `roomAppliances.slice(0, 3)`.

### Implementation & Testing Plan
1. Inspect live PostgreSQL schema vs `models/lifegrid.py` and write a non-destructive additive Alembic migration reconciling all 8 LifeGrid tables cleanly.
2. Scope `get_tariff_by_code` by `user_id` (or system preset `user_id IS NULL`), fix `monthly_budget_inr` `None` default, fix DB `Room` iteration in `evaluate_scenario_breakdown`, persist `SimulationScenario` runs, and add `PATCH /lifegrid/household`, `DELETE /lifegrid/appliances/{id}`, `Room` CRUD, and `UtilityRecord` (`electricity`/`water`/`gas`) CRUD + auto-ingestion from Gemini `utility_bill` analysis.
3. Require `get_current_user` on user-data mutations/reads (keep explicit `demo=true` preset mode isolated).
4. Wire frontend `/twin` (room/appliance/utility bill management, error states, debounced + abortable simulation, deep-link focus) and `Sidebar` settings persistence.
5. **Tests:** Migration schema verification, authenticated household/room/appliance/utility CRUD + reload persistence, electricity/water/gas tracking, cross-user tariff isolation, calibration with real `UtilityRecord`.

---

## Module 4: Search

### Existing Frontend Components
- [frontend/components/layout/SearchOverlay.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/components/layout/SearchOverlay.tsx) (mounted in `AppShell.tsx`, triggered from `TopBar.tsx` and `Sidebar.tsx`)
- [frontend/store/useSearchStore.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/store/useSearchStore.ts)
- [frontend/services/apiService.ts](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/services/apiService.ts) (`searchVault`)

### Existing Backend Routers, Services, Models & Schemas
- **Router:** [backend/routers/search.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/search.py) (`GET /search`)
- **Service:** [backend/services/search_service.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/services/search_service.py) (`hybrid_search`)
- **Schema:** [backend/schemas/search.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/schemas/search.py)

### APIs Currently Connected
- `GET /search?query=...&limit=15`

### Status Breakdown
- **Genuinely Working End-to-End:** Authenticated debounced search across `Document` (title/summary/text + pgvector), `MemoryEvent`, and `Photo` (caption/location), with clean 401 prompt in `SearchOverlay`.
- **Partially Working:**
  - Navigation routes only to top-level pages (`/documents`, `/photos`, `/timeline`) with no deep-linking to the selected item.
- **Mock / Static / Ephemeral:**
  - `useSearchStore.recentSearches` initializes with 4 hardcoded demo queries and is ephemeral in-memory only.

### Database Dependencies & Missing Relationships
- **Missing searched entities:** `Reminder` (`title`, `notes`, `description`), `Subscription` (`name`, `category`), `UtilityRecord` (`provider_name`, `utility_type`), `Circle` (`name`), and `Document.metadata_json` vendor/invoice search.

### Authentication & User-Isolation Checks
- `GET /search` strictly enforces `get_current_user`, rejects `user_id != current_user.id` with `403`, and filters all SQL/vector queries by `user_id` and `deleted_at == None`.

### Bugs, Risks & Missing Functionality
1. **CRITICAL (`search_service.py:137`):** Calls `logger.warning(...)` in the vector fallback `except` block, **but `logger` is never defined** (`NameError` -> HTTP 500 if embedding/pgvector fails).
2. **Ranking & multi-chunk bugs (`search_service.py:114-135`):** Vector search has no `cosine_distance` cutoff and assigns fixed `0.90`/`0.95` scores (unrelated chunks outrank exact `MemoryEvent`/`Photo` matches); second chunk of a matched doc overwrites snippet and boosts score.
3. **Stale signed URLs:** Returns raw `file_url` without refreshing Supabase signed URLs.
4. **Frontend type mapper bug (`SearchOverlay.tsx:123-128`):** Collapses all types except `memory_event` and `photo` into `'document'` -> `/documents`.
5. **Shortcut conflict (`⌘K`):** TopBar/Sidebar advertise `⌘K` for Search, but `⌘K` opens Orbit `Spotlight` instead of `SearchOverlay`.

### Implementation & Testing Plan
1. Fix `logger = logging.getLogger(__name__)` in `search_service.py`, add cosine distance threshold, fix multi-chunk score/snippet overwrite, escape `ILIKE` wildcards, refresh signed URLs for documents/photos, and add `Reminder`, `Subscription`, and `UtilityRecord` search.
2. Update `SearchOverlay.tsx` type mapping + deep-link navigation (`/documents?id=...`, `/photos?id=...`, `/timeline?id=...`, `/upcoming?id=...`, `/subscriptions?id=...`) and remove hardcoded demo `recentSearches` (persist user's actual recent searches in `localStorage`). Resolve `⌘K` vs `⌘/` shortcut labeling cleanly.
3. **Tests:** Unauthenticated `401`, cross-user isolation, vector-failure SQL fallback (no 500 `NameError`), searching documents/photos/memories/reminders/subscriptions, Playwright SearchOverlay open/result click navigation.

---

## Module 5: Remaining LifeGrid Modules (Space, Connect, FaceMatch Memories, ReHome)

| Sub-Module | Frontend Location | Backend Location | Current Status | Auth & Isolation | Missing / Bugs |
|---|---|---|---|---|---|
| **Space Intelligence** | [app/space/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/space/page.tsx) | `GET /lifegrid/space-inventory` in [routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) | Static hardcoded JSON + local React state mutations | `get_optional_user` (unauthenticated, ignores user) | No DB models (`BelongingItem`, `StorageBox`, `ExternalStorage`), no CRUD, `handleScheduleRetrieval` writes to dead `useLifeDataStore` instead of `/reminders` API. |
| **Connect** | [app/connect/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/connect/page.tsx) | `GET /lifegrid/connect-state` in [routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) *(separate from real `/circles`)* | Static hardcoded JSON + local React state mutations | `get_optional_user` (unauthenticated, ignores user) | No thread/message/shared-asset DB models; disconnected from `Circles` (`/circles`); `"Save to My Memories"` writes to dead `useLifeDataStore` instead of `/timeline` API; invite is toast-only. |
| **FaceMatch Memories** | Embedded in [app/connect/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/connect/page.tsx) (`#facematch`); [app/photos/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/photos/page.tsx) has zero FaceMatch | Hardcoded dict inside `GET /lifegrid/connect-state` | Static hardcoded JSON + local React state toggles | `get_optional_user` (unauthenticated) | No face detection/embedding library or models (`FaceProfile`, `FaceMatchReview`, `FaceConsent`); `"Delete Face Profile"` & `"Revoke Access"` do nothing on backend; `guardianLockEnabled` is dead state. |
| **ReHome Marketplace** | [app/rehome/page.tsx](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/frontend/app/rehome/page.tsx) | `GET /lifegrid/rehome-listings` in [routers/lifegrid.py](file:///c:/Users/Guntass%20Kaur/New%20folder%20(19)/boi/Dineva/dineva/New%20folder/simplifymoney/Lifesphere/backend/routers/lifegrid.py) | Static hardcoded JSON + local React state mutations | `get_optional_user` (unauthenticated) | No DB models (`ReHomeListing`, `ReHomeExchange`), no create/status/delete APIs, `Chat in Connect` drops listing/seller context, `CANCELLED` status has no UI trigger. |

### Implementation & Testing Plan for Module 5
1. **Space Intelligence:** Add `StorageBox`, `BelongingItem`, `ExternalStorageUnit` models + additive migration; implement authenticated CRUD (`/lifegrid/space/*`) with user isolation; wire `app/space/page.tsx` to real APIs and replace `useLifeDataStore.addUpcomingItem` with `apiService.createReminder`.
2. **Connect + Circles Integration:** Add `ConnectThread`, `ConnectMessage`, `SharedMemoryAccess` models linked to `User` / `Circle` + authenticated endpoints (`/lifegrid/connect/*`); wire `app/connect/page.tsx` to real threads/messages, `apiService.inviteCircleMember` / circle sync, and `apiService.createTimelineEvent` for `"Save to My Memories"`.
3. **FaceMatch Memories:** Add `FaceProfile`, `FaceMatchCandidate`, `FaceConsentGrant` models + authenticated consent/enrollment/review/revoke/purge endpoints. *(Note: Real biometric facial vector matching requires either Gemini Vision person-matching / explicit face-embedding library installation; until approved/installed, clearly separate consent & metadata governance persistence from AI face-matching jobs rather than faking vector purges.)*
4. **ReHome Marketplace:** Add `ReHomeListing` & `ReHomeInquiry` models + authenticated CRUD & lifecycle (`AVAILABLE`/`RESERVED`/`COMPLETED`/`CANCELLED`) + `Space` unused-item linking + `Connect` inquiry thread creation.
5. **Tests:** Full API + Playwright reload persistence, cross-user isolation, and cross-module verification (Space retrieval -> `/upcoming` Reminder; Connect save -> `/timeline` Event; ReHome -> Connect thread).

---

## Prioritized Implementation Sequence

Based on dependencies, security risk, and core OS value:

1. **Priority 1 — Search Fixes & Expansion (`Phase 3C-1`):**
   - Immediate critical bug fix (`search_service.py` `logger` `NameError`), ranking/snippet fix, `Reminder`/`Subscription`/`UtilityRecord` inclusion, and `SearchOverlay` type mapping + deep-link navigation + shortcut clarity. Low schema risk, high daily utility.
2. **Priority 2 — LifeGrid Twin Schema Reconciliation & Core Twin Backend (`Phase 3C-2`):**
   - **Blocker for Twin & Safe-to-Save:** Reconcile Alembic migration `h5i6j7k8l9m0` with `models/lifegrid.py`, fix `get_tariff_by_code` user isolation, add `UtilityRecord` (`electricity`/`water`/`gas`) CRUD + Gemini `utility_bill` auto-ingestion, `Household`/`Room`/`Appliance` CRUD, and `SimulationScenario` persistence.
3. **Priority 3 — Safe-to-Save & Analytics Financial Truth (`Phase 3C-3`):**
   - Depends on Priority 2 (`LifeGridTwinService` + `UtilityRecord`) and Phase 3A (`Subscription`). Fix `LifestyleService.get_dashboard_analytics` bugs, add `FinancialProfile` + `SavingsGoal` persistence, enforce `get_current_user` & `Decimal` math on `/safe-to-save`, and fix `CALIBRATED` token + debounced frontend.
4. **Priority 4 — Orbit AI Assistant Persistence & Grounded RAG (`Phase 3C-4`):**
   - Depends on Priority 1–3 so Orbit can query real persisted Twin, Safe-to-Save, Reminder, and Search context. Add `ChatConversation` & `ChatMessage` persistence, `max_length`/rate guards, `get_current_user` on `/lifegrid/explain`, clickable citation links, and removal of hardcoded `useOrbitStore` responses.
5. **Priority 5 — Space Intelligence, ReHome, Connect & FaceMatch (`Phase 3C-5`):**
   - Additive DB models & authenticated APIs for Space -> ReHome -> Connect (bridged with Phase 3A `Circles` and Phase 1 `Reminders`/`Timeline`) -> FaceMatch consent/review governance.
6. **Final Dedicated Phase (Post-3C/3D):** Complete LifeSphere UI/UX Redesign across all verified functional modules.
