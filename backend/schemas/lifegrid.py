import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


class TariffSlabSchema(BaseModel):
    min_kwh: float = Field(..., ge=0.0)
    max_kwh: Optional[float] = Field(None, description="None indicates unbounded upper slab")
    rate_inr_per_kwh: float = Field(..., ge=0.0)
    label: str = Field(default="Standard Slab")


class TariffConfigSchema(BaseModel):
    code: str
    name: str
    provider: str
    region: str
    currency: str = "INR"
    fixed_charge_inr: float
    tax_percent: float
    slabs: List[TariffSlabSchema]
    tod_peak_multiplier: float = 1.0
    tod_off_peak_multiplier: float = 0.90
    peak_hours_window: str = "18:00-22:00"
    off_peak_hours_window: str = "22:00-06:00"
    data_origin: str = "USER_ESTIMATE"
    confidence: float = 0.92


class CreateTariffRequest(BaseModel):
    code: str
    name: str
    provider: str
    region: str
    fixed_charge_inr: float = 120.0
    tax_percent: float = 5.0
    slabs: List[TariffSlabSchema]


class RoomSchema(BaseModel):
    id: str
    name: str
    room_type: str
    floor_plan_x: int
    floor_plan_y: int
    floor_plan_w: int
    floor_plan_h: int
    monthly_kwh: float = 0.0
    share_pct: float = 0.0
    appliance_count: int = 0


class ApplianceSchema(BaseModel):
    id: str
    name: str
    room_name: str
    category: str
    rated_power_watts: float
    daily_hours: float
    min_daily_hours: float = 0.5
    max_daily_hours: float = 16.0
    days_per_week: float = 7.0
    duty_cycle: float = 1.0
    is_essential: bool = False
    is_shiftable: bool = False
    wfh_sensitive: bool = False
    preferred_window: str = "18:00-23:00"
    monthly_kwh: float = 0.0
    monthly_cost_inr: float = 0.0
    uncertainty_low_kwh: float = 0.0
    uncertainty_high_kwh: float = 0.0
    data_origin: str = "USER_ESTIMATE"
    confidence: float = 0.80
    unit: str = "kWh/month"
    updated_at: Optional[str] = None


class CreateApplianceRequest(BaseModel):
    name: str
    room_name: str = "Living Room"
    category: str = "cooling"
    rated_power_watts: float = Field(..., gt=0)
    daily_hours: float = Field(..., ge=0, le=24)
    min_daily_hours: float = Field(default=0.5, ge=0, le=24)
    max_daily_hours: float = Field(default=16.0, ge=0, le=24)
    days_per_week: float = Field(default=7.0, ge=0, le=7)
    duty_cycle: float = Field(default=1.0, gt=0, le=1.0)
    is_essential: bool = False
    is_shiftable: bool = False
    wfh_sensitive: bool = False
    preferred_window: str = "18:00-23:00"
    data_origin: str = "USER_ESTIMATE"
    confidence: float = Field(default=0.82, ge=0.1, le=1.0)


class UpdateApplianceRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=160)
    room_name: Optional[str] = Field(None, min_length=1, max_length=120)
    daily_hours: Optional[float] = Field(None, ge=0, le=24)
    min_daily_hours: Optional[float] = Field(None, ge=0, le=24)
    max_daily_hours: Optional[float] = Field(None, ge=0, le=24)
    rated_power_watts: Optional[float] = Field(None, gt=0)
    days_per_week: Optional[float] = Field(None, ge=0, le=7)
    duty_cycle: Optional[float] = Field(None, gt=0, le=1.0)
    preferred_window: Optional[str] = None
    is_essential: Optional[bool] = None
    is_shiftable: Optional[bool] = None
    wfh_sensitive: Optional[bool] = None


class HouseholdUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=160)
    city: Optional[str] = Field(None, min_length=1, max_length=120)
    climate_zone: Optional[str] = Field(None, min_length=1, max_length=80)
    occupants_count: Optional[int] = Field(None, ge=1, le=12)
    work_from_home_days: Optional[int] = Field(None, ge=0, le=7)
    monthly_budget_inr: Optional[Decimal] = Field(None, gt=0)
    floor_area_sqft: Optional[int] = Field(None, ge=100, le=50000)
    tariff_code: Optional[str] = Field(None, min_length=1, max_length=80)


class RoomCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    room_type: str = Field(default="living", min_length=1, max_length=60)
    floor_plan_x: int = Field(default=0, ge=0, le=2000)
    floor_plan_y: int = Field(default=0, ge=0, le=2000)
    floor_plan_w: int = Field(default=200, ge=40, le=1200)
    floor_plan_h: int = Field(default=140, ge=40, le=1200)


class UtilityRecordCreate(BaseModel):
    utility_type: Literal["electricity", "water", "gas", "internet", "other"]
    provider: Optional[str] = Field(None, max_length=255)
    amount: Decimal = Field(..., gt=0)
    units: Decimal = Field(default=Decimal("0.00"), ge=0)
    bill_date: date
    notes: Optional[str] = Field(None, max_length=1000)


class UtilityRecordUpdate(BaseModel):
    utility_type: Optional[Literal["electricity", "water", "gas", "internet", "other"]] = None
    provider: Optional[str] = Field(None, max_length=255)
    amount: Optional[Decimal] = Field(None, gt=0)
    units: Optional[Decimal] = Field(None, ge=0)
    bill_date: Optional[date] = None
    notes: Optional[str] = Field(None, max_length=1000)


class UtilityRecordResponse(BaseModel):
    id: str
    user_id: str
    source_document_id: Optional[str] = None
    utility_type: str
    provider: Optional[str] = None
    amount: float
    units: float
    bill_date: str
    notes: Optional[str] = None
    data_origin: str
    created_at: str


class SlabCostItem(BaseModel):
    slab_label: str
    units_in_slab_kwh: float
    rate_inr_per_kwh: float
    cost_inr: float


class ScenarioMetricsBreakdown(BaseModel):
    scenario_label: str
    data_origin: str
    total_monthly_kwh: float
    uncertainty_low_kwh: float
    uncertainty_high_kwh: float
    energy_charge_inr: float
    fixed_charge_inr: float
    tax_amount_inr: float
    total_monthly_cost_inr: float
    budget_inr: float
    budget_utilization_pct: float
    within_budget: bool
    slab_breakdown: List[SlabCostItem]
    appliance_breakdown: List[ApplianceSchema]
    room_breakdown: List[RoomSchema]


class WhatIfSimulationRequest(BaseModel):
    preset_key: Optional[str] = Field(
        None,
        description="Optional preset ('user_household', 'normal_working', 'work_from_home', 'high_energy')",
    )
    tariff_code: str = "bescom_domestic_2026"
    billing_days: int = Field(default=30, ge=1, le=60)
    monthly_budget_inr: Optional[float] = Field(default=None, gt=0)
    occupants_count: int = Field(default=3, ge=1, le=12)
    work_from_home_days: int = Field(default=2, ge=0, le=7)
    ac_daily_hours_delta: float = Field(default=0.0, ge=-12.0, le=12.0)
    fan_daily_hours_delta: float = Field(default=0.0, ge=-12.0, le=12.0)
    lighting_daily_hours_delta: float = Field(default=0.0, ge=-8.0, le=8.0)
    washing_machine_cycles_per_week: Optional[float] = Field(None, ge=0.0, le=14.0)
    shift_flexible_loads_to_off_peak: bool = False
    ac_thermostat_eco_mode: bool = False
    appliance_hour_overrides: Dict[str, float] = Field(default_factory=dict)


