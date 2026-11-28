import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, Field


class SubscriptionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    category: str = Field("General", max_length=80)
    monthly_amount: Decimal = Field(..., ge=0)
    billing_cycle: str = Field("monthly", pattern="^(monthly|yearly)$")
    renewal_date: Optional[date] = None
    last_used_days_ago: int = Field(0, ge=0)


class SubscriptionUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    category: Optional[str] = Field(None, max_length=80)
    monthly_amount: Optional[Decimal] = Field(None, ge=0)
    billing_cycle: Optional[str] = Field(None, pattern="^(monthly|yearly)$")
    renewal_date: Optional[date] = None
    last_used_days_ago: Optional[int] = Field(None, ge=0)
    status: Optional[str] = Field(None, pattern="^(active|cancelled|paused)$")


class SubscriptionResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    category: str
    monthly_amount: Decimal
    billing_cycle: str
    renewal_date: Optional[date] = None
    last_used_days_ago: int
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
