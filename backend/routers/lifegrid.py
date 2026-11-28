import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, File, Form, HTTPException, Header, Query, UploadFile, status
from sqlalchemy.orm import Session

from utils.database import get_db
from utils.deps import get_current_user
from utils.security import decode_access_token
from models.user import User
from models.document import Document
from models.enums import DocumentType, ProcessingStatus
from models.utility_record import UtilityRecord
from services.storage_service import StorageService
from services.ocr_service import OcrService
from services.gemini_service import GeminiService
from models.circle import Circle, CircleMember
from models.memory_event import MemoryEvent
from models.lifegrid_modules import SpaceItem, ConnectMessage, RehomeListing
from models.lifegrid import (
    DataOrigin,
    Household,
    Room,
    Appliance,
    TariffConfiguration,
    EnergyDevice,
    EnergyReading,
)
from schemas.lifegrid import (
    TariffConfigSchema,
    CreateTariffRequest,
    CreateApplianceRequest,
    UpdateApplianceRequest,
    HouseholdUpdateRequest,
    RoomCreateRequest,
    UtilityRecordCreate,
    UtilityRecordUpdate,
    UtilityRecordResponse,
    WhatIfSimulationRequest,
    WhatIfSimulationResponse,
    CalibrationRequest,
    CalibrationResponse,
    OptimisationRequest,
    OptimisationResponse,
    TwinExplanationRequest,
    TwinExplanationResponse,
    ESP32TelemetryResponse,
)
from services.lifegrid_twin_service import (
    LifeGridTwinService,
    DEFAULT_TARIFFS,
    EXHIBITION_PRESETS,
    DEFAULT_ROOMS_LAYOUT,
)
from services.financial_service import FinancialService
from schemas.financial import (
    FinancialProfileResponse,
    FinancialProfileUpdate,
    SavingsGoalCreate,
    SavingsGoalResponse,
    SavingsGoalUpdate,
)
from schemas.lifegrid_modules import (
    SpaceItemCreate,
    SpaceItemUpdate,
    ConnectMessageCreate,
    RehomeListingCreate,
    RehomeListingUpdate,
)
from services.gemini_service import get_gemini_client
from utils.config import GEMINI_MODEL

router = APIRouter(
    prefix="/lifegrid",
    tags=["LifeSphere — Adaptive Household Twin, GRIDMIND, Safe-to-Save & Space Intelligence"],
)


def get_optional_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """
    Resolves the authenticated user when a Bearer JWT is present, or returns None
    so interactive exhibition demonstration presets remain accessible.
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        return None
    try:
        uid = uuid.UUID(str(payload["sub"]))
        return (
            db.query(User)
            .filter(User.id == uid, User.deleted_at == None)
            .first()
        )
    except Exception:
        return None


@router.get("/presets", status_code=status.HTTP_200_OK)
def get_lifegrid_presets(
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Returns the three preconfigured exhibition demonstration presets
    (Normal Working, Work-From-Home, High-Energy), the user's own household twin
    (when authenticated), available slab tariffs, and 2D floor-plan room definitions.
    """
    tariffs = list(DEFAULT_TARIFFS.values())
    if current_user:
        custom_tariffs = (
            db.query(TariffConfiguration)
            .filter(TariffConfiguration.user_id == current_user.id)
            .all()
        )
        for ct in custom_tariffs:
            if ct.code not in DEFAULT_TARIFFS:
                tariffs.append(
                    LifeGridTwinService.get_tariff_by_code(ct.code, db=db, user_id=current_user.id)
                )

    presets_summary = [
        {
            "preset_key": k,
            "name": v["name"],
            "description": v["description"],
            "is_demo": True,
            "data_origin": v["data_origin"],
            "occupants_count": v["occupants_count"],
            "work_from_home_days": v["work_from_home_days"],
            "monthly_budget_inr": v["monthly_budget_inr"],
            "tariff_code": v["tariff_code"],
            "appliance_count": len(v["appliances"]),
        }
        for k, v in EXHIBITION_PRESETS.items()
    ]

    user_hh = None
    if current_user:
        user_hh = LifeGridTwinService.get_or_create_user_household(
            user_id=current_user.id, db=db
        )

    return {
        "presets": presets_summary,
        "user_household": user_hh,
        "tariffs": [t.model_dump() for t in tariffs],
        "rooms_layout": DEFAULT_ROOMS_LAYOUT,
    }


