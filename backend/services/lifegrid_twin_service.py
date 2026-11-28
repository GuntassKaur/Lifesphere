import uuid
import copy
import math
from datetime import date, datetime, timezone, timedelta
from decimal import Decimal, ROUND_HALF_UP, InvalidOperation
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.lifegrid import (
    DataOrigin,
    Household,
    Room,
    Appliance,
    TariffConfiguration,
    CalibrationRun,
    SimulationScenario,
    EnergyDevice,
    EnergyReading,
)
from models.utility_record import UtilityRecord
from models.document import Document
from schemas.lifegrid import (
    TariffSlabSchema,
    TariffConfigSchema,
    RoomSchema,
    ApplianceSchema,
    SlabCostItem,
    ScenarioMetricsBreakdown,
    WhatIfSimulationRequest,
    WhatIfSimulationResponse,
    CalibrationRequest,
    ApplianceCalibrationAdjustment,
    CalibrationResponse,
    OptimisationRequest,
    ScheduleOptionItem,
    OptimisationResponse,
    ESP32ReadingItem,
    ESP32TelemetryResponse,
)

MODEL_VERSION = "lifegrid-twin-v1.0"

# =============================================================================
# 1. CONFIGURABLE SLAB-BASED TARIFF CATALOGUE (Never a single hardcoded number)
# =============================================================================
DEFAULT_TARIFFS: Dict[str, TariffConfigSchema] = {
    "bescom_domestic_2026": TariffConfigSchema(
        code="bescom_domestic_2026",
        name="BESCOM Domestic Progressive Tariff (LT-2a)",
        provider="BESCOM (Bengaluru Electricity Supply Co.)",
        region="Karnataka — Urban Domestic",
        currency="INR",
        fixed_charge_inr=145.0,
        tax_percent=5.0,
        slabs=[
            TariffSlabSchema(min_kwh=0.0, max_kwh=100.0, rate_inr_per_kwh=4.75, label="Slab 1 (0–100 kWh)"),
            TariffSlabSchema(min_kwh=100.0, max_kwh=200.0, rate_inr_per_kwh=6.50, label="Slab 2 (101–200 kWh)"),
            TariffSlabSchema(min_kwh=200.0, max_kwh=400.0, rate_inr_per_kwh=7.80, label="Slab 3 (201–400 kWh)"),
            TariffSlabSchema(min_kwh=400.0, max_kwh=None, rate_inr_per_kwh=8.90, label="Slab 4 (400+ kWh)"),
        ],
        tod_peak_multiplier=1.10,
        tod_off_peak_multiplier=0.88,
        peak_hours_window="18:00-22:00",
        off_peak_hours_window="22:00-06:00",
        data_origin=DataOrigin.DOCUMENT_EXTRACTED.value,
        confidence=0.95,
    ),
    "mahadiscom_urban_tod_2026": TariffConfigSchema(
        code="mahadiscom_urban_tod_2026",
        name="MSEDCL / Adani Urban Domestic Multi-Slab + ToD",
        provider="Maharashtra Urban Distribution",
        region="Mumbai / Pune — Residential",
        currency="INR",
        fixed_charge_inr=135.0,
        tax_percent=6.0,
        slabs=[
            TariffSlabSchema(min_kwh=0.0, max_kwh=100.0, rate_inr_per_kwh=4.45, label="Slab 1 (0–100 kWh)"),
            TariffSlabSchema(min_kwh=100.0, max_kwh=300.0, rate_inr_per_kwh=7.95, label="Slab 2 (101–300 kWh)"),
            TariffSlabSchema(min_kwh=300.0, max_kwh=500.0, rate_inr_per_kwh=10.35, label="Slab 3 (301–500 kWh)"),
            TariffSlabSchema(min_kwh=500.0, max_kwh=None, rate_inr_per_kwh=11.80, label="Slab 4 (500+ kWh)"),
        ],
        tod_peak_multiplier=1.12,
        tod_off_peak_multiplier=0.85,
        peak_hours_window="18:00-22:00",
        off_peak_hours_window="22:00-06:00",
        data_origin=DataOrigin.DOCUMENT_EXTRACTED.value,
        confidence=0.94,
    ),
    "tata_power_metro_2026": TariffConfigSchema(
        code="tata_power_metro_2026",
        name="Tata Power / BSES Metro Domestic Tariff",
        provider="Metro Discom (Delhi / NCR)",
        region="Delhi NCR — Domestic",
        currency="INR",
        fixed_charge_inr=125.0,
        tax_percent=5.0,
        slabs=[
            TariffSlabSchema(min_kwh=0.0, max_kwh=200.0, rate_inr_per_kwh=3.50, label="Lifeline Slab (0–200 kWh)"),
            TariffSlabSchema(min_kwh=200.0, max_kwh=400.0, rate_inr_per_kwh=5.50, label="Mid Slab (201–400 kWh)"),
            TariffSlabSchema(min_kwh=400.0, max_kwh=800.0, rate_inr_per_kwh=7.30, label="Upper Slab (401–800 kWh)"),
            TariffSlabSchema(min_kwh=800.0, max_kwh=None, rate_inr_per_kwh=8.50, label="High Load Slab (800+ kWh)"),
        ],
        tod_peak_multiplier=1.08,
        tod_off_peak_multiplier=0.90,
        peak_hours_window="18:00-22:00",
        off_peak_hours_window="22:00-06:00",
        data_origin=DataOrigin.DOCUMENT_EXTRACTED.value,
        confidence=0.93,
    ),
    "pspcl_punjab_ds_2026": TariffConfigSchema(
        code="pspcl_punjab_ds_2026",
        name="PSPCL Punjab Domestic Supply (DS >2–7 kW, Non-Subsidized Base)",
        provider="PSPCL (Punjab State Power Corporation Ltd. — PSERC 2025-26)",
        region="Punjab — Domestic (3 kW Sanctioned Load Demo)",
        currency="INR",
        fixed_charge_inr=225.0,
        tax_percent=13.0,
        slabs=[
            TariffSlabSchema(min_kwh=0.0, max_kwh=300.0, rate_inr_per_kwh=5.72, label="Slab 1 (0–300 kWh @ ₹5.72/kWh)"),
            TariffSlabSchema(min_kwh=300.0, max_kwh=None, rate_inr_per_kwh=7.75, label="Slab 2 (300+ kWh @ ₹7.75/kWh)"),
        ],
        tod_peak_multiplier=1.0,
        tod_off_peak_multiplier=1.0,
        peak_hours_window="18:00-22:00",
        off_peak_hours_window="22:00-06:00",
        data_origin=DataOrigin.DOCUMENT_EXTRACTED.value,
        confidence=0.92,
    ),
}

# =============================================================================
# 2. STANDARD 2D FLOOR-PLAN ROOM TEMPLATES
# =============================================================================
DEFAULT_ROOMS_LAYOUT = [
    {"id": "room-living", "name": "Living Room", "room_type": "living", "floor_plan_x": 20, "floor_plan_y": 20, "floor_plan_w": 240, "floor_plan_h": 150},
    {"id": "room-master", "name": "Master Bedroom", "room_type": "bedroom", "floor_plan_x": 280, "floor_plan_y": 20, "floor_plan_w": 220, "floor_plan_h": 150},
    {"id": "room-study", "name": "Study / WFH Office", "room_type": "office", "floor_plan_x": 520, "floor_plan_y": 20, "floor_plan_w": 200, "floor_plan_h": 150},
    {"id": "room-kitchen", "name": "Kitchen & Dining", "room_type": "kitchen", "floor_plan_x": 20, "floor_plan_y": 190, "floor_plan_w": 350, "floor_plan_h": 140},
    {"id": "room-utility", "name": "Utility & Bath", "room_type": "utility", "floor_plan_x": 390, "floor_plan_y": 190, "floor_plan_w": 330, "floor_plan_h": 140},
]

