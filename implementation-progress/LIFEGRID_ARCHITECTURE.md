# LIFEGRID — System & Digital Twin Architecture

**Product:** **LIFEGRID — Life-Aware Predictive Digital Twin**  
**Tagline:** *Understand Your Home Today. Simulate Your Choices Tomorrow.*

---

## 1. High-Level Tri-System Architecture

LIFEGRID unifies three tightly coupled intelligence layers over a shared FastAPI + Supabase PostgreSQL + `pgvector` backend:

```mermaid
flowchart TD
    subgraph Personal["1. LifeSphere — Personal Intelligence"]
        DOC["Document Vault & OCR (PDF/Bills)"]
        MEM["Memory Events & LifeStream"]
        REM["Smart Reminders & Subscriptions"]
        RAG["pgvector 384-d RAG Vault"]
    end

    subgraph Energy["2. GRIDMIND — Energy Intelligence"]
        BILLS["Electricity Bill History (utility_records)"]
        TARIFF["Configurable Multi-Slab Tariff Engine"]
        ESP32["Optional ESP32 Energy Node / Telemetry"]
        ANOM["Spike & Anomaly Detection"]
    end

    subgraph Twin["3. Adaptive Household Twin (Core Innovation)"]
        STATE["Structured Household + Rooms + Appliances"]
        PROV["5-Tier Provenance & Confidence Engine"]
        CALIB["Bounded Digital Twin Calibration Engine"]
        SIM["Deterministic Python What-If Simulator"]
        OPT["Constraint-Based Scheduling Optimiser"]
    end

    DOC -->|"Extracts kWh, INR, Bill Date"| BILLS
    BILLS -->|"Historical Ground Truth"| CALIB
    ESP32 -->|"Measured Watt/kWh Telemetry"| STATE
    STATE --> CALIB
    CALIB -->|"Calibrated Appliance Hours"| SIM
    TARIFF --> SIM
    SIM -->|"Baseline vs Modified vs Recommended"| OPT
    SIM -->|"Deterministic Evidence"| ORBIT["Orbit AI (Personal + Energy Co-Pilot)"]
    RAG --> ORBIT
```

---

## 2. Five-Tier Data Provenance & Epistemic Hygiene (`A–E`)

Every quantitative parameter and output in LIFEGRID carries an explicit `DataOrigin` provenance classification, unit, timestamp, and confidence score $\in [0.0, 1.0]$:

| Code | Enum Value | Meaning | Typical Confidence | Example |
| :--- | :--- | :--- | :--- | :--- |
| **A** | `MEASURED` | Direct reading from calibrated ESP32 CT sensor or smart plug | `0.92 – 0.99` | ESP32 Node instantaneous power (`1420 W`) |
| **B** | `DOCUMENT_EXTRACTED` | Extracted from uploaded electricity bill PDF/image via OCR + Gemini | `0.85 – 0.95` | Monthly billed energy (`342 kWh`, `₹2,840`) |
| **C** | `USER_ESTIMATE` | Explicitly entered or adjusted by the household user | `0.70 – 0.85` | User-specified AC usage (`6.0 hrs/day`) |
| **D** | `MODEL_DERIVED` | Inferred by the Digital Twin Calibration Engine within bounded limits | `0.65 – 0.88` | Calibrated AC usage (`6.4 hrs/day` after bill match) |
| **E** | `SIMULATED` | Hypothetical What-If scenario or preconfigured exhibition preset | `0.60 – 0.85` | Simulated WFH scenario (`+2 hrs AC/day`) |

**Strict Epistemic Rule:** A model assumption (`MODEL_DERIVED` or `SIMULATED`) is **never** labelled as `MEASURED`.

---

## 3. Quantitative Mathematical Models (Pure Python, Zero LLM Math)

### 3.1 Appliance-Level Baseline Energy Model

For each appliance $i \in \{1, \dots, N\}$ in a billing period of $D$ days (default $D = 30$):

$$\text{E}_i\ (\text{kWh/month}) = \frac{P_i \times h_i \times d_i \times \alpha_i}{1000}$$

where:
* $P_i$: Rated power in Watts ($\text{W}$)
* $h_i$: Average operating hours per active day ($\text{hrs/day}$)
* $d_i$: Active days per month ($D \times \frac{\text{days\_per\_week}_i}{7}$, modulated by WFH days and occupancy factor)
* $\alpha_i \in (0, 1]$: Duty cycle / compressor load factor (e.g., `0.72` for inverter AC thermostat cycling, `0.35` for refrigerator compressor duty cycle, `1.0` for resistive/lighting loads)

Total household monthly baseline energy:

$$E_{\text{baseline}} = \sum_{i=1}^{N} E_i$$

### 3.2 Bounded Digital Twin Calibration Engine

Given actual historical electricity bill consumption $E_{\text{bill}}\ (\text{kWh})$ for a $D$-day billing cycle:
1. Partition appliances into **Fixed / Known Loads** (measured via sensor or high-confidence fixed duty cycle, such as refrigerator) and **Adjustable Loads** (appliances with usage uncertainty $u_i = 1 - \text{confidence}_i > 0$ and plausible daily operating bounds $[h_{i,\min}, h_{i,\max}]$).
2. Compute discrepancy $\Delta E = E_{\text{bill}} - E_{\text{baseline}}$.
3. Distribute $\Delta E$ across adjustable appliances proportionally to their uncertainty weight $w_i = u_i \cdot P_i \cdot \alpha_i$, clamping each adjusted operating duration $\hat{h}_i$ strictly to $[h_{i,\min}, h_{i,\max}]$:
   $$\hat{h}_i = \operatorname{clip}\!\left(h_i + \Delta h_i,\; h_{i,\min},\; h_{i,\max}\right)$$