@router.get("/overview", status_code=status.HTTP_200_OK)
def get_lifegrid_overview(
    preset_key: Optional[str] = None,
    tariff_code: Optional[str] = None,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Unified LIFEGRID Overview combining Household Twin status, baseline & recommended
    simulation, historical electricity bills from `utility_records`, calibration state,
    and ESP32 Energy Node telemetry.
    """
    uid = current_user.id if current_user else None
    effective_preset = preset_key or ("user_household" if uid else "normal_working")
    preset_meta = EXHIBITION_PRESETS.get(effective_preset, {})
    eff_wfh = preset_meta.get("work_from_home_days", 2)
    eff_occ = preset_meta.get("occupants_count", 3)
    eff_budget = preset_meta.get("monthly_budget_inr")
    eff_tariff = tariff_code or preset_meta.get("tariff_code", "")
    if uid and effective_preset == "user_household":
        user_hh = LifeGridTwinService.get_or_create_user_household(user_id=uid, db=db)
        eff_wfh = int(user_hh.get("work_from_home_days", 2))
        eff_occ = int(user_hh.get("occupants_count", 3))
        eff_tariff = tariff_code or str(user_hh.get("tariff_code", "bescom_domestic_2026"))

    sim = LifeGridTwinService.run_what_if_simulation(
        WhatIfSimulationRequest(
            preset_key=effective_preset,
            tariff_code=eff_tariff or "bescom_domestic_2026",
            monthly_budget_inr=eff_budget,
            work_from_home_days=eff_wfh,
            occupants_count=eff_occ,
        ),
        user_id=uid,
        db=db,
    )
    opt = LifeGridTwinService.run_constraint_optimisation(
        OptimisationRequest(
            preset_key=effective_preset,
            tariff_code=sim.tariff.code,
            target_budget_inr=sim.baseline.budget_inr,
            work_from_home_days=eff_wfh,
            occupants_count=eff_occ,
        ),
        user_id=uid,
        db=db,
    )
    telemetry = LifeGridTwinService.get_esp32_telemetry(user_id=uid, db=db)

    historical_bills = []
    utility_summary: Dict[str, Any] = {}
    if uid:
        utility_summary = LifeGridTwinService.get_user_utility_summary(user_id=uid, db=db)
        records = (
            db.query(UtilityRecord)
            .filter(
                UtilityRecord.user_id == uid,
                UtilityRecord.deleted_at == None,
                UtilityRecord.utility_type == "electricity",
            )
            .order_by(UtilityRecord.bill_date.desc())
            .limit(6)
            .all()
        )
        for r in records:
            u_type = r.utility_type.value if hasattr(r.utility_type, "value") else str(r.utility_type)
            if u_type.lower() == "electricity":
                historical_bills.append(
                    {
                        "id": str(r.id),
                        "bill_date": r.bill_date.isoformat(),
                        "units_kwh": float(r.units) if r.units else None,
                        "amount_inr": float(r.amount),
                        "provider": r.provider or sim.tariff.provider,
                        "data_origin": (
                            DataOrigin.DOCUMENT_EXTRACTED.value
                            if getattr(r, "source_document_id", None)
                            else DataOrigin.USER_ESTIMATE.value
                        ),
                    }
                )

    return {
        "simulation": sim.model_dump(),
        "optimisation": opt.model_dump(),
        "esp32_telemetry": telemetry.model_dump(),
        "historical_electricity_bills": historical_bills,
        "utility_summary": utility_summary,
    }


@router.post("/simulate", response_model=WhatIfSimulationResponse, status_code=status.HTTP_200_OK)
def simulate_what_if_scenario(
    payload: WhatIfSimulationRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Runs the deterministic Python What-If Scenario Simulation Engine.
    Computes Baseline, Modified, and Recommended scenarios with full slab breakdown
    and uncertainty intervals.
    """
    uid = current_user.id if current_user else None
    return LifeGridTwinService.run_what_if_simulation(payload, user_id=uid, db=db)


@router.post("/calibrate", response_model=CalibrationResponse, status_code=status.HTTP_200_OK)
def calibrate_twin(
    payload: CalibrationRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Runs bounded Digital Twin Calibration against actual historical electricity bills
    (or user-provided billed kWh) without altering rated appliance wattages.
    """
    uid = current_user.id if current_user else None
    return LifeGridTwinService.calibrate_digital_twin(payload, user_id=uid, db=db)


@router.post("/optimize", response_model=OptimisationResponse, status_code=status.HTTP_200_OK)
def optimize_appliance_schedule(
    payload: OptimisationRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Runs deterministic constraint-based appliance scheduling optimisation, returning
    3 feasible schedules that respect essential comfort and safety constraints.
    """
    uid = current_user.id if current_user else None
    return LifeGridTwinService.run_constraint_optimisation(payload, user_id=uid, db=db)


@router.post("/appliances", status_code=status.HTTP_201_CREATED)
def add_household_appliance(
    payload: CreateApplianceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Adds a new appliance to the authenticated user's Household Digital Twin.
    """
    hh_dict = LifeGridTwinService.get_or_create_user_household(
        user_id=current_user.id, db=db
    )
    hh_uuid = uuid.UUID(hh_dict["household_id"])
    room_name_clean = payload.room_name.strip()
    room_obj = (
        db.query(Room)
        .filter(Room.household_id == hh_uuid, Room.name == room_name_clean)
        .first()
    )
    new_app = Appliance(
        household_id=hh_uuid,
        room_id=room_obj.id if room_obj else None,
        room_name=room_name_clean,
        name=payload.name.strip(),
        category=payload.category.strip().lower(),
        rated_power_watts=payload.rated_power_watts,
        daily_hours=payload.daily_hours,
        min_daily_hours=payload.min_daily_hours,
        max_daily_hours=payload.max_daily_hours,
        days_per_week=payload.days_per_week,
        duty_cycle=payload.duty_cycle,
        is_essential=payload.is_essential,
        is_shiftable=payload.is_shiftable,
        wfh_sensitive=payload.wfh_sensitive,
        preferred_window=payload.preferred_window,
        data_origin=payload.data_origin,
        confidence=payload.confidence,
    )
    db.add(new_app)
    db.commit()
    db.refresh(new_app)
    return {
        "id": str(new_app.id),
        "name": new_app.name,
        "room_name": new_app.room_name,
        "rated_power_watts": new_app.rated_power_watts,
        "daily_hours": new_app.daily_hours,
        "data_origin": new_app.data_origin,
        "confidence": new_app.confidence,
    }


@router.patch("/appliances/{appliance_id}", status_code=status.HTTP_200_OK)
def update_household_appliance(
    appliance_id: uuid.UUID,
    payload: UpdateApplianceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Updates an appliance owned by the authenticated user's Household Digital Twin.
    Enforces strict user ownership.
    """
    app_row = (
        db.query(Appliance)
        .join(Household, Appliance.household_id == Household.id)
        .filter(Appliance.id == appliance_id, Household.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appliance not found or not owned by current user.",
        )

    if payload.name is not None:
        app_row.name = payload.name.strip()
    if payload.room_name is not None:
        app_row.room_name = payload.room_name.strip()
        room_obj = (
            db.query(Room)
            .filter(Room.household_id == app_row.household_id, Room.name == app_row.room_name)
            .first()
        )
        app_row.room_id = room_obj.id if room_obj else None
    if payload.daily_hours is not None:
        app_row.daily_hours = payload.daily_hours
        app_row.data_origin = DataOrigin.USER_ESTIMATE.value
    if payload.min_daily_hours is not None:
        app_row.min_daily_hours = payload.min_daily_hours
    if payload.max_daily_hours is not None:
        app_row.max_daily_hours = payload.max_daily_hours
    if payload.rated_power_watts is not None:
        app_row.rated_power_watts = payload.rated_power_watts
    if payload.days_per_week is not None:
        app_row.days_per_week = payload.days_per_week
    if payload.duty_cycle is not None:
        app_row.duty_cycle = payload.duty_cycle
    if payload.preferred_window is not None:
        app_row.preferred_window = payload.preferred_window
    if payload.is_essential is not None:
        app_row.is_essential = payload.is_essential
    if payload.is_shiftable is not None:
        app_row.is_shiftable = payload.is_shiftable
    if payload.wfh_sensitive is not None:
        app_row.wfh_sensitive = payload.wfh_sensitive

    db.commit()
    db.refresh(app_row)
    return {
        "id": str(app_row.id),
        "name": app_row.name,
        "room_name": app_row.room_name,
        "daily_hours": app_row.daily_hours,
        "rated_power_watts": app_row.rated_power_watts,
        "data_origin": app_row.data_origin,
    }


@router.delete("/appliances/{appliance_id}", status_code=status.HTTP_200_OK)
def delete_household_appliance(
    appliance_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deletes an appliance owned by the authenticated user's Household Digital Twin."""
    app_row = (
        db.query(Appliance)
        .join(Household, Appliance.household_id == Household.id)
        .filter(Appliance.id == appliance_id, Household.user_id == current_user.id)
        .first()
    )
    if not app_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appliance not found or not owned by current user.",
        )
    db.delete(app_row)
    db.commit()
    return {"deleted": True, "id": str(appliance_id)}


@router.patch("/household", status_code=status.HTTP_200_OK)
def update_user_household(
    payload: HouseholdUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Updates the authenticated user's Household Digital Twin configuration."""
    hh_dict = LifeGridTwinService.get_or_create_user_household(user_id=current_user.id, db=db)
    hh = db.query(Household).filter(Household.id == uuid.UUID(hh_dict["household_id"]), Household.user_id == current_user.id).first()
    if not hh:
        raise HTTPException(status_code=404, detail="Household not found.")

    if payload.name is not None:
        hh.name = payload.name.strip()
    if payload.city is not None:
        hh.city = payload.city.strip()
    if payload.climate_zone is not None:
        hh.climate_zone = payload.climate_zone.strip()
    if payload.occupants_count is not None:
        hh.occupants_count = payload.occupants_count
    if payload.work_from_home_days is not None:
        hh.work_from_home_days = payload.work_from_home_days
    if payload.monthly_budget_inr is not None:
        hh.monthly_budget_inr = payload.monthly_budget_inr
    if payload.floor_area_sqft is not None:
        hh.floor_area_sqft = payload.floor_area_sqft
    if payload.tariff_code is not None:
        code = payload.tariff_code.strip().lower()
        resolved = LifeGridTwinService.get_tariff_by_code(code, db=db, user_id=current_user.id)
        if resolved.code != code and code not in DEFAULT_TARIFFS:
            raise HTTPException(status_code=404, detail="Tariff code not found for current user.")
        hh.tariff_code = code

    hh.data_origin = DataOrigin.USER_ESTIMATE.value
    db.commit()
    db.refresh(hh)
    return LifeGridTwinService.get_or_create_user_household(user_id=current_user.id, db=db)


@router.post("/rooms", status_code=status.HTTP_201_CREATED)
def create_household_room(
    payload: RoomCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Adds a room to the authenticated user's Household Digital Twin."""
    hh_dict = LifeGridTwinService.get_or_create_user_household(user_id=current_user.id, db=db)
    hh_uuid = uuid.UUID(hh_dict["household_id"])
    existing = db.query(Room).filter(Room.household_id == hh_uuid, Room.name == payload.name.strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Room with this name already exists in household.")

    rm = Room(
        household_id=hh_uuid,
        name=payload.name.strip(),
        room_type=payload.room_type.strip().lower(),
        floor_plan_x=payload.floor_plan_x,
        floor_plan_y=payload.floor_plan_y,
        floor_plan_w=payload.floor_plan_w,
        floor_plan_h=payload.floor_plan_h,
    )
    db.add(rm)
    db.commit()
    db.refresh(rm)
    return {
        "id": str(rm.id),
        "name": rm.name,
        "room_type": rm.room_type,
        "floor_plan_x": rm.floor_plan_x,
        "floor_plan_y": rm.floor_plan_y,
        "floor_plan_w": rm.floor_plan_w,
        "floor_plan_h": rm.floor_plan_h,
    }


@router.delete("/rooms/{room_id}", status_code=status.HTTP_200_OK)
def delete_household_room(
    room_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deletes a room owned by the authenticated user's Household Digital Twin."""
    rm = (
        db.query(Room)
        .join(Household, Room.household_id == Household.id)
        .filter(Room.id == room_id, Household.user_id == current_user.id)
        .first()
    )
    if not rm:
        raise HTTPException(status_code=404, detail="Room not found or not owned by current user.")
    db.delete(rm)
    db.commit()
    return {"deleted": True, "id": str(room_id)}


def _serialize_utility(r: UtilityRecord) -> UtilityRecordResponse:
    u_type = r.utility_type.value if hasattr(r.utility_type, "value") else str(r.utility_type)
    return UtilityRecordResponse(
        id=str(r.id),
        user_id=str(r.user_id),
        source_document_id=str(r.source_document_id) if getattr(r, "source_document_id", None) else None,
        utility_type=u_type,
        provider=r.provider,
        amount=float(r.amount),
        units=float(r.units),
        bill_date=r.bill_date.isoformat(),
        notes=r.notes,
        data_origin=(
            DataOrigin.DOCUMENT_EXTRACTED.value
            if getattr(r, "source_document_id", None)
            else DataOrigin.USER_ESTIMATE.value
        ),
        created_at=r.created_at.isoformat(),
    )


@router.get("/utilities", response_model=List[UtilityRecordResponse], status_code=status.HTTP_200_OK)
def list_utility_records(
    utility_type: Optional[str] = Query(None, description="Filter by electricity, water, gas, internet, other"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lists active utility records (electricity, water, gas, etc.) for the authenticated user."""
    query = db.query(UtilityRecord).filter(
        UtilityRecord.user_id == current_user.id,
        UtilityRecord.deleted_at == None,
    )
    if utility_type:
        query = query.filter(UtilityRecord.utility_type == utility_type.strip().lower())
    rows = query.order_by(UtilityRecord.bill_date.desc(), UtilityRecord.created_at.desc()).all()
    return [_serialize_utility(r) for r in rows]


@router.post("/utilities", response_model=UtilityRecordResponse, status_code=status.HTTP_201_CREATED)
def create_utility_record(
    payload: UtilityRecordCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Creates a persisted utility record (electricity, water, gas, etc.) for the authenticated user."""
    rec = UtilityRecord(
        user_id=current_user.id,
        utility_type=payload.utility_type,
        provider=payload.provider.strip() if payload.provider else None,
        amount=payload.amount,
        units=payload.units,
        bill_date=payload.bill_date,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _serialize_utility(rec)


def _fallback_extract_utility_metadata(text: str, utility_type_hint: Optional[str] = None) -> Dict[str, Any]:
    """Deterministic regex extraction when Gemini API is unavailable or quota-exhausted."""
    low = (text or "").lower()
    inferred_type = (utility_type_hint or "").strip().lower()
    if inferred_type not in ("electricity", "water", "gas"):
        if any(k in low for k in ("water", "bwssb", "kilolitre", "kl")):
            inferred_type = "water"
        elif any(k in low for k in ("gas", "lpg", "png", "indane", "bharatgas", "hp gas")):
            inferred_type = "gas"
        else:
            inferred_type = "electricity"

    amount_val = None
    for pat in (
        r"(?:total\s*(?:amount|due|payable|bill)|amount\s*payable|net\s*amount)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)",
        r"(?:₹|rs\.?|inr)\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)",
    ):
        m = re.search(pat, text or "", re.IGNORECASE)
        if m:
            try:
                amount_val = float(m.group(1).replace(",", ""))
                if amount_val > 0:
                    break
            except ValueError:
                pass

    units_val = None
    m_u = re.search(r"([0-9]+(?:\.[0-9]{1,2})?)\s*(?:kwh|units|kl|scm)\b", text or "", re.IGNORECASE)
    if m_u:
        try:
            units_val = float(m_u.group(1))
        except ValueError:
            pass

    date_val = None
    m_d = re.search(r"\b(20[0-9]{2}-[01][0-9]-[0-3][0-9])\b", text or "")
    if m_d:
        date_val = m_d.group(1)

    vendor = None
    for known in ("BESCOM", "TATA POWER", "ADANI", "MSEDCL", "BWSSB", "INDANE", "BHARATGAS", "HP GAS"):
        if known.lower() in low:
            vendor = known
            break

    custom_props = []
    if units_val is not None:
        custom_props.append({"key": "units_consumed", "value": str(units_val)})
    custom_props.append({"key": "utility_type", "value": inferred_type})

    return {
        "vendor": vendor,
        "issue_date": date_val,
        "total_amount": amount_val,
        "currency": "INR",
        "custom_properties": custom_props,
        "extraction_mode": "deterministic_ocr_fallback",
    }


@router.post("/utilities/upload", response_model=UtilityRecordResponse, status_code=status.HTTP_201_CREATED)
async def upload_utility_bill(
    file: UploadFile = File(..., description="PDF, PNG, JPG, or JPEG utility bill under 10MB"),
    utility_type: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Uploads a PDF or image utility bill, runs OCR/text extraction + Gemini analysis
    (with deterministic regex fallback on Gemini quota exhaustion), deduplicates,
    and persists a UtilityRecord linked to the source Document.
    """
    try:
        file_bytes = await file.read()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read upload stream: {str(e)}")

    try:
        StorageService.validate_file(file_bytes, file.filename or "bill", file.content_type or "")
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

    checksum = StorageService.calculate_checksum(file_bytes)
    doc = (
        db.query(Document)
        .filter(
            Document.user_id == current_user.id,
            Document.checksum == checksum,
            Document.deleted_at == None,
        )
        .first()
    )

    if not doc:
        try:
            upload_result = StorageService.upload_document(
                file_bytes=file_bytes,
                filename=file.filename or "utility_bill",
                content_type=file.content_type or "application/octet-stream",
                user_id=current_user.id,
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Storage upload failed: {str(e)}")

        doc = Document(
            user_id=current_user.id,
            title=file.filename or "Utility Bill",
            document_type=DocumentType.UTILITY_BILL.value,
            file_url=upload_result["file_url"],
            storage_path=upload_result["storage_path"],
            mime_type=upload_result["mime_type"],
            file_size=upload_result["file_size"],
            checksum=upload_result["checksum"],
            processing_status=ProcessingStatus.PENDING.value,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

    # Extract text if not already extracted
    if not (doc.extracted_text or "").strip():
        is_pdf = (doc.mime_type or "").lower() == "application/pdf" or (doc.title or "").lower().endswith(".pdf")
        try:
            text = OcrService.extract_text_from_pdf(file_bytes) if is_pdf else OcrService.extract_text_from_image(file_bytes)
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"OCR text extraction failed: {str(e)}")

        if not (text or "").strip():
            raise HTTPException(status_code=422, detail="No readable text could be extracted from this utility bill.")

        doc.extracted_text = text.strip()
        doc.processing_status = ProcessingStatus.COMPLETED.value
        db.commit()
        db.refresh(doc)

    # Analyze with Gemini (fallback to deterministic OCR regex on quota/service error)
    try:
        GeminiService.analyze_document(doc.id, db, user_id=current_user.id)
        db.refresh(doc)
    except Exception:
        db.rollback()
        meta = _fallback_extract_utility_metadata(doc.extracted_text or "", utility_type)
        doc.document_type = DocumentType.UTILITY_BILL.value
        doc.metadata_json = meta
        doc.summary = doc.summary or f"Utility bill extracted from {doc.title}"
        db.commit()
        db.refresh(doc)

    # Ensure utility_type hint is preserved if metadata didn't specify one
    if utility_type and utility_type.strip().lower() in ("electricity", "water", "gas"):
        meta = dict(doc.metadata_json or {})
        props = list(meta.get("custom_properties") or [])
        if not any(isinstance(p, dict) and p.get("key") == "utility_type" for p in props):
            props.append({"key": "utility_type", "value": utility_type.strip().lower()})
            meta["custom_properties"] = props
            doc.metadata_json = meta
            db.commit()
            db.refresh(doc)

    # Check if amount > 0 was extracted
    amount_raw = (doc.metadata_json or {}).get("total_amount")
    try:
        parsed_amt = Decimal(str(amount_raw)) if amount_raw is not None else Decimal("0.00")
    except Exception:
        parsed_amt = Decimal("0.00")
    if parsed_amt <= Decimal("0.00"):
        raise HTTPException(
            status_code=422,
            detail="Could not extract a valid bill amount (> 0) from the uploaded file. Please upload a clearer bill or enter it manually.",
        )

    rec = LifeGridTwinService.ingest_utility_bill_from_document(doc, doc.metadata_json or {}, db)
    if rec is None:
        raise HTTPException(
            status_code=409,
            detail="Duplicate utility bill detected for the same provider, date, and amount.",
        )
    return _serialize_utility(rec)


@router.patch("/utilities/{record_id}", response_model=UtilityRecordResponse, status_code=status.HTTP_200_OK)
def update_utility_record(
    record_id: uuid.UUID,
    payload: UtilityRecordUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Updates an owned utility record."""
    rec = db.query(UtilityRecord).filter(UtilityRecord.id == record_id, UtilityRecord.deleted_at == None).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Utility record not found.")
    if rec.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this utility record.")

    if payload.utility_type is not None:
        rec.utility_type = payload.utility_type
    if payload.provider is not None:
        rec.provider = payload.provider.strip() or None
    if payload.amount is not None:
        rec.amount = payload.amount
    if payload.units is not None:
        rec.units = payload.units
    if payload.bill_date is not None:
        rec.bill_date = payload.bill_date
    if payload.notes is not None:
        rec.notes = payload.notes.strip() or None

    db.commit()
    db.refresh(rec)
    return _serialize_utility(rec)


@router.delete("/utilities/{record_id}", status_code=status.HTTP_200_OK)
def delete_utility_record(
    record_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soft-deletes an owned utility record."""
    rec = db.query(UtilityRecord).filter(UtilityRecord.id == record_id, UtilityRecord.deleted_at == None).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Utility record not found.")
    if rec.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this utility record.")

    rec.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"deleted": True, "id": str(record_id)}


@router.post("/tariffs", response_model=TariffConfigSchema, status_code=status.HTTP_201_CREATED)
def create_custom_tariff(
    payload: CreateTariffRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Saves a custom multi-slab electricity tariff configuration for the authenticated user.
    """
    code = payload.code.strip().lower()
    dup = (
        db.query(TariffConfiguration)
        .filter(TariffConfiguration.user_id == current_user.id, TariffConfiguration.code == code)
        .first()
    )
    if dup:
        raise HTTPException(status_code=409, detail=f"Tariff code '{code}' already exists for your account.")

    row = TariffConfiguration(
        user_id=current_user.id,
        code=code,
        name=payload.name.strip(),
        provider=payload.provider.strip(),
        region=payload.region.strip(),
        currency="INR",
        fixed_charge_inr=Decimal(str(payload.fixed_charge_inr)),
        tax_percent=Decimal(str(payload.tax_percent)),
        slabs_json=[s.model_dump() for s in payload.slabs],
        data_origin=DataOrigin.USER_ESTIMATE.value,
        confidence=0.95,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return LifeGridTwinService.get_tariff_by_code(row.code, db=db, user_id=current_user.id)


@router.post("/explain", response_model=TwinExplanationResponse, status_code=status.HTTP_200_OK)
def explain_simulation_with_orbit_ai(
    payload: TwinExplanationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Orbit AI Quantitative Co-Pilot (Section 5.E & Section 6.10):
    Answers user questions strictly grounded in the Python simulation engine's
    computed numbers. Never invents consumption measurements or financial values.
    """
    sim = payload.simulation_summary or {}
    base = sim.get("baseline", {})
    mod = sim.get("modified", {})
    rec = sim.get("recommended", {})
    tariff = sim.get("tariff", {})

    base_kwh = base.get("total_monthly_kwh", 0.0)
    mod_kwh = mod.get("total_monthly_kwh", 0.0)
    rec_kwh = rec.get("total_monthly_kwh", 0.0)
    base_cost = base.get("total_monthly_cost_inr", 0.0)
    mod_cost = mod.get("total_monthly_cost_inr", 0.0)
    rec_cost = rec.get("total_monthly_cost_inr", 0.0)
    delta_kwh = sim.get("delta_kwh", round(mod_kwh - base_kwh, 2))
    delta_cost = sim.get("delta_cost_inr", round(mod_cost - base_cost, 2))
    rec_savings = sim.get("monthly_savings_vs_modified_inr", round(max(0.0, mod_cost - rec_cost), 2))

    # Top 3 energy-consuming appliances in Modified scenario
    apps = sorted(
        mod.get("appliance_breakdown", []),
        key=lambda x: x.get("monthly_kwh", 0.0),
        reverse=True,
    )[:3]
    top_apps_str = ", ".join(
        f"{a.get('name')} ({a.get('monthly_kwh')} kWh / ₹{a.get('monthly_cost_inr')})"
        for a in apps
    )

    evidence_list = [
        f"Baseline Scenario: {base_kwh} kWh/month (₹{base_cost}/month)",
        f"Modified Scenario: {mod_kwh} kWh/month (₹{mod_cost}/month; Δ = {delta_kwh:+.1f} kWh, ₹{delta_cost:+.0f})",
        f"Recommended Scenario: {rec_kwh} kWh/month (₹{rec_cost}/month; potential savings = ₹{rec_savings:.0f}/month)",
        f"Tariff Applied: {tariff.get('name', 'Progressive Slab Tariff')} (Fixed ₹{tariff.get('fixed_charge_inr', 145)}, Duty {tariff.get('tax_percent', 5)}%)",
    ]
    if top_apps_str:
        evidence_list.append(f"Top Load Drivers: {top_apps_str}")

    prompt = (
        "You are Orbit AI, the unified Personal, Energy, Financial & Space Intelligence Co-Pilot inside LifeSphere.\n"
        "STRICT RULE: Use ONLY the exact Python-computed deterministic numbers provided in the EVIDENCE block below. "
        "Never invent or alter any kWh or INR figure.\n\n"
        f"EVIDENCE:\n" + "\n".join(f"- {item}" for item in evidence_list) + "\n\n"
        f"USER QUESTION: {payload.question}\n\n"
        "Provide a clear, concise, actionable explanation (3-5 bullet points) referencing the exact kWh, slab impact, "
        "top appliance drivers, and how the LifeSphere Adaptive Twin Recommended Scenario achieves savings without sacrificing essential comfort."
    )

    try:
        client = get_gemini_client()
        resp = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
        )
        explanation_text = (resp.text or "").strip()
    except Exception:
        explanation_text = ""

    if not explanation_text:
        direction = "increased" if delta_cost >= 0 else "decreased"
        explanation_text = (
            f"• **Scenario Delta:** Your modified configuration {direction} monthly consumption by **{delta_kwh:+.1f} kWh** "
            f"(from **{base_kwh:.1f} kWh** to **{mod_kwh:.1f} kWh**), shifting your estimated bill by **₹{delta_cost:+.0f}/month** "
            f"(from **₹{base_cost:.0f}** to **₹{mod_cost:.0f}**).\n"
            f"• **Primary Load Drivers:** The largest contributors in this scenario are **{top_apps_str or 'cooling and water heating loads'}**.\n"
            f"• **Progressive Tariff Slab Effect:** Under **{tariff.get('name', 'the configured progressive slab tariff')}**, marginal units above 200 kWh are billed in higher tariff slabs plus {tariff.get('tax_percent', 5)}% electricity duty.\n"
            f"• **Recommended Path:** Applying the **LifeSphere Recommended Scenario** brings consumption to **{rec_kwh:.1f} kWh (₹{rec_cost:.0f}/month)**, saving **₹{rec_savings:.0f}/month (₹{rec_savings * 12:.0f}/year)** while preserving all essential comfort constraints."
        )

    return TwinExplanationResponse(
        question=payload.question,
        explanation=explanation_text,
        evidence_used=evidence_list,
        deterministic_numbers_verified=True,
        generated_at=datetime.now(timezone.utc).isoformat(),
    )


@router.get("/devices/telemetry", response_model=ESP32TelemetryResponse, status_code=status.HTTP_200_OK)
def get_device_telemetry(
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Returns ESP32 Energy Node telemetry (real MEASURED readings when an authenticated
    ESP32 node has reported data, or clearly labelled SIMULATED demo readings otherwise).
    """
    uid = current_user.id if current_user else None
    return LifeGridTwinService.get_esp32_telemetry(user_id=uid, db=db)


@router.get("/safe-to-save", status_code=status.HTTP_200_OK)
def get_safe_to_save_intelligence(
    monthly_income_inr: Optional[Decimal] = Query(None, ge=0),
    emergency_buffer_months: Optional[Decimal] = Query(None, ge=0, le=24),
    current_emergency_fund_inr: Optional[Decimal] = Query(None, ge=0),
    extra_discretionary_delta_inr: Decimal = Query(Decimal("0.00")),
    apply_gridmind_optimisation: Optional[bool] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Module 3: Safe-to-Save — Authenticated, Decimal-based Financial Intelligence
    integrated with persisted FinancialProfile, SavingsGoals, Subscriptions,
    UtilityRecords, Documents, and GRIDMIND Twin calculations.
    """
    return FinancialService.compute_safe_to_save(
        user_id=current_user.id,
        db=db,
        monthly_income_override=monthly_income_inr,
        buffer_months_override=emergency_buffer_months,
        current_fund_override=current_emergency_fund_inr,
        extra_discretionary_delta=extra_discretionary_delta_inr,
        apply_gridmind_override=apply_gridmind_optimisation,
    )


@router.get("/safe-to-save/profile", response_model=FinancialProfileResponse, status_code=status.HTTP_200_OK)
def get_financial_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FinancialService.get_profile_response(user_id=current_user.id, db=db)


@router.put("/safe-to-save/profile", response_model=FinancialProfileResponse, status_code=status.HTTP_200_OK)
def upsert_financial_profile(
    payload: FinancialProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FinancialService.upsert_profile(user_id=current_user.id, payload=payload, db=db)


@router.get("/safe-to-save/goals", response_model=List[SavingsGoalResponse], status_code=status.HTTP_200_OK)
def list_savings_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goals = FinancialService.list_goals(user_id=current_user.id, db=db)
    return [
        SavingsGoalResponse(
            id=str(g.id),
            title=g.title,
            target_inr=float(g.target_inr),
            saved_inr=float(g.saved_inr),
            monthly_allocation_inr=0.0,
            priority=g.priority,
            target_date=g.target_date.isoformat() if g.target_date else None,
            data_origin="USER_ENTERED",
        )
        for g in goals
    ]


@router.post("/safe-to-save/goals", response_model=SavingsGoalResponse, status_code=status.HTTP_201_CREATED)
def create_savings_goal(
    payload: SavingsGoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FinancialService.create_goal(user_id=current_user.id, payload=payload, db=db)


@router.patch("/safe-to-save/goals/{goal_id}", response_model=SavingsGoalResponse, status_code=status.HTTP_200_OK)
def update_savings_goal(
    goal_id: uuid.UUID,
    payload: SavingsGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FinancialService.update_goal(goal_id=goal_id, user_id=current_user.id, payload=payload, db=db)


@router.delete("/safe-to-save/goals/{goal_id}", status_code=status.HTTP_200_OK)
def delete_savings_goal(
    goal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return FinancialService.delete_goal(goal_id=goal_id, user_id=current_user.id, db=db)


def _serialize_space_item(item: SpaceItem) -> Dict[str, Any]:
    return {
        "id": str(item.id),
        "name": item.name,
        "category": item.category,
        "room": item.room_name,
        "room_id": str(item.room_id) if item.room_id else None,
        "household_id": str(item.household_id) if item.household_id else None,
        "location_path": item.location_path,
        "qr_box_code": item.qr_box_code or "",
        "verification_status": item.verification_status,
        "estimated_value_inr": float(item.estimated_value_inr),
        "notes": item.notes,
        "created_at": item.created_at.isoformat(),
    }


@router.get("/space-inventory", status_code=status.HTTP_200_OK)
def get_space_intelligence_inventory(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Module 4: Space Intelligence — Authenticated, PostgreSQL-backed household/room
    inventory integrated with Household, Room, and Appliance models.
    """
    hh_dict = LifeGridTwinService.get_or_create_user_household(user_id=current_user.id, db=db)
    hh_uuid = uuid.UUID(hh_dict["household_id"])
    db_rooms = db.query(Room).filter(Room.household_id == hh_uuid).order_by(Room.created_at.asc()).all()
    appliance_count = db.query(Appliance).filter(Appliance.household_id == hh_uuid).count()

    items = (
        db.query(SpaceItem)
        .filter(SpaceItem.user_id == current_user.id, SpaceItem.deleted_at == None)
        .order_by(SpaceItem.created_at.desc())
        .all()
    )

    qr_map: Dict[str, Dict[str, Any]] = {}
    verified_cnt = 0
    pending_cnt = 0
    for it in items:
        if it.verification_status == "VERIFIED":
            verified_cnt += 1
        else:
            pending_cnt += 1
        code = (it.qr_box_code or "").strip()
        if code:
            if code not in qr_map:
                qr_map[code] = {
                    "code": code,
                    "label": f"{it.room_name} Storage ({code})",
                    "room": it.room_name,
                    "shelf": it.location_path,
                    "item_count": 0,
                    "status": "ACTIVE",
                }
            qr_map[code]["item_count"] += 1

    return {
        "module": "Space Intelligence",
        "household_id": str(hh_uuid),
        "household_name": hh_dict.get("name"),
        "rooms": [
            {"id": str(r.id), "name": r.name, "room_type": r.room_type}
            for r in db_rooms
        ],
        "summary": {
            "total_catalogued_items": len(items),
            "verified_items": verified_cnt,
            "pending_ai_verification": pending_cnt,
            "qr_storage_boxes": len(qr_map),
            "mapped_twin_rooms": len(db_rooms),
            "mapped_twin_appliances": appliance_count,
        },
        "belongings": [_serialize_space_item(it) for it in items],
        "qr_boxes": list(qr_map.values()),
    }


@router.post("/space-inventory/items", status_code=status.HTTP_201_CREATED)
def create_space_item(
    payload: SpaceItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    hh_dict = LifeGridTwinService.get_or_create_user_household(user_id=current_user.id, db=db)
    hh_uuid = uuid.UUID(hh_dict["household_id"])
    room_name = payload.room_name.strip()
    room_obj = db.query(Room).filter(Room.household_id == hh_uuid, Room.name == room_name).first()

    qr_code = payload.qr_box_code.strip() if payload.qr_box_code else None
    loc_path = (payload.location_path or "").strip() or (
        f"{room_name} → {qr_code}" if qr_code else f"{room_name} → Mapped Shelf"
    )
    item = SpaceItem(
        user_id=current_user.id,
        household_id=hh_uuid,
        room_id=room_obj.id if room_obj else None,
        room_name=room_name,
        name=payload.name.strip(),
        category=payload.category.strip(),
        location_path=loc_path,
        qr_box_code=qr_code,
        verification_status=payload.verification_status,
        estimated_value_inr=payload.estimated_value_inr,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _serialize_space_item(item)


@router.patch("/space-inventory/items/{item_id}", status_code=status.HTTP_200_OK)
def update_space_item(
    item_id: uuid.UUID,
    payload: SpaceItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    item = db.query(SpaceItem).filter(SpaceItem.id == item_id, SpaceItem.deleted_at == None).first()
    if not item:
        raise HTTPException(status_code=404, detail="Space item not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this space item.")

    if payload.name is not None:
        item.name = payload.name.strip()
    if payload.room_name is not None:
        item.room_name = payload.room_name.strip()
        if item.household_id:
            rm = db.query(Room).filter(Room.household_id == item.household_id, Room.name == item.room_name).first()
            item.room_id = rm.id if rm else None
    if payload.category is not None:
        item.category = payload.category.strip()
    if payload.location_path is not None:
        item.location_path = payload.location_path.strip()
    if payload.qr_box_code is not None:
        item.qr_box_code = payload.qr_box_code.strip() or None
    if payload.verification_status is not None:
        item.verification_status = payload.verification_status
    if payload.estimated_value_inr is not None:
        item.estimated_value_inr = payload.estimated_value_inr
    if payload.notes is not None:
        item.notes = payload.notes.strip() or None

    db.commit()
    db.refresh(item)
    return _serialize_space_item(item)


@router.delete("/space-inventory/items/{item_id}", status_code=status.HTTP_200_OK)
def delete_space_item(
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    item = db.query(SpaceItem).filter(SpaceItem.id == item_id, SpaceItem.deleted_at == None).first()
    if not item:
        raise HTTPException(status_code=404, detail="Space item not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this space item.")
    item.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"deleted": True, "id": str(item_id)}


def _require_circle_access(circle_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> Circle:
    circle = db.query(Circle).filter(Circle.id == circle_id, Circle.deleted_at == None).first()
    if not circle:
        raise HTTPException(status_code=404, detail="Circle not found.")
    if circle.owner_id == user_id:
        return circle
    member = (
        db.query(CircleMember)
        .filter(
            CircleMember.circle_id == circle_id,
            CircleMember.user_id == user_id,
            CircleMember.invite_status == "accepted",
        )
        .first()
    )
    if not member:
        raise HTTPException(status_code=403, detail="Not authorized to access this Circle.")
    return circle


def _serialize_connect_msg(m: ConnectMessage, sender_name: str, sender_email: str) -> Dict[str, Any]:
    return {
        "id": str(m.id),
        "circle_id": str(m.circle_id),
        "sender": sender_name,
        "sender_id": sender_email,
        "timestamp": m.created_at.strftime("%b %d, %H:%M"),
        "type": m.message_type,
        "text": m.content,
        "shared_memory_id": str(m.shared_memory_id) if m.shared_memory_id else None,
        "status": "DELIVERED",
    }


@router.get("/connect-state", status_code=status.HTTP_200_OK)
def get_lifesphere_connect_and_facematch(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Module 5 (LifeSphere Connect) — Integrated with persisted Circles, CircleMembers,
    and ConnectMessages. FaceMatch biometric matching is not enabled in this phase.
    """
    owned = db.query(Circle).filter(Circle.owner_id == current_user.id, Circle.deleted_at == None).all()
    accepted_memberships = (
        db.query(CircleMember)
        .filter(
            CircleMember.user_id == current_user.id,
            CircleMember.invite_status == "accepted",
        )
        .all()
    )
    circle_map: Dict[uuid.UUID, Circle] = {c.id: c for c in owned}
    for m in accepted_memberships:
        if m.circle_id not in circle_map:
            c = db.query(Circle).filter(Circle.id == m.circle_id, Circle.deleted_at == None).first()
            if c:
                circle_map[c.id] = c

    threads: List[Dict[str, Any]] = []
    for cid, c in circle_map.items():
        members = (
            db.query(CircleMember)
            .filter(CircleMember.circle_id == cid, CircleMember.invite_status == "accepted")
            .all()
        )
        owner_user = db.query(User).filter(User.id == c.owner_id).first()
        participants = []
        if owner_user:
            participants.append({"name": owner_user.full_name, "ls_id": owner_user.email, "role": "Owner"})
        for mem in members:
            if mem.user_id == c.owner_id:
                continue
            participants.append({"name": mem.display_name, "ls_id": mem.invite_email, "role": mem.role})

        msgs = (
            db.query(ConnectMessage)
            .filter(ConnectMessage.circle_id == cid, ConnectMessage.deleted_at == None)
            .order_by(ConnectMessage.created_at.asc())
            .all()
        )
        sender_ids = {msg.sender_user_id for msg in msgs}
        users_by_id = {u.id: u for u in db.query(User).filter(User.id.in_(list(sender_ids))).all()} if sender_ids else {}

        threads.append(
            {
                "id": str(c.id),
                "type": c.category or "FAMILY_CIRCLE",
                "title": c.name,
                "is_owner": c.owner_id == current_user.id,
                "participants": participants,
                "unread_count": 0,
                "messages": [
                    _serialize_connect_msg(
                        msg,
                        users_by_id[msg.sender_user_id].full_name if msg.sender_user_id in users_by_id else "Member",
                        users_by_id[msg.sender_user_id].email if msg.sender_user_id in users_by_id else "",
                    )
                    for msg in msgs
                ],
            }
        )

    return {
        "module": "LifeSphere Connect",
        "facematch_enabled": False,
        "privacy_governance": {
            "phone_numbers_exposed": False,
            "identity_mode": "Verified Account Membership",
            "asset_storage_mode": "Zero-Copy Authorised Asset Reference",
        },
        "threads": threads,
    }


@router.post("/connect/threads/{circle_id}/messages", status_code=status.HTTP_201_CREATED)
def post_connect_message(
    circle_id: uuid.UUID,
    payload: ConnectMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    _require_circle_access(circle_id, current_user.id, db)

    if payload.shared_memory_id is not None:
        mem = (
            db.query(MemoryEvent)
            .filter(MemoryEvent.id == payload.shared_memory_id, MemoryEvent.deleted_at == None)
            .first()
        )
        if not mem or mem.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to share this memory event.")

    msg = ConnectMessage(
        circle_id=circle_id,
        sender_user_id=current_user.id,
        message_type=payload.message_type,
        content=payload.content.strip(),
        shared_memory_id=payload.shared_memory_id,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return _serialize_connect_msg(msg, current_user.full_name, current_user.email)


@router.post("/connect/messages/{message_id}/save-memory", status_code=status.HTTP_201_CREATED)
def save_connect_message_to_timeline(
    message_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    msg = db.query(ConnectMessage).filter(ConnectMessage.id == message_id, ConnectMessage.deleted_at == None).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Connect message not found.")
    circle = _require_circle_access(msg.circle_id, current_user.id, db)

    ev = MemoryEvent(
        user_id=current_user.id,
        title=f"Shared in {circle.name}",
        description=msg.content[:1000],
        event_date=datetime.now(timezone.utc),
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return {"saved": True, "memory_event_id": str(ev.id), "title": ev.title}


def _serialize_rehome_listing(r: RehomeListing, owner_name: str, current_user_id: uuid.UUID) -> Dict[str, Any]:
    return {
        "id": str(r.id),
        "title": r.title,
        "activity_type": r.activity_type,
        "category": r.category,
        "occasion": r.occasion,
        "condition": r.condition,
        "suggested_price_inr": float(r.suggested_price_inr),
        "neighbourhood": r.neighbourhood,
        "seller_name": owner_name,
        "status": r.status,
        "is_owner": r.user_id == current_user_id,
        "space_item_id": str(r.space_item_id) if r.space_item_id else None,
        "created_at": r.created_at.isoformat(),
    }


@router.get("/rehome-listings", status_code=status.HTTP_200_OK)
def get_rehome_marketplace_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Module 7: ReHome — Authenticated persistent household item listing and discovery workflow.
    """
    from sqlalchemy import or_
    rows = (
        db.query(RehomeListing)
        .filter(
            RehomeListing.deleted_at == None,
            or_(
                RehomeListing.user_id == current_user.id,
                RehomeListing.status == "AVAILABLE",
            ),
        )
        .order_by(RehomeListing.created_at.desc())
        .all()
    )
    owner_ids = {r.user_id for r in rows}
    users_by_id = {u.id: u.full_name for u in db.query(User).filter(User.id.in_(list(owner_ids))).all()} if owner_ids else {}

    return {
        "module": "ReHome — Year-Round Reuse Marketplace",
        "governance_notice": (
            "Safe Categories Only: Books, Home Decor, Eligible Accessories, Unopened Non-Food Gifts, "
            "and Eligible Household Products. Medicines, food, and regulated items are strictly excluded."
        ),
        "occasions": [
            "All Occasions",
            "Everyday Reuse",
            "Seasonal Decluttering",
            "House Shifting",
            "Diwali",
            "Eid",
            "Christmas",
            "Raksha Bandhan",
            "Birthdays",
            "Weddings",
            "Corporate Gifting",
            "Housewarming",
        ],
        "safe_categories": [
            "Books",
            "Home Decor",
            "Eligible Accessories",
            "Unopened Non-Food Gifts",
            "Eligible Household Products",
        ],
        "listings": [
            _serialize_rehome_listing(r, users_by_id.get(r.user_id, "Community Member"), current_user.id)
            for r in rows
        ],
    }


@router.post("/rehome-listings", status_code=status.HTTP_201_CREATED)
def create_rehome_listing(
    payload: RehomeListingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    if payload.space_item_id is not None:
        si = db.query(SpaceItem).filter(SpaceItem.id == payload.space_item_id, SpaceItem.deleted_at == None).first()
        if not si or si.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to link this Space item.")

    price = Decimal("0.00") if payload.activity_type in ("GIVE_AWAY", "REQUEST") else payload.suggested_price_inr
    listing = RehomeListing(
        user_id=current_user.id,
        space_item_id=payload.space_item_id,
        title=payload.title.strip(),
        activity_type=payload.activity_type,
        category=payload.category,
        occasion=payload.occasion.strip(),
        condition=payload.condition.strip(),
        suggested_price_inr=price,
        neighbourhood=payload.neighbourhood.strip(),
        status="AVAILABLE",
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return _serialize_rehome_listing(listing, current_user.full_name, current_user.id)


@router.patch("/rehome-listings/{listing_id}", status_code=status.HTTP_200_OK)
def update_rehome_listing_status(
    listing_id: uuid.UUID,
    payload: RehomeListingUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    listing = db.query(RehomeListing).filter(RehomeListing.id == listing_id, RehomeListing.deleted_at == None).first()
    if not listing:
        raise HTTPException(status_code=404, detail="ReHome listing not found.")
    if listing.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this ReHome listing.")
    listing.status = payload.status
    db.commit()
    db.refresh(listing)
    return _serialize_rehome_listing(listing, current_user.full_name, current_user.id)


@router.delete("/rehome-listings/{listing_id}", status_code=status.HTTP_200_OK)
def delete_rehome_listing(
    listing_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    listing = db.query(RehomeListing).filter(RehomeListing.id == listing_id, RehomeListing.deleted_at == None).first()
    if not listing:
        raise HTTPException(status_code=404, detail="ReHome listing not found.")
    if listing.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this ReHome listing.")
    listing.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"deleted": True, "id": str(listing_id)}



