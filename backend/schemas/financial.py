from datetime import date
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, Field


class FinancialProfileUpdate(BaseModel):
    monthly_income_inr: Optional[Decimal] = Field(None, ge=0)
    housing_rent_inr: Optional[Decimal] = Field(None, ge=0)
    groceries_estimate_inr: Optional[Decimal] = Field(None, ge=0)
    variable_living_inr: Optional[Decimal] = Field(None, ge=0)
    emergency_buffer_months: Optional[Decimal] = Field(None, ge=0, le=24)
    current_emergency_fund_inr: Optional[Decimal] = Field(None, ge=0)
    apply_gridmind_optimisation: Optional[bool] = None


class FinancialProfileResponse(BaseModel):
    has_profile: bool
    monthly_income_inr: float
    housing_rent_inr: float
    groceries_estimate_inr: float
    variable_living_inr: float
    emergency_buffer_months: float
    current_emergency_fund_inr: float
    apply_gridmind_optimisation: bool
    data_origin: str = "USER_ENTERED"


class SavingsGoalCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=180)
    target_inr: Decimal = Field(..., gt=0)
    saved_inr: Decimal = Field(default=Decimal("0.00"), ge=0)
    priority: Literal["HIGH", "MEDIUM", "STANDARD"] = "STANDARD"
    target_date: Optional[date] = None


class SavingsGoalUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=180)
    target_inr: Optional[Decimal] = Field(None, gt=0)
    saved_inr: Optional[Decimal] = Field(None, ge=0)
    priority: Optional[Literal["HIGH", "MEDIUM", "STANDARD"]] = None
    target_date: Optional[date] = None


class SavingsGoalResponse(BaseModel):
    id: str
    title: str
    target_inr: float
    saved_inr: float
    monthly_allocation_inr: float
    priority: str
    target_date: Optional[str] = None
    data_origin: str = "USER_ENTERED"