4. **Never** modify rated wattage $P_i$ or `MEASURED` sensor readings to force a fit. If a residual gap remains after hitting physical bounds, report the unexplained residual kWh and prompt the user for missing appliances or seasonal load changes.

### 3.3 Configurable Progressive Slab-Based Tariff Engine

For total monthly consumption $E\ (\text{kWh})$ and a `TariffConfiguration` consisting of ordered slabs $S_k = [\underline{u}_k, \overline{u}_k]$ at rate $r_k\ (\text{₹/kWh})$, fixed monthly charge $F\ (\text{₹})$, electricity duty rate $\tau \in [0, 1]$, and optional time-of-day peak/off-peak modifiers:

$$C_{\text{energy}}(E) = \sum_{k} \max\!\left(0,\; \min(E, \overline{u}_k) - \underline{u}_k\right) \cdot r_k$$

$$C_{\text{total}}(E) = \left(C_{\text{energy}}(E) + F\right) \cdot (1 + \tau)$$

### 3.4 Uncertainty Quantification

For each appliance $i$ with confidence $c_i \in [0, 1]$, the relative half-width uncertainty is $\epsilon_i = \max(0.05,\; 0.35 \times (1 - c_i))$. Aggregated household consumption range is reported as:

$$\left[E_{\text{low}},\; E_{\text{high}}\right] = \left[\sum_{i} E_i (1 - \epsilon_i),\; \sum_{i} E_i (1 + \epsilon_i)\right]$$

### 3.5 Deterministic Constraint-Based Scheduling Optimiser

Given a user's monthly budget $B_{\text{target}}\ (\text{₹})$, tariff slabs + time-of-day windows, and per-appliance comfort constraints (`is_essential`, `min_daily_hours`, `preferred_window`, `shiftable_to_off_peak`):
* Generates **3 distinct feasible schedules** without violating any essential comfort or safety constraint:
  1. **Option 1 — Comfort-Preserving Off-Peak Shift:** Preserves 100% of daily operating hours while shifting flexible loads (washing machine, geyser pre-heat, EV/dishwasher) to off-peak hours and optimising AC thermostat setpoints (`24°C → 25°C` duty factor reduction).
  2. **Option 2 — Balanced Budget-Fit Plan:** Trims non-essential discretionary runtime within user-allowed comfort bounds to bring estimated monthly expenditure within `budget_inr`.
  3. **Option 3 — Maximum Efficiency Eco Plan:** Minimizes kWh and slab crossover (keeping total kWh below the highest marginal tariff slab threshold where feasible while respecting `min_daily_hours`).

---

## 4. Database Schema Design (`LIFEGRID` Structured Entities)

In addition to existing LifeSphere tables (`users`, `documents`, `document_chunks`, `memory_events`, `photos`, `reminders`, `utility_records`), LIFEGRID introduces structured SQLAlchemy tables (`backend/models/lifegrid.py`):

1. `households` — `id`, `user_id` (FK `users.id`), `name`, `city`, `climate_zone`, `occupants_count`, `work_from_home_days`, `monthly_budget_inr`, `floor_area_sqft`, `tariff_id`, `data_origin`, `confidence`, `is_demo`, `created_at`, `updated_at`.
2. `rooms` — `id`, `household_id` (FK `households.id`), `name`, `room_type`, `floor_plan_x`, `floor_plan_y`, `floor_plan_w`, `floor_plan_h`, `created_at`.
3. `appliances` — `id`, `household_id` (FK `households.id`), `room_id` (FK `rooms.id`), `name`, `category`, `rated_power_watts`, `daily_hours`, `min_daily_hours`, `max_daily_hours`, `days_per_week`, `duty_cycle`, `is_essential`, `is_shiftable`, `preferred_window`, `data_origin`, `confidence`, `last_calibrated_at`, `created_at`, `updated_at`.
4. `tariff_configurations` — `id`, `user_id` (nullable for system presets), `name`, `provider`, `region`, `currency`, `fixed_charge_inr`, `tax_percent`, `slabs_json`, `tod_rules_json`, `data_origin`, `effective_from`, `created_at`.
5. `calibration_runs` — `id`, `household_id` (FK `households.id`), `user_id`, `reference_bill_kwh`, `reference_bill_amount_inr`, `billing_days`, `original_estimated_kwh`, `calibrated_estimated_kwh`, `residual_error_pct`, `parameter_adjustments_json`, `confidence_after`, `created_at`.
6. `simulation_scenarios` — `id`, `household_id` (FK `households.id`), `user_id`, `name`, `preset_key`, `is_demo`, `modifications_json`, `baseline_kwh`, `modified_kwh`, `recommended_kwh`, `baseline_cost_inr`, `modified_cost_inr`, `recommended_cost_inr`, `uncertainty_low_kwh`, `uncertainty_high_kwh`, `assumptions_json`, `model_version`, `confidence`, `created_at`.
7. `energy_devices` — `id`, `household_id` (FK `households.id`), `user_id`, `device_name`, `hardware_type` (`ESP32_SCT013`), `device_token_hash`, `status`, `calibration_factor`, `last_seen_at`, `created_at`.
8. `energy_readings` — `id`, `device_id` (FK `energy_devices.id`), `household_id`, `recorded_at`, `power_watts`, `voltage_v`, `current_a`, `energy_kwh`, `data_origin` (`MEASURED` vs `SIMULATED`), `sequence_num`, `created_at`.

