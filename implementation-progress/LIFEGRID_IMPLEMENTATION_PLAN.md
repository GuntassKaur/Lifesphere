# LIFEGRID — Phased Implementation Plan

**Product:** **LIFEGRID — Life-Aware Predictive Digital Twin**  
**Strategy:** Preserve and harden all existing LifeSphere capabilities while delivering the **Adaptive Household Twin**, **GRIDMIND Energy Intelligence**, and **What-If Living Simulator** as a vertical, end-to-end production slice.

---

## Phase 1: Foundation & Existing LifeSphere Crash Fixes (Immediate)
1. **Fix Existing Backend Runtime Crashes (`AttributeError: 'str' object has no attribute 'value'`):**
   * `backend/routers/dashboard.py` — handle both `str` and `Enum` for `document_type`.
   * `backend/services/lifestyle_service.py` — handle both `str` and `Enum` for `utility_type`.
   * `backend/services/timeline_service.py` — handle both `str` and `Enum` for `document_type`.
2. **Mount `<DocumentViewer />` in `frontend/components/documents/DocumentsVault.tsx`:**
   * Ensure clicking any document card opens the document inspection drawer cleanly.

---

## Phase 2: Adaptive Household Twin Engine & Database Models (Core Innovation Slice)
1. **Structured SQLAlchemy Models (`backend/models/lifegrid.py`):**
   * Implement `Household`, `Room`, `Appliance`, `TariffConfiguration`, `CalibrationRun`, `SimulationScenario`, `EnergyDevice`, and `EnergyReading` with explicit `data_origin` (`MEASURED`, `DOCUMENT_EXTRACTED`, `USER_ESTIMATE`, `MODEL_DERIVED`, `SIMULATED`), `confidence`, units, and timestamps.
   * Create non-destructive tables via SQLAlchemy metadata / migration on startup or script so existing 8 tables are untouched and all new tables are live in Supabase PostgreSQL.
2. **Deterministic Python Quantitative Engine (`backend/services/lifegrid_twin_service.py`):**
   * **Appliance Baseline Calculator:** $\text{kWh} = \frac{W \times h \times d \times \alpha}{1000}$ with WFH-day and occupancy scaling.
   * **Configurable Multi-Slab Tariff Engine:** Progressive slabs (`0–100`, `101–200`, `201–400`, `400+ kWh`), fixed charges (`₹`), electricity duty (`%`), and time-of-day modifiers. Includes 3 realistic Indian state/metro tariff presets (*Standard Domestic Progressive*, *Metro Time-of-Day Smart Tariff*, *High-Consumption Urban Slab*) plus custom user tariff creation.
   * **Bounded Digital Twin Calibration Engine:** Calibrates uncertain appliance operating hours against actual historical electricity bills (`utility_records` where `utility_type == 'electricity'` or user-entered bill kWh) without ever altering rated power (`W`) or `MEASURED` sensor readings.
   * **What-If Scenario Simulation Engine:** Evaluates **Baseline**, **Modified**, and **Recommended** scenarios across AC hours, fan hours, lighting/washing-machine schedules, WFH days, occupancy, tariff choice, and monthly budget (`₹`), outputting consumption (`kWh`), uncertainty bounds (`[low_kwh, high_kwh]`), cost (`₹`), delta kWh, delta INR, slab breakdown, assumptions, and confidence.
   * **Constraint-Based Appliance Scheduling Optimiser:** Generates 3 feasible schedules (*Comfort-Preserving Off-Peak Shift*, *Balanced Budget-Fit Plan*, *Maximum Efficiency Eco Plan*) that strictly respect essential comfort constraints.
   * **Three Preconfigured Exhibition Demo Scenarios (`is_demo=True`, `data_origin="SIMULATED"`):**
     1. `normal_working`: *Normal Working Household*
     2. `work_from_home`: *Work-From-Home Household*
     3. `high_energy`: *High-Energy-Consumption Household*
   * **Optional ESP32 Energy Node Telemetry Ingestion & Simulator:** Validates device readings (`power_watts`, `voltage_v`, `current_a`, `sequence_num`), deduplicates out-of-order packets, and provides clearly labelled simulated demo readings when physical hardware is offline.

---

