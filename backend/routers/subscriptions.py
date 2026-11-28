import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from models.subscription import Subscription
from schemas.subscription import SubscriptionCreate, SubscriptionUpdate, SubscriptionResponse

router = APIRouter(
    prefix="/subscriptions",
    tags=["Subscriptions"],
)


def _get_owned_subscription(
    sub_id: uuid.UUID, current_user: User, db: Session
) -> Subscription:
    sub = (
        db.query(Subscription)
        .filter(Subscription.id == sub_id, Subscription.deleted_at == None)
        .first()
    )
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found.")
    if sub.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this subscription.",
        )
    return sub


@router.get("", response_model=List[SubscriptionResponse], status_code=200)
def list_subscriptions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists non-deleted subscriptions owned by the authenticated user.
    `monthly_amount` stores the billed amount per `billing_cycle` (`monthly` or `yearly`).
    """
    return (
        db.query(Subscription)
        .filter(Subscription.user_id == current_user.id, Subscription.deleted_at == None)
        .order_by(Subscription.created_at.desc())
        .all()
    )


@router.post("", response_model=SubscriptionResponse, status_code=201)
def create_subscription(
    payload: SubscriptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = Subscription(
        user_id=current_user.id,
        name=payload.name.strip(),
        category=payload.category.strip() or "General",
        monthly_amount=Decimal(payload.monthly_amount),
        billing_cycle=payload.billing_cycle,
        renewal_date=payload.renewal_date,
        last_used_days_ago=payload.last_used_days_ago,
        status="active",
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub


@router.patch("/{sub_id}", response_model=SubscriptionResponse, status_code=200)
def update_subscription(
    sub_id: uuid.UUID,
    payload: SubscriptionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = _get_owned_subscription(sub_id, current_user, db)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(sub, k, v)
    db.commit()
    db.refresh(sub)
    return sub


@router.delete("/{sub_id}", status_code=200)
def delete_subscription(
    sub_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = _get_owned_subscription(sub_id, current_user, db)
    sub.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "deleted", "subscription_id": str(sub_id)}