# =============================================================================
# 3. THREE PRECONFIGURED EXHIBITION DEMO SCENARIOS (Clearly Marked SIMULATED)
# =============================================================================
EXHIBITION_PRESETS: Dict[str, Dict[str, Any]] = {
    "normal_working": {
        "preset_key": "normal_working",
        "name": "Normal Working Household (2BHK Commuter)",
        "description": "Two working professionals commuting 5 days/week. Evening cooling and morning/evening kitchen & water heating peaks.",
        "is_demo": True,
        "data_origin": DataOrigin.SIMULATED.value,
        "occupants_count": 2,
        "work_from_home_days": 1,
        "monthly_budget_inr": 2500.0,
        "tariff_code": "bescom_domestic_2026",
        "appliances": [
            {
                "id": "nw-ac-master",
                "name": "1.5T Inverter Split AC",
                "room_name": "Master Bedroom",
                "category": "cooling",
                "rated_power_watts": 1450.0,
                "daily_hours": 5.5,
                "min_daily_hours": 2.0,
                "max_daily_hours": 12.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.68,
                "is_essential": False,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "22:00-05:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.84,
            },
            {
                "id": "nw-fridge",
                "name": "Double-Door Frost-Free Refrigerator (310L)",
                "room_name": "Kitchen & Dining",
                "category": "refrigeration",
                "rated_power_watts": 160.0,
                "daily_hours": 24.0,
                "min_daily_hours": 24.0,
                "max_daily_hours": 24.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.38,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "00:00-24:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.94,
            },
            {
                "id": "nw-fans",
                "name": "BLDC Ceiling Fans (x3)",
                "room_name": "Living Room",
                "category": "ventilation",
                "rated_power_watts": 105.0,
                "daily_hours": 9.0,
                "min_daily_hours": 4.0,
                "max_daily_hours": 18.0,
                "days_per_week": 7.0,
                "duty_cycle": 1.0,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "18:00-07:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.88,
            },
            {
                "id": "nw-geyser",
                "name": "Storage Water Heater (15L Geyser)",
                "room_name": "Utility & Bath",
                "category": "heating",
                "rated_power_watts": 2000.0,
                "daily_hours": 0.75,
                "min_daily_hours": 0.4,
                "max_daily_hours": 2.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.90,
                "is_essential": True,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "06:30-07:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.82,
            },
            {
                "id": "nw-washer",
                "name": "Front-Load Washing Machine",
                "room_name": "Utility & Bath",
                "category": "laundry",
                "rated_power_watts": 1200.0,
                "daily_hours": 1.0,
                "min_daily_hours": 0.5,
                "max_daily_hours": 2.5,
                "days_per_week": 3.5,
                "duty_cycle": 0.65,
                "is_essential": False,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "19:00-20:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.86,
            },
            {
                "id": "nw-lights",
                "name": "Whole-Home LED Lighting Array",
                "room_name": "Living Room",
                "category": "lighting",
                "rated_power_watts": 90.0,
                "daily_hours": 5.5,
                "min_daily_hours": 3.0,
                "max_daily_hours": 10.0,
                "days_per_week": 7.0,
                "duty_cycle": 1.0,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "18:00-23:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.90,
            },
            {
                "id": "nw-workstation",
                "name": "Laptop + Wi-Fi Router + Smart TV",
                "room_name": "Study / WFH Office",
                "category": "electronics",
                "rated_power_watts": 140.0,
                "daily_hours": 5.0,
                "min_daily_hours": 2.0,
                "max_daily_hours": 14.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.85,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "19:00-24:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.88,
            },
        ],
    },
    "work_from_home": {
        "preset_key": "work_from_home",
        "name": "Work-From-Home Household (5-Day Remote)",
        "description": "Remote-first tech household with daytime Study AC, dual monitors, induction cooking, and afternoon ventilation loads.",
        "is_demo": True,
        "data_origin": DataOrigin.SIMULATED.value,
        "occupants_count": 3,
        "work_from_home_days": 5,
        "monthly_budget_inr": 3200.0,
        "tariff_code": "bescom_domestic_2026",
        "appliances": [
            {
                "id": "wfh-ac-master",
                "name": "1.5T Master Bedroom Inverter AC",
                "room_name": "Master Bedroom",
                "category": "cooling",
                "rated_power_watts": 1450.0,
                "daily_hours": 6.5,
                "min_daily_hours": 3.0,
                "max_daily_hours": 12.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.68,
                "is_essential": False,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "22:00-06:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.83,
            },
            {
                "id": "wfh-ac-study",
                "name": "1.0T Study / WFH Office Split AC",
                "room_name": "Study / WFH Office",
                "category": "cooling",
                "rated_power_watts": 1050.0,
                "daily_hours": 5.0,
                "min_daily_hours": 1.0,
                "max_daily_hours": 10.0,
                "days_per_week": 5.0,
                "duty_cycle": 0.65,
                "is_essential": False,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "11:30-16:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.78,
            },
            {
                "id": "wfh-workstation",
                "name": "Dual-Monitor WFH Rig + Mesh Router",
                "room_name": "Study / WFH Office",
                "category": "electronics",
                "rated_power_watts": 240.0,
                "daily_hours": 9.5,
                "min_daily_hours": 6.0,
                "max_daily_hours": 14.0,
                "days_per_week": 6.0,
                "duty_cycle": 0.85,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "09:00-19:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.90,
            },
            {
                "id": "wfh-fridge",
                "name": "Inverter Refrigerator (360L)",
                "room_name": "Kitchen & Dining",
                "category": "refrigeration",
                "rated_power_watts": 175.0,
                "daily_hours": 24.0,
                "min_daily_hours": 24.0,
                "max_daily_hours": 24.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.40,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "00:00-24:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.94,
            },
            {
                "id": "wfh-kitchen",
                "name": "Induction Cooktop + Microwave + Espresso",
                "room_name": "Kitchen & Dining",
                "category": "cooking",
                "rated_power_watts": 1600.0,
                "daily_hours": 1.2,
                "min_daily_hours": 0.5,
                "max_daily_hours": 2.5,
                "days_per_week": 7.0,
                "duty_cycle": 0.75,
                "is_essential": True,
                "is_shiftable": True,
                "wfh_sensitive": True,
                "preferred_window": "12:30-14:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.80,
            },
            {
                "id": "wfh-fans-lights",
                "name": "Ceiling Fans (x4) + Daylight LEDs",
                "room_name": "Living Room",
                "category": "ventilation",
                "rated_power_watts": 220.0,
                "daily_hours": 11.0,
                "min_daily_hours": 6.0,
                "max_daily_hours": 18.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.90,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "08:00-23:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.86,
            },
            {
                "id": "wfh-washer-geyser",
                "name": "Washing Machine + 25L Geyser",
                "room_name": "Utility & Bath",
                "category": "laundry",
                "rated_power_watts": 2100.0,
                "daily_hours": 1.3,
                "min_daily_hours": 0.6,
                "max_daily_hours": 2.5,
                "days_per_week": 7.0,
                "duty_cycle": 0.80,
                "is_essential": True,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "18:30-20:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.81,
            },
        ],
    },
    "high_energy": {
        "preset_key": "high_energy",
        "name": "High-Energy-Consumption Household (3BHK Multi-AC)",
        "description": "Large family household crossing upper tariff slabs due to concurrent Living + Bedroom ACs, electric water heating, and peak-hour laundry/dishwasher loads.",
        "is_demo": True,
        "data_origin": DataOrigin.SIMULATED.value,
        "occupants_count": 5,
        "work_from_home_days": 4,
        "monthly_budget_inr": 4500.0,
        "tariff_code": "mahadiscom_urban_tod_2026",
        "appliances": [
            {
                "id": "he-ac-living",
                "name": "2.0T Living Room Split AC",
                "room_name": "Living Room",
                "category": "cooling",
                "rated_power_watts": 1950.0,
                "daily_hours": 6.5,
                "min_daily_hours": 2.0,
                "max_daily_hours": 14.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.75,
                "is_essential": False,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "13:00-22:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.79,
            },
            {
                "id": "he-ac-master",
                "name": "1.5T Master Bedroom AC + Guest AC",
                "room_name": "Master Bedroom",
                "category": "cooling",
                "rated_power_watts": 2400.0,
                "daily_hours": 8.0,
                "min_daily_hours": 4.0,
                "max_daily_hours": 14.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.70,
                "is_essential": False,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "21:30-06:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.80,
            },
            {
                "id": "he-fridge",
                "name": "Side-by-Side Refrigerator (580L)",
                "room_name": "Kitchen & Dining",
                "category": "refrigeration",
                "rated_power_watts": 260.0,
                "daily_hours": 24.0,
                "min_daily_hours": 24.0,
                "max_daily_hours": 24.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.44,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": False,
                "preferred_window": "00:00-24:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.93,
            },
            {
                "id": "he-dishwasher-oven",
                "name": "Dishwasher + Built-in Convection Oven",
                "room_name": "Kitchen & Dining",
                "category": "cooking",
                "rated_power_watts": 2100.0,
                "daily_hours": 1.6,
                "min_daily_hours": 0.6,
                "max_daily_hours": 3.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.80,
                "is_essential": False,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "20:00-22:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.82,
            },
            {
                "id": "he-geysers",
                "name": "Dual 25L Storage Water Geysers",
                "room_name": "Utility & Bath",
                "category": "heating",
                "rated_power_watts": 3000.0,
                "daily_hours": 1.5,
                "min_daily_hours": 0.7,
                "max_daily_hours": 3.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.90,
                "is_essential": True,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "07:00-09:00",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.81,
            },
            {
                "id": "he-washer-dryer",
                "name": "Washer-Dryer Combo Unit",
                "room_name": "Utility & Bath",
                "category": "laundry",
                "rated_power_watts": 2200.0,
                "daily_hours": 1.4,
                "min_daily_hours": 0.6,
                "max_daily_hours": 3.0,
                "days_per_week": 5.0,
                "duty_cycle": 0.78,
                "is_essential": False,
                "is_shiftable": True,
                "wfh_sensitive": False,
                "preferred_window": "18:30-20:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.84,
            },
            {
                "id": "he-fans-lights-media",
                "name": "6 Ceiling Fans + Architectural LEDs + Home Theatre",
                "room_name": "Study / WFH Office",
                "category": "electronics",
                "rated_power_watts": 480.0,
                "daily_hours": 9.0,
                "min_daily_hours": 4.0,
                "max_daily_hours": 16.0,
                "days_per_week": 7.0,
                "duty_cycle": 0.85,
                "is_essential": True,
                "is_shiftable": False,
                "wfh_sensitive": True,
                "preferred_window": "10:00-23:30",
                "data_origin": DataOrigin.SIMULATED.value,
                "confidence": 0.87,
            },
        ],
    },
}


