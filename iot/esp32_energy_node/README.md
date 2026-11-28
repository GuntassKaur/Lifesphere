# LIFEGRID — Optional ESP32 Energy Node (GRIDMIND IoT Telemetry Layer)

> **Important Note:** The entire **LIFEGRID — Life-Aware Predictive Digital Twin** web and backend platform operates **100% standalone without hardware attached**. When no physical ESP32 device is streaming telemetry, LIFEGRID automatically labels the telemetry stream as `SIMULATED` and relies on `DOCUMENT_EXTRACTED` utility bills, `USER_ESTIMATE` appliance schedules, and `MODEL_DERIVED` bounded calibration.

---

## 1. Hardware Architecture

```mermaid
flowchart LR
    AC["230V AC Mains Line"] --> CT["SCT-013-030 Non-Invasive CT Clamp (30A)"]
    AC --> ZMPT["ZMPT101B AC Voltage Sensor"]
    CT --> ADS["ESP32 ADC1 (GPIO 34)"]
    ZMPT --> ADS2["ESP32 ADC1 (GPIO 35)"]
    ADS --> ESP["ESP32-WROOM-32 Microcontroller"]
    ADS2 --> ESP
    ESP -->|"HTTPS POST /lifegrid/devices/telemetry"| API["LIFEGRID FastAPI Backend"]
    API --> DB[("Supabase PostgreSQL (energy_readings)")]
    DB --> TWIN["Adaptive Household Digital Twin"]
```

### Bill of Materials (BOM)
| Component | Specification | Purpose |
| :--- | :--- | :--- |
| **Microcontroller** | ESP32-WROOM-32 DevKit V1 | Wi-Fi + Dual-core 240MHz RMS sampling |
| **Current Sensor** | SCT-013-030 (30A / 1V) Non-Invasive Split-Core CT | Measures AC RMS current (`current_a`) safely without cutting mains wires |
| **Voltage Sensor** | ZMPT101B Single-Phase AC Voltage Module | Measures AC RMS voltage (`voltage_v`) & phase angle |
| **Burden Circuit** | 2x 10kΩ bias resistors + 10µF capacitor (3.3V midpoint) | Shifts AC waveform to 1.65V DC offset for ESP32 ADC1 |

---

## 2. JSON Telemetry Packet Schema

Every 10 seconds, the ESP32 node computes true RMS voltage, RMS current, real instantaneous power ($W$), and cumulative energy ($\text{kWh}$), and sends an HTTP JSON payload tagged with `data_origin: "MEASURED"`:

```json
{
  "device_id": "ESP32-LIFEGRID-NODE-01",
  "household_id": "a6be4c2e-7b9d-4c88-90b3-55219d0f0001",
  "voltage_v": 231.4,
  "current_a": 3.12,
  "instantaneous_power_watts": 685.8,
  "power_factor": 0.95,
  "cumulative_kwh": 14.82,
  "data_origin": "MEASURED"
}
```

---

## 3. How `MEASURED` Telemetry Calibrates the Digital Twin

1. **Provenance Promotion (`SIMULATED` $\rightarrow$ `MEASURED`):** As soon as `energy_readings` receives a recent packet from `ESP32-LIFEGRID-NODE-01`, the Digital Twin dashboard badge automatically transitions from `SIMULATED` to `MEASURED`.
2. **Base-Load Verification:** Night-time minimum wattage (02:00–05:00) locks the standby & refrigerator duty cycle ($\alpha_{\text{fridge}}$), preventing calibration drift.
3. **High-Load Step Detection:** Step changes $>1000\text{ W}$ validate air-conditioner (`1500 W`) and water-heater (`2000 W`) runtime windows.