## Phase 3: Documented FastAPI Endpoints & Orbit AI Quantitative Grounding
1. **FastAPI Router (`backend/routers/lifegrid.py` registered in `backend/main.py`):**
   * `GET /lifegrid/overview` — Unified LIFEGRID dashboard payload combining personal intelligence + household twin status + historical electricity bills (`utility_records`) + calibration state + recommendations + ESP32 sensor status.
   * `GET /lifegrid/presets` — Returns the 3 exhibition demonstration presets (`normal_working`, `work_from_home`, `high_energy`) and available configurable tariff structures.
   * `POST /lifegrid/calibrate` — Runs bounded Digital Twin calibration against historical electricity bill units (`kWh`) and persists the calibration run.
   * `POST /lifegrid/simulate` — Executes deterministic Python What-If simulation comparing **Baseline**, **Modified**, and **Recommended** scenarios with full provenance and uncertainty intervals.
   * `POST /lifegrid/optimize` — Runs constraint-based appliance scheduling optimisation returning multiple feasible schedules.
   * `POST /lifegrid/appliances` / `PATCH /lifegrid/appliances/{appliance_id}` — Add or update household appliances and room assignments.
   * `POST /lifegrid/tariffs` — Create custom slab-based electricity tariff configuration.
   * `POST /lifegrid/explain` — Grounds Orbit AI (`Gemini 2.5 Flash`) strictly in the deterministic Python simulation output and historical bill records to explain *why* costs changed and *how* recommended adjustments work, without letting the LLM invent numbers.
   * `POST /lifegrid/devices/readings` & `GET /lifegrid/devices/telemetry` — ESP32 Energy Node ingestion and clearly labelled simulated telemetry stream.

---

## Phase 4: Interactive Frontend — Adaptive Household Twin & What-If Living Simulator
1. **Navigation & Unified Branding (`frontend/components/layout/Sidebar.tsx`, `TopBar.tsx`):**
   * Surface **LIFEGRID** navigation including **Adaptive Twin & Simulator (`/twin`)** alongside Overview (`/dashboard`), Energy & Analytics (`/analytics`), Documents (`/documents`), Timeline (`/timeline`), Memory Graph (`/graph`), Reminders (`/upcoming`), and Orbit AI.
2. **Interactive What-If Living Simulator & 2D Floor-Plan (`/twin` — `frontend/app/twin/page.tsx`):**
   * **2D Interactive Household Floor-Plan:** Clickable rooms (*Living Room*, *Master Bedroom*, *Study / WFH Office*, *Kitchen*, *Utility / Bath*) displaying room-wise kWh share, selectable appliances, rated wattage (`W`), daily hours, duty factor, and `DataOrigin` provenance badge (`MEASURED`, `DOCUMENT_EXTRACTED`, `USER_ESTIMATE`, `MODEL_DERIVED`, `SIMULATED`).
   * **Exhibition Scenario Selector:** Instant toggle between the User's Live Household Twin and the 3 Exhibition Presets (*Normal Working Household*, *Work-From-Home Household*, *High-Energy Household*).
   * **Interactive What-If Controls:** Sliders & selectors for AC operating hours, Fan operating hours, Lighting & Washing Machine schedule shifts, Work-From-Home days (`0–7`), Occupants (`1–6`), Tariff Slab Configuration, and Monthly Energy Budget (`₹`).
   * **Scenario Comparison Visualisation:** Side-by-side **Baseline vs. Modified vs. Recommended** cards and Recharts bar/area breakdowns (kWh, `₹` INR, Slab-wise cost, Uncertainty band `[low, high]`, Budget utilization `%`).
   * **Digital Twin Calibration Panel:** One-click calibration against actual electricity bills from `utility_records` (or custom bill kWh input) showing before/after appliance hours and residual error `%`.
   * **Constraint-Based Optimiser & Orbit AI Explanation:** Displays the 3 feasible optimisation schedules and an interactive **"Ask Orbit AI to Explain"** panel backed by `/lifegrid/explain`.

---

## Phase 5: Automated Testing & Verification
1. **Unit & Integration Test Suite (`backend/tests/test_lifegrid_twin.py`):**
   * Appliance energy formula accuracy tests.
   * Progressive slab tariff + fixed charge + tax calculation tests.
   * Bounded Digital Twin calibration tests (verifying known wattages and `MEASURED` values are never mutated).
   * What-If scenario comparison and uncertainty interval tests.
   * Constraint-based scheduling optimiser tests (verifying essential comfort constraints are respected).
   * FastAPI `/lifegrid/*` endpoint integration tests.