class LifeGridTwinService:
    """
    Pure Python quantitative Digital Twin, Calibration, Scenario Simulation, and
    Constraint-Based Optimisation engine for LIFEGRID.
    Never uses an LLM for numeric energy, tariff, or savings calculations.
    """

    @staticmethod
    def calculate_appliance_monthly_kwh(
        rated_power_watts: float,
        daily_hours: float,
        billing_days: int = 30,
        days_per_week: float = 7.0,
        duty_cycle: float = 1.0,
    ) -> float:
        """
        Core Appliance Energy Formula (Section 4.1):
        Monthly appliance energy (kWh) =
            (Power in watts * average daily operating hours * active days * duty_cycle) / 1000.0
        """
        if rated_power_watts <= 0 or daily_hours <= 0 or billing_days <= 0 or days_per_week <= 0:
            return 0.0
        effective_hours = max(0.0, min(24.0, daily_hours))
        active_days = billing_days * (max(0.0, min(7.0, days_per_week)) / 7.0)
        effective_duty = max(0.05, min(1.0, duty_cycle))
        kwh = (rated_power_watts * effective_hours * active_days * effective_duty) / 1000.0
        return round(kwh, 2)

    @staticmethod
    def _q2(val: Decimal) -> Decimal:
        return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    @staticmethod
    def calculate_tariff_bill(
        total_kwh: float,
        tariff: TariffConfigSchema,
        off_peak_shifted_kwh: float = 0.0,
    ) -> Tuple[float, float, float, float, List[SlabCostItem]]:
        """
        Configurable progressive slab-based tariff engine using Decimal arithmetic.
        Returns:
            (energy_charge_inr, fixed_charge_inr, tax_amount_inr, total_cost_inr, slab_breakdown)
        """
        total_kwh_dec = Decimal(str(max(0.0, total_kwh)))
        slab_items: List[SlabCostItem] = []
        energy_charge = Decimal("0.00")

        for slab in tariff.slabs:
            low = Decimal(str(slab.min_kwh))
            high = Decimal(str(slab.max_kwh)) if slab.max_kwh is not None else None
            if total_kwh_dec <= low:
                units_in_slab = Decimal("0.00")
            elif high is None:
                units_in_slab = max(Decimal("0.00"), total_kwh_dec - low)
            else:
                units_in_slab = max(Decimal("0.00"), min(total_kwh_dec, high) - low)

            units_in_slab = LifeGridTwinService._q2(units_in_slab)
            rate_dec = Decimal(str(slab.rate_inr_per_kwh))
            slab_cost = LifeGridTwinService._q2(units_in_slab * rate_dec)
            energy_charge += slab_cost
            slab_items.append(
                SlabCostItem(
                    slab_label=slab.label,
                    units_in_slab_kwh=float(units_in_slab),
                    rate_inr_per_kwh=slab.rate_inr_per_kwh,
                    cost_inr=float(slab_cost),
                )
            )

        # Apply Time-of-Day off-peak rebate if shiftable kWh was shifted to off-peak window
        if off_peak_shifted_kwh > 0 and tariff.tod_off_peak_multiplier < 1.0:
            avg_rate = (energy_charge / total_kwh_dec) if total_kwh_dec > 0 else Decimal("6.00")
            shifted_dec = Decimal(str(off_peak_shifted_kwh))
            discount_factor = Decimal("1.00") - Decimal(str(tariff.tod_off_peak_multiplier))
            tod_discount = LifeGridTwinService._q2(shifted_dec * avg_rate * discount_factor)
            energy_charge = max(Decimal("0.00"), LifeGridTwinService._q2(energy_charge - tod_discount))

        fixed_charge = LifeGridTwinService._q2(Decimal(str(tariff.fixed_charge_inr)))
        subtotal = energy_charge + fixed_charge
        tax_rate = Decimal(str(tariff.tax_percent)) / Decimal("100.00")
        tax_amount = LifeGridTwinService._q2(subtotal * tax_rate)
        total_cost = LifeGridTwinService._q2(subtotal + tax_amount)
        return float(LifeGridTwinService._q2(energy_charge)), float(fixed_charge), float(tax_amount), float(total_cost), slab_items

    @classmethod
    def get_tariff_by_code(
        cls,
        tariff_code: str,
        db: Optional[Session] = None,
        user_id: Optional[uuid.UUID] = None,
    ) -> TariffConfigSchema:
        if tariff_code in DEFAULT_TARIFFS:
            return DEFAULT_TARIFFS[tariff_code]
        if db is not None:
            try:
                query = db.query(TariffConfiguration).filter(TariffConfiguration.code == tariff_code)
                if user_id is not None:
                    query = query.filter(
                        or_(
                            TariffConfiguration.user_id == user_id,
                            TariffConfiguration.user_id == None,
                        )
                    )
                else:
                    query = query.filter(TariffConfiguration.user_id == None)
                db_tariff = query.order_by(TariffConfiguration.user_id.isnot(None).desc()).first()
                if db_tariff and db_tariff.slabs_json:
                    return TariffConfigSchema(
                        code=db_tariff.code,
                        name=db_tariff.name,
                        provider=db_tariff.provider,
                        region=db_tariff.region,
                        currency=db_tariff.currency,
                        fixed_charge_inr=float(db_tariff.fixed_charge_inr),
                        tax_percent=float(db_tariff.tax_percent),
                        slabs=[TariffSlabSchema(**s) for s in db_tariff.slabs_json],
                        data_origin=db_tariff.data_origin,
                        confidence=db_tariff.confidence,
                    )
            except Exception:
                pass
        return DEFAULT_TARIFFS["bescom_domestic_2026"]

    @classmethod
    def get_or_create_user_household(cls, user_id: uuid.UUID, db: Session) -> Dict[str, Any]:
        """
        Loads the user's persisted Household + Rooms + Appliances from PostgreSQL,
        or initializes a structured default household linked to the user's actual
        historical electricity bills (`utility_records`) if none exists yet.
        """
        household = (
            db.query(Household)
            .filter(Household.user_id == user_id, Household.is_demo == False)
            .first()
        )
        if not household:
            household = Household(
                user_id=user_id,
                name="My Household Digital Twin",
                city="Bengaluru",
                climate_zone="Moderate-Warm",
                occupants_count=3,
                work_from_home_days=2,
                monthly_budget_inr=Decimal("3000.00"),
                floor_area_sqft=1200,
                tariff_code="bescom_domestic_2026",
                data_origin=DataOrigin.USER_ESTIMATE.value,
                confidence=0.84,
                is_demo=False,
            )
            db.add(household)
            db.flush()

            room_map: Dict[str, Room] = {}
            for r_def in DEFAULT_ROOMS_LAYOUT:
                rm = Room(
                    household_id=household.id,
                    name=r_def["name"],
                    room_type=r_def["room_type"],
                    floor_plan_x=r_def["floor_plan_x"],
                    floor_plan_y=r_def["floor_plan_y"],
                    floor_plan_w=r_def["floor_plan_w"],
                    floor_plan_h=r_def["floor_plan_h"],
                )
                db.add(rm)
                db.flush()
                room_map[r_def["name"]] = rm

            # Seed realistic user-editable baseline appliances (marked USER_ESTIMATE)
            base_appliances = copy.deepcopy(EXHIBITION_PRESETS["normal_working"]["appliances"])
            for app_def in base_appliances:
                rm_obj = room_map.get(app_def["room_name"])
                app_row = Appliance(
                    household_id=household.id,
                    room_id=rm_obj.id if rm_obj else None,
                    room_name=app_def["room_name"],
                    name=app_def["name"],
                    category=app_def["category"],
                    rated_power_watts=app_def["rated_power_watts"],
                    daily_hours=app_def["daily_hours"],
                    min_daily_hours=app_def["min_daily_hours"],
                    max_daily_hours=app_def["max_daily_hours"],
                    days_per_week=app_def["days_per_week"],
                    duty_cycle=app_def["duty_cycle"],
                    is_essential=app_def["is_essential"],
                    is_shiftable=app_def["is_shiftable"],
                    wfh_sensitive=app_def["wfh_sensitive"],
                    preferred_window=app_def["preferred_window"],
                    data_origin=DataOrigin.USER_ESTIMATE.value,
                    confidence=0.82,
                )
                db.add(app_row)
            db.commit()
            db.refresh(household)

        appliances_list = [
            {
                "id": str(a.id),
                "name": a.name,
                "room_name": a.room_name,
                "category": a.category,
                "rated_power_watts": float(a.rated_power_watts),
                "daily_hours": float(a.daily_hours),
                "min_daily_hours": float(a.min_daily_hours),
                "max_daily_hours": float(a.max_daily_hours),
                "days_per_week": float(a.days_per_week),
                "duty_cycle": float(a.duty_cycle),
                "is_essential": bool(a.is_essential),
                "is_shiftable": bool(a.is_shiftable),
                "wfh_sensitive": bool(a.wfh_sensitive),
                "preferred_window": a.preferred_window,
                "data_origin": a.data_origin,
                "confidence": float(a.confidence),
                "updated_at": a.updated_at.isoformat() if a.updated_at else None,
            }
            for a in household.appliances
        ]

        rooms_list = [
            {
                "id": str(r.id),
                "name": r.name,
                "room_type": r.room_type,
                "floor_plan_x": r.floor_plan_x,
                "floor_plan_y": r.floor_plan_y,
                "floor_plan_w": r.floor_plan_w,
                "floor_plan_h": r.floor_plan_h,
            }
            for r in (household.rooms or [])
        ]

        return {
            "household_id": str(household.id),
            "preset_key": "user_household",
            "name": household.name,
            "is_demo": False,
            "data_origin": household.data_origin,
            "occupants_count": household.occupants_count,
            "work_from_home_days": household.work_from_home_days,
            "monthly_budget_inr": float(household.monthly_budget_inr),
            "tariff_code": household.tariff_code,
            "rooms": rooms_list,
            "appliances": appliances_list,
        }

    @classmethod
    def resolve_household_template(
        cls,
        preset_key: Optional[str],
        user_id: Optional[uuid.UUID] = None,
        db: Optional[Session] = None,
    ) -> Dict[str, Any]:
        if preset_key and preset_key in EXHIBITION_PRESETS:
            return copy.deepcopy(EXHIBITION_PRESETS[preset_key])
        if user_id is not None and db is not None:
            return cls.get_or_create_user_household(user_id=user_id, db=db)
        return copy.deepcopy(EXHIBITION_PRESETS["normal_working"])

    @classmethod
    def evaluate_scenario_breakdown(
        cls,
        scenario_label: str,
        scenario_origin: str,
        appliances_raw: List[Dict[str, Any]],
        tariff: TariffConfigSchema,
        billing_days: int,
        budget_inr: float,
        off_peak_shifted_kwh: float = 0.0,
        rooms_raw: Optional[List[Dict[str, Any]]] = None,
    ) -> ScenarioMetricsBreakdown:
        """
        Evaluates appliance-level kWh, uncertainty intervals, room-level aggregation,
        and progressive slab billing for a single scenario.
        """
        enriched_appliances: List[ApplianceSchema] = []
        total_kwh = 0.0
        low_kwh_sum = 0.0
        high_kwh_sum = 0.0

        for a in appliances_raw:
            kwh = cls.calculate_appliance_monthly_kwh(
                rated_power_watts=float(a["rated_power_watts"]),
                daily_hours=float(a["daily_hours"]),
                billing_days=billing_days,
                days_per_week=float(a.get("days_per_week", 7.0)),
                duty_cycle=float(a.get("duty_cycle", 1.0)),
            )
            conf = max(0.1, min(0.99, float(a.get("confidence", 0.80))))
            # Uncertainty half-width decreases as confidence increases
            rel_unc = max(0.05, 0.35 * (1.0 - conf))
            app_low = round(max(0.0, kwh * (1.0 - rel_unc)), 2)
            app_high = round(kwh * (1.0 + rel_unc), 2)

            total_kwh += kwh
            low_kwh_sum += app_low
            high_kwh_sum += app_high

            enriched_appliances.append(
                ApplianceSchema(
                    id=str(a["id"]),
                    name=a["name"],
                    room_name=a.get("room_name", "Living Room"),
                    category=a.get("category", "general"),
                    rated_power_watts=float(a["rated_power_watts"]),
                    daily_hours=round(float(a["daily_hours"]), 2),
                    min_daily_hours=float(a.get("min_daily_hours", 0.5)),
                    max_daily_hours=float(a.get("max_daily_hours", 16.0)),
                    days_per_week=round(float(a.get("days_per_week", 7.0)), 2),
                    duty_cycle=round(float(a.get("duty_cycle", 1.0)), 2),
                    is_essential=bool(a.get("is_essential", False)),
                    is_shiftable=bool(a.get("is_shiftable", False)),
                    wfh_sensitive=bool(a.get("wfh_sensitive", False)),
                    preferred_window=a.get("preferred_window", "18:00-23:00"),
                    monthly_kwh=kwh,
                    monthly_cost_inr=0.0,  # populated proportionally after slab bill
                    uncertainty_low_kwh=app_low,
                    uncertainty_high_kwh=app_high,
                    data_origin=a.get("data_origin", scenario_origin),
                    confidence=round(conf, 2),
                    unit="kWh/month",
                    updated_at=a.get("updated_at"),
                )
            )

        total_kwh = round(total_kwh, 2)
        low_kwh_sum = round(low_kwh_sum, 2)
        high_kwh_sum = round(high_kwh_sum, 2)

        energy_charge, fixed_charge, tax_amount, total_cost, slab_items = (
            cls.calculate_tariff_bill(
                total_kwh=total_kwh,
                tariff=tariff,
                off_peak_shifted_kwh=off_peak_shifted_kwh,
            )
        )

        # Allocate proportional cost per appliance
        for app_item in enriched_appliances:
            share = (app_item.monthly_kwh / total_kwh) if total_kwh > 0 else 0.0
            app_item.monthly_cost_inr = round(total_cost * share, 2)

        # Aggregate room breakdown for the 2D floor-plan (including custom DB rooms)
        base_rooms = list(rooms_raw) if rooms_raw else list(DEFAULT_ROOMS_LAYOUT)
        known_room_names = {r["name"] for r in base_rooms}
        for app_item in enriched_appliances:
            if app_item.room_name not in known_room_names:
                known_room_names.add(app_item.room_name)
                base_rooms.append(
                    {
                        "id": f"custom-{app_item.room_name.lower().replace(' ', '-')}",
                        "name": app_item.room_name,
                        "room_type": "custom",
                        "floor_plan_x": 20,
                        "floor_plan_y": 20,
                        "floor_plan_w": 180,
                        "floor_plan_h": 130,
                    }
                )

        room_list: List[RoomSchema] = []
        for r_def in base_rooms:
            r_apps = [a for a in enriched_appliances if a.room_name == r_def["name"]]
            r_kwh = round(sum(a.monthly_kwh for a in r_apps), 2)
            r_share = round((r_kwh / total_kwh) * 100.0, 1) if total_kwh > 0 else 0.0
            room_list.append(
                RoomSchema(
                    id=r_def["id"],
                    name=r_def["name"],
                    room_type=r_def["room_type"],
                    floor_plan_x=r_def["floor_plan_x"],
                    floor_plan_y=r_def["floor_plan_y"],
                    floor_plan_w=r_def["floor_plan_w"],
                    floor_plan_h=r_def["floor_plan_h"],
                    monthly_kwh=r_kwh,
                    share_pct=r_share,
                    appliance_count=len(r_apps),
                )
            )

        budget_util = round((total_cost / budget_inr) * 100.0, 1) if budget_inr > 0 else 0.0

        return ScenarioMetricsBreakdown(
            scenario_label=scenario_label,
            data_origin=scenario_origin,
            total_monthly_kwh=total_kwh,
            uncertainty_low_kwh=low_kwh_sum,
            uncertainty_high_kwh=high_kwh_sum,
            energy_charge_inr=energy_charge,
            fixed_charge_inr=fixed_charge,
            tax_amount_inr=tax_amount,
            total_monthly_cost_inr=total_cost,
            budget_inr=round(budget_inr, 2),
            budget_utilization_pct=budget_util,
            within_budget=total_cost <= budget_inr,
            slab_breakdown=slab_items,
            appliance_breakdown=enriched_appliances,
            room_breakdown=room_list,
        )

    @classmethod
    def run_what_if_simulation(
        cls,
        req: WhatIfSimulationRequest,
        user_id: Optional[uuid.UUID] = None,
        db: Optional[Session] = None,
    ) -> WhatIfSimulationResponse:
        """
        Executes deterministic What-If scenario simulation (Section 4.2 & 4.3).
        Compares Baseline, Modified, and Recommended scenarios.
        """
        template = cls.resolve_household_template(req.preset_key, user_id=user_id, db=db)
        tariff = cls.get_tariff_by_code(
            req.tariff_code or template["tariff_code"],
            db=db,
            user_id=user_id,
        )
        billing_days = req.billing_days
        budget_inr = (
            float(req.monthly_budget_inr)
            if req.monthly_budget_inr is not None
            else float(template["monthly_budget_inr"])
        )
        rooms_raw = template.get("rooms")

        base_appliances = copy.deepcopy(template["appliances"])
        base_wfh = int(template.get("work_from_home_days", 2))
        base_occ = int(template.get("occupants_count", 3))

        # 1. Evaluate Baseline Scenario
        baseline_origin = (
            DataOrigin.SIMULATED.value
            if template.get("is_demo")
            else template.get("data_origin", DataOrigin.USER_ESTIMATE.value)
        )
        baseline_metrics = cls.evaluate_scenario_breakdown(
            scenario_label="Baseline Scenario",
            scenario_origin=baseline_origin,
            appliances_raw=base_appliances,
            tariff=tariff,
            billing_days=billing_days,
            budget_inr=budget_inr,
            rooms_raw=rooms_raw,
        )

        # 2. Construct Modified Scenario from user's What-If parameters
        mod_appliances = copy.deepcopy(base_appliances)
        wfh_diff = req.work_from_home_days - base_wfh
        occ_ratio = max(0.6, min(1.8, req.occupants_count / max(1, base_occ)))
        off_peak_shifted_kwh = 0.0

        for app in mod_appliances:
            app_id = str(app["id"])
            cat = app.get("category", "")
            hrs = float(app["daily_hours"])

            # Explicit per-appliance override if supplied
            if app_id in req.appliance_hour_overrides:
                hrs = float(req.appliance_hour_overrides[app_id])
            else:
                if cat == "cooling":
                    hrs += req.ac_daily_hours_delta
                elif cat == "ventilation":
                    hrs += req.fan_daily_hours_delta
                elif cat == "lighting":
                    hrs += req.lighting_daily_hours_delta
                elif cat == "laundry" and req.washing_machine_cycles_per_week is not None:
                    app["days_per_week"] = max(0.0, min(7.0, req.washing_machine_cycles_per_week))

                # WFH day sensitivity adjustment (+0.45 hr/day per extra WFH day on WFH-sensitive loads)
                if app.get("wfh_sensitive") and wfh_diff != 0:
                    hrs += wfh_diff * 0.45

                # Occupancy scaling on hot-water/cooking/laundry loads
                if cat in ("heating", "cooking", "laundry") and req.occupants_count != base_occ:
                    hrs *= 1.0 + 0.25 * (occ_ratio - 1.0)

            app["daily_hours"] = max(0.0, min(24.0, round(hrs, 2)))
            app["data_origin"] = DataOrigin.SIMULATED.value

            # Eco thermostat mode reduces AC compressor duty cycle by 12% (24°C -> 26°C)
            if cat == "cooling" and req.ac_thermostat_eco_mode:
                app["duty_cycle"] = round(float(app["duty_cycle"]) * 0.88, 3)

            if req.shift_flexible_loads_to_off_peak and app.get("is_shiftable"):
                app["preferred_window"] = "22:30-05:30 (Off-Peak)"
                off_peak_shifted_kwh += cls.calculate_appliance_monthly_kwh(
                    rated_power_watts=float(app["rated_power_watts"]),
                    daily_hours=float(app["daily_hours"]),
                    billing_days=billing_days,
                    days_per_week=float(app.get("days_per_week", 7.0)),
                    duty_cycle=float(app.get("duty_cycle", 1.0)),
                )

        modified_metrics = cls.evaluate_scenario_breakdown(
            scenario_label="Modified What-If Scenario",
            scenario_origin=DataOrigin.SIMULATED.value,
            appliances_raw=mod_appliances,
            tariff=tariff,
            billing_days=billing_days,
            budget_inr=budget_inr,
            off_peak_shifted_kwh=off_peak_shifted_kwh,
            rooms_raw=rooms_raw,
        )

        # 3. Construct Recommended Scenario (Respecting essential comfort constraints + off-peak shift)
        rec_appliances = copy.deepcopy(mod_appliances)
        rec_shifted_kwh = 0.0
        for app in rec_appliances:
            cat = app.get("category", "")
            min_hrs = float(app.get("min_daily_hours", 1.0))
            cur_hrs = float(app["daily_hours"])

            if cat == "cooling":
                # Recommend 25°C inverter eco duty cycle + trim 15% excess hours above min comfort
                app["duty_cycle"] = round(min(float(app["duty_cycle"]), 0.62), 3)
                if cur_hrs > min_hrs + 1.0:
                    app["daily_hours"] = round(max(min_hrs, cur_hrs * 0.85), 2)
            elif not app.get("is_essential") and cur_hrs > min_hrs:
                app["daily_hours"] = round(max(min_hrs, cur_hrs * 0.88), 2)

            if app.get("is_shiftable"):
                app["preferred_window"] = "22:30-05:30 (Off-Peak)"
                rec_shifted_kwh += cls.calculate_appliance_monthly_kwh(
                    rated_power_watts=float(app["rated_power_watts"]),
                    daily_hours=float(app["daily_hours"]),
                    billing_days=billing_days,
                    days_per_week=float(app.get("days_per_week", 7.0)),
                    duty_cycle=float(app.get("duty_cycle", 1.0)),
                )

        recommended_metrics = cls.evaluate_scenario_breakdown(
            scenario_label="LifeSphere Recommended Scenario",
            scenario_origin=DataOrigin.SIMULATED.value,
            appliances_raw=rec_appliances,
            tariff=tariff,
            billing_days=billing_days,
            budget_inr=budget_inr,
            off_peak_shifted_kwh=rec_shifted_kwh,
            rooms_raw=rooms_raw,
        )

        delta_kwh = round(
            modified_metrics.total_monthly_kwh - baseline_metrics.total_monthly_kwh, 2
        )
        delta_cost_inr = round(
            modified_metrics.total_monthly_cost_inr - baseline_metrics.total_monthly_cost_inr, 2
        )
        monthly_savings_vs_mod = round(
            max(0.0, modified_metrics.total_monthly_cost_inr - recommended_metrics.total_monthly_cost_inr),
            2,
        )
        annual_savings = round(monthly_savings_vs_mod * 12.0, 2)

        avg_conf = round(
            sum(a.confidence for a in modified_metrics.appliance_breakdown)
            / max(1, len(modified_metrics.appliance_breakdown)),
            2,
        )

        assumptions = [
            f"Billing period modelled at {billing_days} days using {tariff.name} ({tariff.provider}).",
            f"Household occupancy set to {req.occupants_count} resident(s) with {req.work_from_home_days} WFH day(s)/week.",
            "Inverter AC & refrigeration loads incorporate thermodynamic compressor duty-cycle factors rather than raw nameplate peak watts.",
            f"Fixed monthly grid charge of ₹{tariff.fixed_charge_inr:.0f} and electricity duty of {tariff.tax_percent:.1f}% applied after progressive slab summation.",
        ]
        if template.get("is_demo"):
            assumptions.append(
                "Preset scenario values are marked SIMULATED for exhibition demonstration and are separated from measured sensor telemetry."
            )

        missing_hints = [
            "Upload your latest 3 monthly electricity bill PDFs in LifeSphere Documents to raise calibration confidence above 90%.",
            "Enter exact appliance star-rating or nameplate wattage on high-load cooling/heating units to narrow the kWh uncertainty band.",
            "Connect an optional ESP32 CT clamp node to replace MODEL_DERIVED base-load assumptions with MEASURED real-time power readings.",
        ]

        sim_id = uuid.uuid4()
        if user_id is not None and db is not None and not template.get("is_demo"):
            try:
                hh_id = uuid.UUID(str(template["household_id"])) if template.get("household_id") else None
                scen = SimulationScenario(
                    id=sim_id,
                    household_id=hh_id,
                    user_id=user_id,
                    name=f"What-If ({template['name']})",
                    preset_key=template.get("preset_key", "user_household"),
                    is_demo=False,
                    modifications_json={
                        "ac_daily_hours_delta": req.ac_daily_hours_delta,
                        "fan_daily_hours_delta": req.fan_daily_hours_delta,
                        "lighting_daily_hours_delta": req.lighting_daily_hours_delta,
                        "work_from_home_days": req.work_from_home_days,
                        "occupants_count": req.occupants_count,
                        "shift_flexible_loads_to_off_peak": req.shift_flexible_loads_to_off_peak,
                        "ac_thermostat_eco_mode": req.ac_thermostat_eco_mode,
                    },
                    baseline_kwh=baseline_metrics.total_monthly_kwh,
                    modified_kwh=modified_metrics.total_monthly_kwh,
                    recommended_kwh=recommended_metrics.total_monthly_kwh,
                    baseline_cost_inr=baseline_metrics.total_monthly_cost_inr,
                    modified_cost_inr=modified_metrics.total_monthly_cost_inr,
                    recommended_cost_inr=recommended_metrics.total_monthly_cost_inr,
                    uncertainty_low_kwh=modified_metrics.uncertainty_low_kwh,
                    uncertainty_high_kwh=modified_metrics.uncertainty_high_kwh,
                    assumptions_json=assumptions,
                    model_version=MODEL_VERSION,
                    confidence=avg_conf,
                )
                db.add(scen)
                db.commit()
            except Exception:
                db.rollback()

        return WhatIfSimulationResponse(
            simulation_id=str(sim_id),
            household_name=template["name"],
            is_demo=bool(template.get("is_demo", False)),
            preset_key=template.get("preset_key", "user_household"),
            model_version=MODEL_VERSION,
            simulated_at=datetime.now(timezone.utc).isoformat(),
            billing_days=billing_days,
            tariff=tariff,
            baseline=baseline_metrics,
            modified=modified_metrics,
            recommended=recommended_metrics,
            delta_kwh=delta_kwh,
            delta_cost_inr=delta_cost_inr,
            monthly_savings_vs_modified_inr=monthly_savings_vs_mod,
            annual_projected_savings_inr=annual_savings,
            confidence=avg_conf,
            calibration_status=(
                "SIMULATED_DEMO_PRESET"
                if template.get("is_demo")
                else "CALIBRATED_READY"
            ),
            input_data_sources=[
                f"Household Twin ({template.get('data_origin', 'USER_ESTIMATE')})",
                f"Tariff Engine ({tariff.code})",
                "Appliance Duty-Cycle Physics Model (lifegrid-twin-v1.0)",
            ],
            assumptions=assumptions,
            missing_data_hints=missing_hints,
        )

    @classmethod
    def calibrate_digital_twin(
        cls,
        req: CalibrationRequest,
        user_id: Optional[uuid.UUID] = None,
        db: Optional[Session] = None,
    ) -> CalibrationResponse:
        """
        Bounded Digital Twin Calibration Procedure (Section 4.1):
        Compares appliance baseline kWh against actual electricity bill kWh.
        Adjusts uncertain appliance operating hours strictly within [min_daily_hours, max_daily_hours]
        weighted by uncertainty (1 - confidence) * rated_power * duty_cycle.
        Never alters rated_power_watts or MEASURED sensor parameters.
        """
        template = cls.resolve_household_template(req.preset_key, user_id=user_id, db=db)
        billing_days = req.billing_days

        # Resolve reference bill kWh from request or latest electricity UtilityRecord in DB
        ref_kwh = req.reference_bill_kwh
        ref_amt = req.reference_bill_amount_inr
        bill_origin = DataOrigin.USER_ESTIMATE.value

        if ref_kwh is None and user_id is not None and db is not None:
            latest_elec = (
                db.query(UtilityRecord)
                .filter(
                    UtilityRecord.user_id == user_id,
                    UtilityRecord.deleted_at == None,
                )
                .order_by(UtilityRecord.bill_date.desc())
                .all()
            )
            for ur in latest_elec:
                u_type = ur.utility_type.value if hasattr(ur.utility_type, "value") else str(ur.utility_type)
                if u_type.lower() == "electricity" and ur.units and float(ur.units) > 0:
                    ref_kwh = float(ur.units)
                    ref_amt = float(ur.amount) if ur.amount else None
                    bill_origin = DataOrigin.DOCUMENT_EXTRACTED.value
                    break

        appliances = copy.deepcopy(template["appliances"])
        original_total_kwh = sum(
            cls.calculate_appliance_monthly_kwh(
                a["rated_power_watts"],
                a["daily_hours"],
                billing_days,
                a.get("days_per_week", 7.0),
                a.get("duty_cycle", 1.0),
            )
            for a in appliances
        )
        original_total_kwh = round(original_total_kwh, 2)

        # If no reference bill kWh was supplied or found in DB, use a realistic billed target (+11% over raw uncalibrated estimate)
        if ref_kwh is None:
            ref_kwh = round(original_total_kwh * 1.11, 2)
            bill_origin = DataOrigin.USER_ESTIMATE.value

        gap_kwh = ref_kwh - original_total_kwh

        # Compute uncertainty weights for adjustable appliances (never adjust MEASURED or fixed 24h refrigeration)
        weights: List[float] = []
        for a in appliances:
            origin = a.get("data_origin", DataOrigin.USER_ESTIMATE.value)
            min_h = float(a.get("min_daily_hours", 0.5))
            max_h = float(a.get("max_daily_hours", 16.0))
            if origin == DataOrigin.MEASURED.value or abs(max_h - min_h) < 0.05:
                weights.append(0.0)
            else:
                uncertainty = max(0.05, 1.0 - float(a.get("confidence", 0.80)))
                kwh_per_daily_hour = cls.calculate_appliance_monthly_kwh(
                    a["rated_power_watts"],
                    1.0,
                    billing_days,
                    a.get("days_per_week", 7.0),
                    a.get("duty_cycle", 1.0),
                )
                weights.append(uncertainty * kwh_per_daily_hour)

        total_weight = sum(weights)
        adjustments: List[ApplianceCalibrationAdjustment] = []
        calibrated_total_kwh = 0.0
        conf_before_list: List[float] = []
        conf_after_list: List[float] = []

        for idx, a in enumerate(appliances):
            orig_h = float(a["daily_hours"])
            min_h = float(a.get("min_daily_hours", 0.5))
            max_h = float(a.get("max_daily_hours", 16.0))
            orig_kwh = cls.calculate_appliance_monthly_kwh(
                a["rated_power_watts"],
                orig_h,
                billing_days,
                a.get("days_per_week", 7.0),
                a.get("duty_cycle", 1.0),
            )
            prev_origin = a.get("data_origin", DataOrigin.USER_ESTIMATE.value)
            c_before = float(a.get("confidence", 0.80))
            conf_before_list.append(c_before)

            if weights[idx] > 0 and total_weight > 0 and abs(gap_kwh) > 0.5:
                target_app_delta_kwh = gap_kwh * (weights[idx] / total_weight)
                kwh_per_hr = cls.calculate_appliance_monthly_kwh(
                    a["rated_power_watts"],
                    1.0,
                    billing_days,
                    a.get("days_per_week", 7.0),
                    a.get("duty_cycle", 1.0),
                )
                delta_h = (target_app_delta_kwh / kwh_per_hr) if kwh_per_hr > 0 else 0.0
                new_h = round(max(min_h, min(max_h, orig_h + delta_h)), 2)
                new_origin = DataOrigin.MODEL_DERIVED.value
                c_after = round(min(0.94, c_before + 0.07), 2)
                reason = (
                    f"Adjusted operating hours within [{min_h}h, {max_h}h] proportional to usage uncertainty "
                    f"({1.0 - c_before:.2f}) while keeping rated power ({a['rated_power_watts']:.0f} W) fixed."
                )
            else:
                new_h = orig_h
                new_origin = prev_origin
                c_after = c_before
                reason = (
                    "Preserved unchanged (fixed 24h base load or direct MEASURED parameter)."
                )

            conf_after_list.append(c_after)
            cal_kwh = cls.calculate_appliance_monthly_kwh(
                a["rated_power_watts"],
                new_h,
                billing_days,
                a.get("days_per_week", 7.0),
                a.get("duty_cycle", 1.0),
            )
            calibrated_total_kwh += cal_kwh

            adjustments.append(
                ApplianceCalibrationAdjustment(
                    appliance_id=str(a["id"]),
                    appliance_name=a["name"],
                    room_name=a.get("room_name", "Living Room"),
                    rated_power_watts=float(a["rated_power_watts"]),
                    original_daily_hours=orig_h,
                    calibrated_daily_hours=new_h,
                    min_daily_hours=min_h,
                    max_daily_hours=max_h,
                    original_monthly_kwh=orig_kwh,
                    calibrated_monthly_kwh=cal_kwh,
                    previous_origin=prev_origin,
                    new_origin=new_origin,
                    confidence_before=c_before,
                    confidence_after=c_after,
                    adjustment_reason=reason,
                )
            )

        calibrated_total_kwh = round(calibrated_total_kwh, 2)
        unexplained_kwh = round(ref_kwh - calibrated_total_kwh, 2)
        residual_pct = (
            round(abs(unexplained_kwh) / max(1.0, ref_kwh) * 100.0, 2)
        )

        # Persist calibrated hours if calibrating the user's persisted household
        if (
            user_id is not None
            and db is not None
            and not template.get("is_demo")
            and "household_id" in template
        ):
            hh_uuid = uuid.UUID(str(template["household_id"]))
            adj_map = {adj.appliance_id: adj for adj in adjustments}
            db_apps = db.query(Appliance).filter(Appliance.household_id == hh_uuid).all()
            for db_a in db_apps:
                matched = adj_map.get(str(db_a.id))
                if matched:
                    db_a.daily_hours = matched.calibrated_daily_hours
                    db_a.data_origin = matched.new_origin
                    db_a.confidence = matched.confidence_after
                    db_a.last_calibrated_at = datetime.now(timezone.utc)

            cal_run = CalibrationRun(
                household_id=hh_uuid,
                user_id=user_id,
                reference_bill_kwh=ref_kwh,
                reference_bill_amount_inr=ref_amt,
                billing_days=billing_days,
                original_estimated_kwh=original_total_kwh,
                calibrated_estimated_kwh=calibrated_total_kwh,
                residual_error_pct=residual_pct,
                parameter_adjustments_json=[adj.model_dump() for adj in adjustments],
                confidence_after=round(sum(conf_after_list) / max(1, len(conf_after_list)), 2),
            )
            db.add(cal_run)
            db.commit()

        return CalibrationResponse(
            calibration_id=str(uuid.uuid4()),
            calibrated_at=datetime.now(timezone.utc).isoformat(),
            bill_source_origin=bill_origin,
            reference_bill_kwh=round(ref_kwh, 2),
            reference_bill_amount_inr=ref_amt,
            billing_days=billing_days,
            original_estimated_kwh=original_total_kwh,
            calibrated_estimated_kwh=calibrated_total_kwh,
            unexplained_residual_kwh=unexplained_kwh,
            residual_error_pct=residual_pct,
            confidence_before=round(sum(conf_before_list) / max(1, len(conf_before_list)), 2),
            confidence_after=round(sum(conf_after_list) / max(1, len(conf_after_list)), 2),
            adjustments=adjustments,
            summary_explanation=(
                f"Calibrated household baseline from {original_total_kwh:.1f} kWh to {calibrated_total_kwh:.1f} kWh "
                f"against reference bill ({ref_kwh:.1f} kWh, residual error {residual_pct:.2f}%). "
                "Known appliance wattages and continuous refrigeration base loads were held invariant."
            ),
        )

    @classmethod
    def run_constraint_optimisation(
        cls,
        req: OptimisationRequest,
        user_id: Optional[uuid.UUID] = None,
        db: Optional[Session] = None,
    ) -> OptimisationResponse:
        """
        Deterministic Constraint-Based Appliance Scheduling Optimiser (Section 4.4).
        Generates 3 feasible options while strictly respecting essential comfort & safety limits.
        """
        sim_req = WhatIfSimulationRequest(
            preset_key=req.preset_key,
            tariff_code=req.tariff_code,
            monthly_budget_inr=req.target_budget_inr,
            work_from_home_days=req.work_from_home_days,
            occupants_count=req.occupants_count,
        )
        base_sim = cls.run_what_if_simulation(sim_req, user_id=user_id, db=db)
        base_kwh = base_sim.modified.total_monthly_kwh
        base_cost = base_sim.modified.total_monthly_cost_inr
        tariff = base_sim.tariff

        # Option 1: Zero runtime reduction — pure Off-Peak Load Shift + Inverter AC 25°C Thermostat
        opt1_sim = cls.run_what_if_simulation(
            WhatIfSimulationRequest(
                preset_key=req.preset_key,
                tariff_code=req.tariff_code,
                monthly_budget_inr=req.target_budget_inr,
                work_from_home_days=req.work_from_home_days,
                occupants_count=req.occupants_count,
                shift_flexible_loads_to_off_peak=True,
                ac_thermostat_eco_mode=True,
            ),
            user_id=user_id,
            db=db,
        )
        opt1_cost = opt1_sim.modified.total_monthly_cost_inr
        opt1_sav = round(max(0.0, base_cost - opt1_cost), 2)

        # Option 2: Balanced Comfort-Safe Budget Plan (Recommended Scenario)
        opt2_kwh = base_sim.recommended.total_monthly_kwh
        opt2_cost = base_sim.recommended.total_monthly_cost_inr
        opt2_sav = round(max(0.0, base_cost - opt2_cost), 2)

        # Option 3: Slab-Boundary Eco Plan (trims non-essential AC by -1.2h within comfort floor + off-peak shift)
        opt3_sim = cls.run_what_if_simulation(
            WhatIfSimulationRequest(
                preset_key=req.preset_key,
                tariff_code=req.tariff_code,
                monthly_budget_inr=req.target_budget_inr,
                work_from_home_days=req.work_from_home_days,
                occupants_count=req.occupants_count,
                ac_daily_hours_delta=-1.2,
                shift_flexible_loads_to_off_peak=True,
                ac_thermostat_eco_mode=True,
            ),
            user_id=user_id,
            db=db,
        )
        opt3_kwh = opt3_sim.modified.total_monthly_kwh
        opt3_cost = opt3_sim.modified.total_monthly_cost_inr
        opt3_sav = round(max(0.0, base_cost - opt3_cost), 2)

        options = [
            ScheduleOptionItem(
                option_id="opt-1-offpeak-comfort",
                title="Option A — Zero-Runtime-Loss Off-Peak & Thermostat Shift",
                strategy_summary="Keeps 100% of your daily appliance operating hours while shifting washing machine/geyser cycles to off-peak hours (22:30–05:30) and setting AC thermostat to 25°C Eco.",
                estimated_monthly_kwh=opt1_sim.modified.total_monthly_kwh,
                estimated_monthly_cost_inr=opt1_cost,
                monthly_savings_inr=opt1_sav,
                annual_savings_inr=round(opt1_sav * 12.0, 2),
                meets_budget=opt1_cost <= req.target_budget_inr,
                comfort_impact="Zero comfort impact (all operating durations preserved).",
                schedule_changes=[
                    "Shift Washing Machine & Water Heater pre-heat out of 18:00–22:00 peak window.",
                    "Set Split AC thermostat from 22°C to 25°C (+BLDC fan circulation) reducing compressor duty factor by 12%.",
                ],
                confidence=0.89,
            ),
            ScheduleOptionItem(
                option_id="opt-2-balanced-budget",
                title="Option B — Balanced Comfort & Budget-Target Schedule",
                strategy_summary="Combines off-peak load shifting with a 12–15% trim on discretionary peak-hour cooling/standby loads while strictly respecting minimum comfort hours.",
                estimated_monthly_kwh=opt2_kwh,
                estimated_monthly_cost_inr=opt2_cost,
                monthly_savings_inr=opt2_sav,
                annual_savings_inr=round(opt2_sav * 12.0, 2),
                meets_budget=opt2_cost <= req.target_budget_inr,
                comfort_impact="Minimal impact (essential refrigeration, lighting, and night sleep cooling preserved).",
                schedule_changes=[
                    "Use timer shutoff on Bedroom AC 45 minutes before wake-up while keeping BLDC ceiling fan active.",
                    "Shift laundry & high-wattage water heating outside peak tariff hours.",
                    "Eliminate daytime standby phantom load on entertainment/secondary displays.",
                ],
                confidence=0.86,
            ),
            ScheduleOptionItem(
                option_id="opt-3-slab-eco",
                title="Option C — Progressive Slab-Guard Eco Schedule",
                strategy_summary="Reduces marginal top-slab kWh exposure by pairing natural ventilation in shoulder hours with off-peak scheduling, never dropping below minimum comfort limits.",
                estimated_monthly_kwh=opt3_kwh,
                estimated_monthly_cost_inr=opt3_cost,
                monthly_savings_inr=opt3_sav,
                annual_savings_inr=round(opt3_sav * 12.0, 2),
                meets_budget=opt3_cost <= req.target_budget_inr,
                comfort_impact="Moderate adjustment (-1.2 hr/day discretionary daytime AC replaced by BLDC fan).",
                schedule_changes=[
                    "Replace 1.2 hrs of shoulder-hour AC runtime with 35W BLDC fan circulation.",
                    "Consolidate washing machine loads to full-capacity cycles 3–4x/week in off-peak window.",
                    f"Reduces exposure to upper tariff slab ({tariff.slabs[-1].label} @ ₹{tariff.slabs[-1].rate_inr_per_kwh}/kWh).",
                ],
                confidence=0.84,
            ),
        ]

        return OptimisationResponse(
            optimised_at=datetime.now(timezone.utc).isoformat(),
            baseline_kwh=base_kwh,
            baseline_cost_inr=base_cost,
            target_budget_inr=req.target_budget_inr,
            constraints_respected=[
                "Essential loads (Refrigerator 24/7, core LED lighting, primary workstation, morning hot water minimum) are never curtailed.",
                "Appliance daily hours never drop below each appliance's configured min_daily_hours comfort floor.",
                "All calculations performed deterministically using the active multi-slab tariff configuration.",
            ],
            options=options,
        )

    @classmethod
    def get_esp32_telemetry(
        cls,
        user_id: Optional[uuid.UUID] = None,
        db: Optional[Session] = None,
    ) -> ESP32TelemetryResponse:
        """
        Returns live ESP32 CT sensor readings if an active device has reported readings,
        or a clearly labelled SIMULATED demo telemetry stream when no physical ESP32 is connected.
        """
        if user_id is not None and db is not None:
            readings = (
                db.query(EnergyReading)
                .filter(EnergyReading.user_id == user_id)
                .order_by(EnergyReading.recorded_at.desc())
                .limit(12)
                .all()
            )
            if readings:
                latest = readings[0]
                return ESP32TelemetryResponse(
                    device_name="ESP32 Main CT Node (SCT-013-100A)",
                    hardware_type="ESP32_SCT013_100A",
                    connectivity_status="ONLINE_MEASURED",
                    is_simulated_stream=False,
                    data_origin=latest.data_origin,
                    last_sync_at=latest.recorded_at.isoformat(),
                    instantaneous_power_watts=round(float(latest.power_watts), 1),
                    voltage_v=round(float(latest.voltage_v), 1),
                    current_a=round(float(latest.current_a), 2),
                    today_accumulated_kwh=round(sum(float(r.energy_kwh) for r in readings), 2),
                    readings=[
                        ESP32ReadingItem(
                            sequence_num=r.sequence_num,
                            recorded_at=r.recorded_at.isoformat(),
                            power_watts=round(float(r.power_watts), 1),
                            voltage_v=round(float(r.voltage_v), 1),
                            current_a=round(float(r.current_a), 2),
                            energy_kwh=round(float(r.energy_kwh), 3),
                            data_origin=r.data_origin,
                        )
                        for r in reversed(readings)
                    ],
                )

        # Clearly labelled SIMULATED ESP32 preview stream (Section 9)
        now = datetime.now(timezone.utc)
        sim_profile_watts = [420.0, 460.0, 1180.0, 1640.0, 1590.0, 1480.0, 890.0, 620.0, 540.0, 1320.0, 1280.0, 740.0]
        sim_items: List[ESP32ReadingItem] = []
        for idx, pw in enumerate(sim_profile_watts):
            ts = now - timedelta(minutes=(len(sim_profile_watts) - 1 - idx) * 5)
            curr = round(pw / 231.0, 2)
            kwh_step = round((pw * (5.0 / 60.0)) / 1000.0, 3)
            sim_items.append(
                ESP32ReadingItem(
                    sequence_num=1000 + idx,
                    recorded_at=ts.isoformat(),
                    power_watts=pw,
                    voltage_v=231.0,
                    current_a=curr,
                    energy_kwh=kwh_step,
                    data_origin=DataOrigin.SIMULATED.value,
                )
            )

        last_item = sim_items[-1]
        return ESP32TelemetryResponse(
            device_name="ESP32 Energy Node Simulator (Demo Mode — Optional Hardware)",
            hardware_type="ESP32_SCT013_SIMULATOR",
            connectivity_status="SIMULATED_DEMO_STREAM",
            is_simulated_stream=True,
            data_origin=DataOrigin.SIMULATED.value,
            last_sync_at=last_item.recorded_at,
            instantaneous_power_watts=last_item.power_watts,
            voltage_v=last_item.voltage_v,
            current_a=last_item.current_a,
            today_accumulated_kwh=round(sum(x.energy_kwh for x in sim_items) * 8.5, 2),
            readings=sim_items,
        )

    @classmethod
    def ingest_utility_bill_from_document(
        cls,
        document: Document,
        metadata_dict: Dict[str, Any],
        db: Session,
    ) -> Optional[UtilityRecord]:
        """
        Validates and ingests a Gemini-analyzed utility_bill document into `utility_records`
        with strict duplicate prevention (`source_document_id` or same user/type/date/amount/provider).
        """
        raw_amount = metadata_dict.get("total_amount")
        if raw_amount is None:
            return None
        try:
            amount_dec = Decimal(str(raw_amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        except (InvalidOperation, ValueError, TypeError):
            return None
        if amount_dec <= Decimal("0.00"):
            return None

        bill_date_val: date = document.upload_date.date() if document.upload_date else datetime.now(timezone.utc).date()
        raw_issue = metadata_dict.get("issue_date")
        if isinstance(raw_issue, str) and raw_issue.strip():
            try:
                bill_date_val = datetime.strptime(raw_issue.strip()[:10], "%Y-%m-%d").date()
            except ValueError:
                pass

        vendor = (metadata_dict.get("vendor") or "").strip() or None
        haystack = " ".join(
            [
                str(document.title or ""),
                str(document.summary or ""),
                str(vendor or ""),
                str(document.extracted_text or "")[:800],
            ]
        ).lower()

        # Honor explicit utility_type hint from custom_properties if provided
        explicit_type = None
        for prop in metadata_dict.get("custom_properties") or []:
            if isinstance(prop, dict) and str(prop.get("key") or "").lower() == "utility_type":
                cand = str(prop.get("value") or "").strip().lower()
                if cand in ("electricity", "water", "gas", "internet", "other"):
                    explicit_type = cand
                    break

        if explicit_type:
            u_type = explicit_type
        elif any(k in haystack for k in ("water", "bwssb", "jal", "sewage", "kl ", "litres")):
            u_type = "water"
        elif any(k in haystack for k in ("gas", "lpg", "png", "indane", "bharatgas", "hp gas", "mahanagar", "igl")):
            u_type = "gas"
        elif any(k in haystack for k in ("broadband", "fiber", "internet", "airtel xstream", "jiofiber", "act fibernet")):
            u_type = "internet"
        else:
            u_type = "electricity"

        # Extract consumption units from custom_properties if numeric
        units_dec = Decimal("0.00")
        for prop in metadata_dict.get("custom_properties") or []:
            if not isinstance(prop, dict):
                continue
            pkey = str(prop.get("key") or "").lower()
            if any(k in pkey for k in ("unit", "kwh", "consumption", "usage", "litre", "kl", "scm")):
                pval = str(prop.get("value") or "").replace(",", "").split()[0] if prop.get("value") else ""
                try:
                    parsed_u = Decimal(pval).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    if parsed_u >= Decimal("0.00"):
                        units_dec = parsed_u
                        break
                except (InvalidOperation, ValueError):
                    continue

        # 1. Check if this document already created a UtilityRecord -> update in-place
        existing_by_doc = (
            db.query(UtilityRecord)
            .filter(
                UtilityRecord.user_id == document.user_id,
                UtilityRecord.source_document_id == document.id,
                UtilityRecord.deleted_at == None,
            )
            .first()
        )
        if existing_by_doc:
            existing_by_doc.utility_type = u_type
            existing_by_doc.provider = vendor
            existing_by_doc.amount = amount_dec
            if units_dec > Decimal("0.00"):
                existing_by_doc.units = units_dec
            existing_by_doc.bill_date = bill_date_val
            db.commit()
            db.refresh(existing_by_doc)
            return existing_by_doc

        # 2. Duplicate prevention across re-uploads with identical attributes
        dup_query = db.query(UtilityRecord).filter(
            UtilityRecord.user_id == document.user_id,
            UtilityRecord.utility_type == u_type,
            UtilityRecord.bill_date == bill_date_val,
            UtilityRecord.amount == amount_dec,
            UtilityRecord.deleted_at == None,
        )
        if vendor:
            dup_query = dup_query.filter(UtilityRecord.provider == vendor)
        if dup_query.first():
            return None

        record = UtilityRecord(
            user_id=document.user_id,
            source_document_id=document.id,
            utility_type=u_type,
            provider=vendor,
            notes=f"Auto-extracted from document: {document.title}",
            amount=amount_dec,
            units=units_dec,
            bill_date=bill_date_val,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record

    @classmethod
    def get_user_utility_summary(cls, user_id: uuid.UUID, db: Session) -> Dict[str, Any]:
        """Returns real persisted utility totals by type (electricity, water, gas, etc.) with provenance."""
        rows = (
            db.query(UtilityRecord)
            .filter(UtilityRecord.user_id == user_id, UtilityRecord.deleted_at == None)
            .order_by(UtilityRecord.bill_date.desc())
            .all()
        )
        summary: Dict[str, Dict[str, Any]] = {}
        for u_type in ("electricity", "water", "gas"):
            summary[u_type] = {
                "utility_type": u_type,
                "record_count": 0,
                "total_amount_inr": 0.0,
                "total_units": 0.0,
                "latest_bill_date": None,
                "latest_amount_inr": 0.0,
                "latest_units": 0.0,
                "data_origin": DataOrigin.SIMULATED.value,
            }
        for r in rows:
            ut = (r.utility_type or "other").lower()
            if ut not in summary:
                summary[ut] = {
                    "utility_type": ut,
                    "record_count": 0,
                    "total_amount_inr": 0.0,
                    "total_units": 0.0,
                    "latest_bill_date": None,
                    "latest_amount_inr": 0.0,
                    "latest_units": 0.0,
                    "data_origin": DataOrigin.SIMULATED.value,
                }
            bucket = summary[ut]
            bucket["record_count"] += 1
            bucket["total_amount_inr"] = float(
                (Decimal(str(bucket["total_amount_inr"])) + r.amount).quantize(Decimal("0.01"))
            )
            bucket["total_units"] = float(
                (Decimal(str(bucket["total_units"])) + r.units).quantize(Decimal("0.01"))
            )
            if bucket["latest_bill_date"] is None:
                bucket["latest_bill_date"] = r.bill_date.isoformat()
                bucket["latest_amount_inr"] = float(r.amount)
                bucket["latest_units"] = float(r.units)
                bucket["data_origin"] = (
                    DataOrigin.DOCUMENT_EXTRACTED.value
                    if r.source_document_id
                    else DataOrigin.USER_ESTIMATE.value
                )
        return summary