class WhatIfSimulationResponse(BaseModel):
    simulation_id: str
    household_name: str
    is_demo: bool
    preset_key: str
    model_version: str
    simulated_at: str
    billing_days: int
    tariff: TariffConfigSchema
    baseline: ScenarioMetricsBreakdown
    modified: ScenarioMetricsBreakdown
    recommended: ScenarioMetricsBreakdown
    delta_kwh: float
    delta_cost_inr: float
    monthly_savings_vs_modified_inr: float
    annual_projected_savings_inr: float
    confidence: float
    calibration_status: str
    input_data_sources: List[str]
    assumptions: List[str]
    missing_data_hints: List[str]


class CalibrationRequest(BaseModel):
    preset_key: Optional[str] = "user_household"
    reference_bill_kwh: Optional[float] = Field(
        None,
        gt=0,
        description="Actual billed kWh; if omitted, uses latest electricity bill from utility_records",
    )
    reference_bill_amount_inr: Optional[float] = Field(None, gt=0)
    billing_days: int = Field(default=30, ge=1, le=60)


class ApplianceCalibrationAdjustment(BaseModel):
    appliance_id: str
    appliance_name: str
    room_name: str
    rated_power_watts: float
    original_daily_hours: float
    calibrated_daily_hours: float
    min_daily_hours: float
    max_daily_hours: float
    original_monthly_kwh: float
    calibrated_monthly_kwh: float
    previous_origin: str
    new_origin: str
    confidence_before: float
    confidence_after: float
    adjustment_reason: str


class CalibrationResponse(BaseModel):
    calibration_id: str
    calibrated_at: str
    bill_source_origin: str
    reference_bill_kwh: float
    reference_bill_amount_inr: Optional[float] = None
    billing_days: int
    original_estimated_kwh: float
    calibrated_estimated_kwh: float
    unexplained_residual_kwh: float
    residual_error_pct: float
    confidence_before: float
    confidence_after: float
    adjustments: List[ApplianceCalibrationAdjustment]
    summary_explanation: str


class OptimisationRequest(BaseModel):
    preset_key: Optional[str] = "user_household"
    tariff_code: str = "bescom_domestic_2026"
    target_budget_inr: float = Field(default=3000.0, gt=0)
    preserve_ac_minimum_comfort: bool = True
    work_from_home_days: int = Field(default=2, ge=0, le=7)
    occupants_count: int = Field(default=3, ge=1, le=12)


class ScheduleOptionItem(BaseModel):
    option_id: str
    title: str
    strategy_summary: str
    estimated_monthly_kwh: float
    estimated_monthly_cost_inr: float
    monthly_savings_inr: float
    annual_savings_inr: float
    meets_budget: bool
    comfort_impact: str
    schedule_changes: List[str]
    confidence: float


class OptimisationResponse(BaseModel):
    optimised_at: str
    baseline_kwh: float
    baseline_cost_inr: float
    target_budget_inr: float
    constraints_respected: List[str]
    options: List[ScheduleOptionItem]


class TwinExplanationRequest(BaseModel):
    question: str = Field(
        default="Explain the energy and cost difference between my baseline, modified, and recommended scenarios.",
        min_length=1,
        max_length=2000,
    )
    simulation_summary: Dict[str, Any] = Field(default_factory=dict)


class TwinExplanationResponse(BaseModel):
    question: str
    explanation: str
    evidence_used: List[str]
    deterministic_numbers_verified: bool = True
    generated_at: str


class ESP32ReadingItem(BaseModel):
    sequence_num: int
    recorded_at: str
    power_watts: float
    voltage_v: float = 230.0
    current_a: float
    energy_kwh: float
    data_origin: str = "SIMULATED"


class ESP32TelemetryResponse(BaseModel):
    device_name: str
    hardware_type: str
    connectivity_status: str
    is_simulated_stream: bool
    data_origin: str
    last_sync_at: str
    instantaneous_power_watts: float
    voltage_v: float
    current_a: float
    today_accumulated_kwh: float
    readings: List[ESP32ReadingItem]
