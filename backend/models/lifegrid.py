import uuid
import enum
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional, List
from sqlalchemy import (
    String,
    Integer,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Numeric,
    JSON,
    Text,
    Index,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from utils.database import Base


class DataOrigin(str, enum.Enum):
    """
    Five-tier provenance taxonomy required by LIFEGRID:
    A. MEASURED — Direct sensor reading (e.g., ESP32 CT clamp / smart meter).
    B. DOCUMENT_EXTRACTED — Extracted from uploaded electricity bill PDF/image.
    C. USER_ESTIMATE — Entered or adjusted by the household user.
    D. MODEL_DERIVED — Inferred by the bounded Digital Twin calibration engine.
    E. SIMULATED — Hypothetical What-If scenario or preconfigured exhibition preset.
    """
    MEASURED = "MEASURED"
    DOCUMENT_EXTRACTED = "DOCUMENT_EXTRACTED"
    USER_ESTIMATE = "USER_ESTIMATE"
    MODEL_DERIVED = "MODEL_DERIVED"
    SIMULATED = "SIMULATED"


class TariffConfiguration(Base):
    __tablename__ = "tariff_configurations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    code: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    provider: Mapped[str] = mapped_column(String(160), nullable=False)
    region: Mapped[str] = mapped_column(String(120), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="INR")
    fixed_charge_inr: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("120.00")
    )
    tax_percent: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("5.00")
    )
    slabs_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    tod_rules_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    data_origin: Mapped[str] = mapped_column(
        String(40), nullable=False, default=DataOrigin.USER_ESTIMATE.value
    )
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.90)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class Household(Base):
    __tablename__ = "households"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False, default="Bengaluru")
    climate_zone: Mapped[str] = mapped_column(
        String(80), nullable=False, default="Moderate-Warm"
    )
    occupants_count: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    work_from_home_days: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    monthly_budget_inr: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("3000.00")
    )
    floor_area_sqft: Mapped[int] = mapped_column(Integer, nullable=False, default=1150)
    tariff_code: Mapped[str] = mapped_column(
        String(80), nullable=False, default="bescom_domestic_2026"
    )
    data_origin: Mapped[str] = mapped_column(
        String(40), nullable=False, default=DataOrigin.USER_ESTIMATE.value
    )
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.82)
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    rooms: Mapped[List["Room"]] = relationship(
        "Room", back_populates="household", cascade="all, delete-orphan"
    )
    appliances: Mapped[List["Appliance"]] = relationship(
        "Appliance", back_populates="household", cascade="all, delete-orphan"
    )


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    household_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("households.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    room_type: Mapped[str] = mapped_column(String(60), nullable=False, default="living")
    floor_plan_x: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    floor_plan_y: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    floor_plan_w: Mapped[int] = mapped_column(Integer, nullable=False, default=200)
    floor_plan_h: Mapped[int] = mapped_column(Integer, nullable=False, default=140)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    household: Mapped["Household"] = relationship("Household", back_populates="rooms")
    appliances: Mapped[List["Appliance"]] = relationship(
        "Appliance", back_populates="room"
    )


class Appliance(Base):
    __tablename__ = "appliances"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    household_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("households.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    room_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("rooms.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    room_name: Mapped[str] = mapped_column(String(120), nullable=False, default="Living Room")
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    rated_power_watts: Mapped[float] = mapped_column(Float, nullable=False)
    daily_hours: Mapped[float] = mapped_column(Float, nullable=False)
    min_daily_hours: Mapped[float] = mapped_column(Float, nullable=False, default=0.5)
    max_daily_hours: Mapped[float] = mapped_column(Float, nullable=False, default=16.0)
    days_per_week: Mapped[float] = mapped_column(Float, nullable=False, default=7.0)
    duty_cycle: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    is_essential: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_shiftable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    wfh_sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    preferred_window: Mapped[str] = mapped_column(
        String(80), nullable=False, default="18:00-23:00"
    )
    data_origin: Mapped[str] = mapped_column(
        String(40), nullable=False, default=DataOrigin.USER_ESTIMATE.value
    )
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.80)
    last_calibrated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    household: Mapped["Household"] = relationship(
        "Household", back_populates="appliances"
    )
    room: Mapped[Optional["Room"]] = relationship("Room", back_populates="appliances")


class CalibrationRun(Base):
    __tablename__ = "calibration_runs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    household_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("households.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reference_bill_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    reference_bill_amount_inr: Mapped[Optional[float]] = mapped_column(
        Float, nullable=True
    )
    billing_days: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    original_estimated_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    calibrated_estimated_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    residual_error_pct: Mapped[float] = mapped_column(Float, nullable=False)
    parameter_adjustments_json: Mapped[list] = mapped_column(
        JSON, nullable=False, default=list
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    confidence_after: Mapped[float] = mapped_column(Float, nullable=False, default=0.88)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class SimulationScenario(Base):
    __tablename__ = "simulation_scenarios"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    household_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("households.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    preset_key: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    modifications_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    baseline_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    modified_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    baseline_cost_inr: Mapped[float] = mapped_column(Float, nullable=False)
    modified_cost_inr: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_cost_inr: Mapped[float] = mapped_column(Float, nullable=False)
    uncertainty_low_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    uncertainty_high_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    assumptions_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    model_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="lifegrid-twin-v1.0"
    )
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.84)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class EnergyDevice(Base):
    __tablename__ = "energy_devices"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    household_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("households.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    device_name: Mapped[str] = mapped_column(
        String(120), nullable=False, default="ESP32 Main CT Node"
    )
    hardware_type: Mapped[str] = mapped_column(
        String(60), nullable=False, default="ESP32_SCT013_100A"
    )
    device_token_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="online")
    calibration_factor: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class EnergyReading(Base):
    __tablename__ = "energy_readings"
    __table_args__ = (
        Index("ix_energy_readings_device_seq", "device_id", "sequence_num", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    device_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("energy_devices.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    power_watts: Mapped[float] = mapped_column(Float, nullable=False)
    voltage_v: Mapped[float] = mapped_column(Float, nullable=False, default=230.0)
    current_a: Mapped[float] = mapped_column(Float, nullable=False)
    energy_kwh: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    sequence_num: Mapped[int] = mapped_column(Integer, nullable=False)
    data_origin: Mapped[str] = mapped_column(
        String(40), nullable=False, default=DataOrigin.MEASURED.value
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

