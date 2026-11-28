import uuid
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, Field


class SpaceItemCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=180)
    room_name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(default="Household Inventory", min_length=1, max_length=80)
    location_path: Optional[str] = Field(None, max_length=300)
    qr_box_code: Optional[str] = Field(None, max_length=60)
    verification_status: Literal["VERIFIED", "NEEDS_VERIFICATION"] = "NEEDS_VERIFICATION"
    estimated_value_inr: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = Field(None, max_length=1000)


class SpaceItemUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=180)
    room_name: Optional[str] = Field(None, min_length=1, max_length=120)
    category: Optional[str] = Field(None, min_length=1, max_length=80)
    location_path: Optional[str] = Field(None, max_length=300)
    qr_box_code: Optional[str] = Field(None, max_length=60)
    verification_status: Optional[Literal["VERIFIED", "NEEDS_VERIFICATION"]] = None
    estimated_value_inr: Optional[Decimal] = Field(None, ge=0)
    notes: Optional[str] = Field(None, max_length=1000)


class ConnectMessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    message_type: Literal["TEXT", "SHARED_MEMORY_REF", "REMINDER_REF"] = "TEXT"
    shared_memory_id: Optional[uuid.UUID] = None


class RehomeListingCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=180)
    activity_type: Literal["SWAP", "SELL", "GIVE_AWAY", "REQUEST"] = "SWAP"
    category: Literal[
        "Books",
        "Home Decor",
        "Eligible Accessories",
        "Unopened Non-Food Gifts",
        "Eligible Household Products",
    ]
    occasion: str = Field(default="Everyday Reuse", min_length=1, max_length=80)
    condition: str = Field(default="Verified Eligible Condition", min_length=1, max_length=80)
    suggested_price_inr: Decimal = Field(default=Decimal("0.00"), ge=0)
    neighbourhood: str = Field(default="Local Community", min_length=1, max_length=120)
    space_item_id: Optional[uuid.UUID] = None


class RehomeListingUpdate(BaseModel):
    status: Literal["AVAILABLE", "RESERVED", "COMPLETED", "CANCELLED"]
