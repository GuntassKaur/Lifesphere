import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.document import Document
from models.financial import FinancialProfile, SavingsGoal
from models.subscription import Subscription
from models.utility_record import UtilityRecord
from schemas.financial import (
    FinancialProfileResponse,
    FinancialProfileUpdate,
    SavingsGoalCreate,
    SavingsGoalResponse,
    SavingsGoalUpdate,
)
from schemas.lifegrid import WhatIfSimulationRequest
from services.lifegrid_twin_service import LifeGridTwinService

CENT = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return val.quantize(CENT, rounding=ROUND_HALF_UP)


class FinancialService:
    @staticmethod
    def get_profile(user_id: uuid.UUID, db: Session) -> Optional[FinancialProfile]:
        return db.query(FinancialProfile).filter(FinancialProfile.user_id == user_id).first()

    @classmethod
    def get_profile_response(cls, user_id: uuid.UUID, db: Session) -> FinancialProfileResponse:
        p = cls.get_profile(user_id, db)
        if not p:
            return FinancialProfileResponse(
                has_profile=False,
                monthly_income_inr=0.0,
                housing_rent_inr=0.0,
                groceries_estimate_inr=0.0,
                variable_living_inr=0.0,
                emergency_buffer_months=3.0,
                current_emergency_fund_inr=0.0,
                apply_gridmind_optimisation=True,
                data_origin="USER_ENTERED",
            )
        return FinancialProfileResponse(
            has_profile=True,
            monthly_income_inr=float(p.monthly_income_inr),
            housing_rent_inr=float(p.housing_rent_inr),
            groceries_estimate_inr=float(p.groceries_estimate_inr),
            variable_living_inr=float(p.variable_living_inr),
            emergency_buffer_months=float(p.emergency_buffer_months),
            current_emergency_fund_inr=float(p.current_emergency_fund_inr),
            apply_gridmind_optimisation=bool(p.apply_gridmind_optimisation),
            data_origin="USER_ENTERED",
        )

    @classmethod
    def upsert_profile(
        cls, user_id: uuid.UUID, payload: FinancialProfileUpdate, db: Session
    ) -> FinancialProfileResponse:
        p = cls.get_profile(user_id, db)
        if not p:
            p = FinancialProfile(user_id=user_id)
            db.add(p)

        if payload.monthly_income_inr is not None:
            p.monthly_income_inr = _q2(payload.monthly_income_inr)
        if payload.housing_rent_inr is not None:
            p.housing_rent_inr = _q2(payload.housing_rent_inr)
        if payload.groceries_estimate_inr is not None:
            p.groceries_estimate_inr = _q2(payload.groceries_estimate_inr)
        if payload.variable_living_inr is not None:
            p.variable_living_inr = _q2(payload.variable_living_inr)
        if payload.emergency_buffer_months is not None:
            p.emergency_buffer_months = payload.emergency_buffer_months.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
        if payload.current_emergency_fund_inr is not None:
            p.current_emergency_fund_inr = _q2(payload.current_emergency_fund_inr)
        if payload.apply_gridmind_optimisation is not None:
            p.apply_gridmind_optimisation = payload.apply_gridmind_optimisation

        db.commit()
        db.refresh(p)
        return cls.get_profile_response(user_id, db)

    @staticmethod
    def list_goals(user_id: uuid.UUID, db: Session) -> List[SavingsGoal]:
        return (
            db.query(SavingsGoal)
            .filter(SavingsGoal.user_id == user_id, SavingsGoal.deleted_at == None)
            .order_by(SavingsGoal.created_at.asc())
            .all()
        )

    @staticmethod
    def create_goal(user_id: uuid.UUID, payload: SavingsGoalCreate, db: Session) -> SavingsGoalResponse:
        goal = SavingsGoal(
            user_id=user_id,
            title=payload.title.strip(),
            target_inr=_q2(payload.target_inr),
            saved_inr=_q2(payload.saved_inr),
            priority=payload.priority,
            target_date=payload.target_date,
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)
        return SavingsGoalResponse(
            id=str(goal.id),
            title=goal.title,
            target_inr=float(goal.target_inr),
            saved_inr=float(goal.saved_inr),
            monthly_allocation_inr=0.0,
            priority=goal.priority,
            target_date=goal.target_date.isoformat() if goal.target_date else None,
            data_origin="USER_ENTERED",
        )

    @staticmethod
    def update_goal(
        goal_id: uuid.UUID, user_id: uuid.UUID, payload: SavingsGoalUpdate, db: Session
    ) -> SavingsGoalResponse:
        goal = db.query(SavingsGoal).filter(SavingsGoal.id == goal_id, SavingsGoal.deleted_at == None).first()
        if not goal:
            raise HTTPException(status_code=404, detail="Savings goal not found.")
        if goal.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to modify this savings goal.")

        if payload.title is not None:
            goal.title = payload.title.strip()
        if payload.target_inr is not None:
            goal.target_inr = _q2(payload.target_inr)
        if payload.saved_inr is not None:
            goal.saved_inr = _q2(payload.saved_inr)
        if payload.priority is not None:
            goal.priority = payload.priority
        if payload.target_date is not None:
            goal.target_date = payload.target_date

        db.commit()
        db.refresh(goal)
        return SavingsGoalResponse(
            id=str(goal.id),
            title=goal.title,
            target_inr=float(goal.target_inr),
            saved_inr=float(goal.saved_inr),
            monthly_allocation_inr=0.0,
            priority=goal.priority,
            target_date=goal.target_date.isoformat() if goal.target_date else None,
            data_origin="USER_ENTERED",
        )

    @staticmethod
    def delete_goal(goal_id: uuid.UUID, user_id: uuid.UUID, db: Session) -> Dict[str, Any]:
        goal = db.query(SavingsGoal).filter(SavingsGoal.id == goal_id, SavingsGoal.deleted_at == None).first()
        if not goal:
            raise HTTPException(status_code=404, detail="Savings goal not found.")
        if goal.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this savings goal.")
        goal.deleted_at = datetime.now(timezone.utc)
        db.commit()
        return {"deleted": True, "id": str(goal_id)}

    @classmethod
    def compute_safe_to_save(
        cls,
        user_id: uuid.UUID,
        db: Session,
        monthly_income_override: Optional[Decimal] = None,
        buffer_months_override: Optional[Decimal] = None,
        current_fund_override: Optional[Decimal] = None,
        extra_discretionary_delta: Decimal = Decimal("0.00"),
        apply_gridmind_override: Optional[bool] = None,
    ) -> Dict[str, Any]:
        profile = cls.get_profile(user_id, db)

        base_income = Decimal(str(profile.monthly_income_inr)) if profile else Decimal("0.00")
        base_rent = Decimal(str(profile.housing_rent_inr)) if profile else Decimal("0.00")
        base_groceries = Decimal(str(profile.groceries_estimate_inr)) if profile else Decimal("0.00")
        base_variable = Decimal(str(profile.variable_living_inr)) if profile else Decimal("0.00")
        base_buffer_months = Decimal(str(profile.emergency_buffer_months)) if profile else Decimal("3.0")
        base_emergency_fund = Decimal(str(profile.current_emergency_fund_inr)) if profile else Decimal("0.00")
        base_apply_opt = bool(profile.apply_gridmind_optimisation) if profile else True

        is_simulated_override = (
            monthly_income_override is not None
            or buffer_months_override is not None
            or current_fund_override is not None
            or extra_discretionary_delta != Decimal("0.00")
            or apply_gridmind_override is not None
        )

        income = _q2(monthly_income_override if monthly_income_override is not None else base_income)
        buffer_months = buffer_months_override if buffer_months_override is not None else base_buffer_months
        current_fund = _q2(current_fund_override if current_fund_override is not None else base_emergency_fund)
        apply_opt = apply_gridmind_override if apply_gridmind_override is not None else base_apply_opt

        # 1. Twin electricity forecast (CALCULATED)
        sim = LifeGridTwinService.run_what_if_simulation(
            WhatIfSimulationRequest(preset_key="user_household"),
            user_id=user_id,
            db=db,
        )
        baseline_elec = _q2(Decimal(str(sim.baseline.total_monthly_cost_inr)))
        optimised_elec = _q2(Decimal(str(sim.recommended.total_monthly_cost_inr)))
        active_elec = optimised_elec if apply_opt else baseline_elec
        elec_savings = _q2(max(Decimal("0.00"), baseline_elec - optimised_elec))

        # 2. Active Subscriptions (normalized monthly)
        active_subs = (
            db.query(Subscription)
            .filter(
                Subscription.user_id == user_id,
                Subscription.deleted_at == None,
                Subscription.status == "active",
            )
            .all()
        )
        subs_monthly = Decimal("0.00")
        for s in active_subs:
            amt = Decimal(str(s.monthly_amount or 0))
            if (s.billing_cycle or "monthly").lower() == "yearly":
                subs_monthly += amt / Decimal("12")
            else:
                subs_monthly += amt
        subs_monthly = _q2(subs_monthly)

        # 3. Persisted UtilityRecords (non-electricity latest monthly or all utility bills without double counting)
        utility_rows = (
            db.query(UtilityRecord)
            .filter(UtilityRecord.user_id == user_id, UtilityRecord.deleted_at == None)
            .order_by(UtilityRecord.bill_date.desc())
            .all()
        )
        linked_doc_ids = {ur.source_document_id for ur in utility_rows if getattr(ur, "source_document_id", None)}

        # Latest bill per non-electricity utility type (water, gas, internet, other)
        latest_other_utilities: Dict[str, UtilityRecord] = {}
        for ur in utility_rows:
            ut = (ur.utility_type or "other").lower()
            if ut != "electricity" and ut not in latest_other_utilities:
                latest_other_utilities[ut] = ur
        other_utilities_total = _q2(
            sum((Decimal(str(ur.amount or 0)) for ur in latest_other_utilities.values()), Decimal("0.00"))
        )
        other_utilities_origin = (
            "DOCUMENT_EXTRACTED"
            if any(getattr(ur, "source_document_id", None) for ur in latest_other_utilities.values())
            else "USER_ENTERED"
        )

        # 4. Document-extracted non-utility bills/invoices/receipts (excluding UtilityRecord-linked docs)
        docs = (
            db.query(Document)
            .filter(Document.user_id == user_id, Document.deleted_at == None)
            .all()
        )
        doc_extracted_total = Decimal("0.00")
        doc_count = 0
        for d in docs:
            if d.id in linked_doc_ids:
                continue
            dt = str(d.document_type.value if hasattr(d.document_type, "value") else d.document_type).lower()
            if dt not in ("invoice", "receipt", "utility_bill"):
                continue
            meta = d.metadata_json or {}
            raw_amt = meta.get("total_amount")
            if raw_amt is not None:
                try:
                    val = Decimal(str(raw_amt))
                    if val > Decimal("0.00"):
                        doc_extracted_total += val
                        doc_count += 1
                except Exception:
                    pass
        doc_extracted_total = _q2(doc_extracted_total)

        fixed_essentials: List[Dict[str, Any]] = [
            {
                "id": "exp-rent",
                "title": "Housing & Maintenance",
                "category": "Housing",
                "amount_inr": float(base_rent),
                "origin": "USER_ENTERED",
            },
            {
                "id": "exp-elec",
                "title": "GRIDMIND Electricity Estimate",
                "category": "Utilities",
                "amount_inr": float(active_elec),
                "origin": "CALCULATED",
            },
            {
                "id": "exp-water-gas",
                "title": f"Water, Gas & Other Utilities ({len(latest_other_utilities)} tracked)",
                "category": "Utilities",
                "amount_inr": float(other_utilities_total),
                "origin": other_utilities_origin if latest_other_utilities else "USER_ENTERED",
            },
            {
                "id": "exp-subs",
                "title": f"Active Subscriptions ({len(active_subs)} active)",
                "category": "Subscriptions",
                "amount_inr": float(subs_monthly),
                "origin": "DOCUMENT_EXTRACTED" if active_subs else "USER_ENTERED",
            },
            {
                "id": "exp-groceries",
                "title": "Groceries & Provisions",
                "category": "Living",
                "amount_inr": float(base_groceries),
                "origin": "USER_ENTERED",
            },
        ]
        if doc_extracted_total > Decimal("0.00"):
            fixed_essentials.append(
                {
                    "id": "exp-docs",
                    "title": f"Extracted Invoices & Receipts ({doc_count} doc(s))",
                    "category": "Documents",
                    "amount_inr": float(doc_extracted_total),
                    "origin": "DOCUMENT_EXTRACTED",
                }
            )

        total_fixed = _q2(sum((Decimal(str(i["amount_inr"])) for i in fixed_essentials), Decimal("0.00")))
        variable_living = _q2(max(Decimal("0.00"), base_variable + extra_discretionary_delta))
        total_outflow = _q2(total_fixed + variable_living)

        target_buffer = _q2(total_outflow * buffer_months)
        buffer_gap = _q2(max(Decimal("0.00"), target_buffer - current_fund))
        raw_surplus = _q2(income - total_outflow)
        monthly_buffer_topup = _q2(
            min(buffer_gap / Decimal("6"), max(Decimal("0.00"), raw_surplus * Decimal("0.30")))
        )
        volatility_guard = _q2(total_outflow * Decimal("0.06"))
        safe_monthly = _q2(max(Decimal("0.00"), raw_surplus - monthly_buffer_topup - volatility_guard))
        annual_safe = _q2(safe_monthly * Decimal("12"))

        # 5. Consistent 6-month forecast (Month 1 matches safe_to_save_monthly_inr exactly)
        forecast_6m: List[Dict[str, Any]] = []
        running_reserve = current_fund
        now_dt = datetime.now(timezone.utc)
        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        for idx in range(6):
            m_idx = (now_dt.month - 1 + idx) % 12
            m_label = month_names[m_idx]
            # Month 1 uses exact current outflow (no fabricated offset); subsequent months remain consistent
            m_outflow = total_outflow
            m_raw_surplus = _q2(income - m_outflow)
            m_gap = _q2(max(Decimal("0.00"), target_buffer - running_reserve))
            m_topup = _q2(min(m_gap / Decimal("6"), max(Decimal("0.00"), m_raw_surplus * Decimal("0.30"))))
            m_safe = _q2(max(Decimal("0.00"), m_raw_surplus - m_topup - volatility_guard))
            running_reserve = _q2(running_reserve + m_safe + m_topup)
            forecast_6m.append(
                {
                    "month": m_label,
                    "income_inr": float(income),
                    "outflow_inr": float(m_outflow),
                    "electricity_inr": float(active_elec),
                    "safe_to_save_inr": float(m_safe),
                    "projected_reserve_inr": float(running_reserve),
                    "origin": "SIMULATED",
                }
            )

        # 6. Persisted Savings Goals with proportional allocation from safe_monthly
        db_goals = cls.list_goals(user_id, db)
        priority_weights = {"HIGH": Decimal("3"), "MEDIUM": Decimal("2"), "STANDARD": Decimal("1")}
        total_weight = sum((priority_weights.get(g.priority.upper(), Decimal("1")) for g in db_goals), Decimal("0"))
        savings_goals_out: List[Dict[str, Any]] = []
        for g in db_goals:
            w = priority_weights.get(g.priority.upper(), Decimal("1"))
            alloc = _q2((safe_monthly * w / total_weight)) if (total_weight > 0 and safe_monthly > 0) else Decimal("0.00")
            savings_goals_out.append(
                {
                    "id": str(g.id),
                    "title": g.title,
                    "target_inr": float(g.target_inr),
                    "saved_inr": float(g.saved_inr),
                    "monthly_allocation_inr": float(alloc),
                    "priority": g.priority,
                    "target_date": g.target_date.isoformat() if g.target_date else None,
                    "origin": "USER_ENTERED",
                }
            )

        return {
            "module": "Safe-to-Save — Financial Intelligence",
            "has_profile": profile is not None,
            "data_origin": "SIMULATED" if is_simulated_override else "CALCULATED",
            "regulatory_notice": (
                "Advisory calculation only. LifeSphere does not initiate automatic bank transfers "
                "without an authorised regulated banking integration."
            ),
            "monthly_income_inr": float(income),
            "housing_rent_inr": float(base_rent),
            "groceries_estimate_inr": float(base_groceries),
            "base_variable_living_inr": float(base_variable),
            "total_fixed_expenses_inr": float(total_fixed),
            "variable_living_expenses_inr": float(variable_living),
            "total_monthly_outflow_inr": float(total_outflow),
            "gridmind_baseline_electricity_inr": float(baseline_elec),
            "gridmind_optimised_electricity_inr": float(optimised_elec),
            "gridmind_monthly_savings_inr": float(elec_savings),
            "emergency_buffer_months": float(buffer_months),
            "target_emergency_buffer_inr": float(target_buffer),
            "current_emergency_fund_inr": float(current_fund),
            "monthly_buffer_topup_inr": float(monthly_buffer_topup),
            "volatility_guard_inr": float(volatility_guard),
            "safe_to_save_monthly_inr": float(safe_monthly),
            "annual_projected_safe_savings_inr": float(annual_safe),
            "fixed_essentials": fixed_essentials,
            "savings_goals": savings_goals_out,
            "cash_flow_forecast_6m": forecast_6m,
        }
