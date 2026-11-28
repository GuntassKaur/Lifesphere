import uuid
from datetime import datetime, timedelta, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, func, or_, update
from sqlalchemy.orm import Session
from utils.database import get_db
from utils.deps import get_current_user
from models.user import User
from models.circle import Circle, CircleMember
from schemas.circle import (
    CircleCreate,
    CircleInviteRequest,
    CircleMemberResponse,
    CircleResponse,
    PendingInvitationResponse,
)

router = APIRouter(
    prefix="/circles",
    tags=["Circles"],
)


def _get_circle_or_404(circle_id: uuid.UUID, db: Session) -> Circle:
    circle = (
        db.query(Circle)
        .filter(Circle.id == circle_id, Circle.deleted_at == None)
        .first()
    )
    if not circle:
        raise HTTPException(status_code=404, detail="Circle not found.")
    return circle


def _serialize_circle(circle: Circle, viewer_id: uuid.UUID) -> CircleResponse:
    # Owners see all members/invites for their circle; accepted members see accepted members only
    if circle.owner_id == viewer_id:
        visible_members = circle.members
    else:
        visible_members = [m for m in circle.members if m.invite_status == "accepted"]
    return CircleResponse(
        id=circle.id,
        owner_id=circle.owner_id,
        name=circle.name,
        description=circle.description,
        category=circle.category,
        privacy=circle.privacy,
        created_at=circle.created_at,
        updated_at=circle.updated_at,
        members=[CircleMemberResponse.model_validate(m) for m in visible_members],
    )


@router.get("", response_model=List[CircleResponse], status_code=200)
def list_circles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists circles owned by the user or where the user has explicitly accepted membership.
    Pending invitees cannot access circle data.
    """
    accepted_circle_ids = (
        db.query(CircleMember.circle_id)
        .filter(
            CircleMember.user_id == current_user.id,
            CircleMember.invite_status == "accepted",
        )
        .subquery()
    )
    circles = (
        db.query(Circle)
        .filter(
            Circle.deleted_at == None,
            or_(
                Circle.owner_id == current_user.id,
                Circle.id.in_(accepted_circle_ids),
            ),
        )
        .order_by(Circle.created_at.desc())
        .all()
    )
    return [_serialize_circle(c, current_user.id) for c in circles]


@router.post("", response_model=CircleResponse, status_code=201)
def create_circle(
    payload: CircleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circle = Circle(
        owner_id=current_user.id,
        name=payload.name.strip(),
        description=payload.description,
        category=payload.category,
        privacy=payload.privacy,
    )
    db.add(circle)
    db.flush()

    owner_member = CircleMember(
        circle_id=circle.id,
        user_id=current_user.id,
        invite_email=current_user.email.strip().lower(),
        display_name=current_user.full_name,
        role="Admin",
        invite_status="accepted",
        expires_at=None,
    )
    db.add(owner_member)
    db.commit()
    db.refresh(circle)
    return _serialize_circle(circle, current_user.id)


@router.post("/{circle_id}/invite", response_model=CircleMemberResponse, status_code=201)
def invite_member(
    circle_id: uuid.UUID,
    payload: CircleInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    In-app invitation workflow (no email sent). Owner-only.
    Always creates a `pending` invitation that the invitee must explicitly accept.
    Allows re-inviting if a prior invitation expired or was declined.
    """
    circle = _get_circle_or_404(circle_id, db)
    if circle.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the circle owner can invite members.",
        )

    norm_email = payload.invite_email.strip().lower()
    if norm_email == current_user.email.strip().lower():
        raise HTTPException(status_code=400, detail="Owner is already an Admin of this circle.")

    now = datetime.now(timezone.utc)
    existing = (
        db.query(CircleMember)
        .filter(
            CircleMember.circle_id == circle_id,
            func.lower(CircleMember.invite_email) == norm_email,
        )
        .first()
    )

    display_name = (payload.display_name or norm_email.split("@")[0]).strip()
    if existing:
        is_expired = (
            existing.invite_status == "pending"
            and existing.expires_at is not None
            and existing.expires_at <= now
        )
        if existing.invite_status == "accepted":
            raise HTTPException(status_code=409, detail="User is already an accepted member.")
        if existing.invite_status == "pending" and not is_expired:
            raise HTTPException(status_code=409, detail="A pending invitation already exists for this email.")

        # Re-invite expired or declined invitation
        existing.user_id = None
        existing.display_name = display_name
        existing.invite_status = "pending"
        existing.expires_at = now + timedelta(days=7)
        db.commit()
        db.refresh(existing)
        return existing

    member = CircleMember(
        circle_id=circle_id,
        user_id=None,  # Never link user_id until invitee explicitly accepts
        invite_email=norm_email,
        display_name=display_name,
        role="Member",
        invite_status="pending",
        expires_at=now + timedelta(days=7),
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


@router.get("/invitations/pending", response_model=List[PendingInvitationResponse], status_code=200)
def list_pending_invitations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists non-expired pending in-app invitations addressed strictly to `current_user.email`.
    """
    now = datetime.now(timezone.utc)
    norm_email = current_user.email.strip().lower()
    rows = (
        db.query(CircleMember, Circle)
        .join(Circle, Circle.id == CircleMember.circle_id)
        .filter(
            Circle.deleted_at == None,
            func.lower(CircleMember.invite_email) == norm_email,
            CircleMember.invite_status == "pending",
            or_(CircleMember.expires_at == None, CircleMember.expires_at > now),
        )
        .order_by(CircleMember.created_at.desc())
        .all()
    )
    return [
        PendingInvitationResponse(
            id=m.id,
            circle_id=c.id,
            circle_name=c.name,
            circle_category=c.category,
            invite_email=m.invite_email,
            display_name=m.display_name,
            invite_status=m.invite_status,
            expires_at=m.expires_at,
            created_at=m.created_at,
        )
        for m, c in rows
    ]


@router.post("/invitations/{member_id}/accept", response_model=CircleMemberResponse, status_code=200)
def accept_invitation(
    member_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Atomically accepts a pending, non-expired invitation addressed to `current_user.email`.
    Prevents double acceptance and unauthorized acceptance.
    """
    now = datetime.now(timezone.utc)
    norm_email = current_user.email.strip().lower()
    stmt = (
        update(CircleMember)
        .where(
            and_(
                CircleMember.id == member_id,
                func.lower(CircleMember.invite_email) == norm_email,
                CircleMember.invite_status == "pending",
                or_(CircleMember.expires_at == None, CircleMember.expires_at > now),
            )
        )
        .values(invite_status="accepted", user_id=current_user.id)
    )
    result = db.execute(stmt)
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail="Pending invitation not found, expired, already accepted, or not addressed to you.",
        )
    db.commit()
    member = db.query(CircleMember).filter(CircleMember.id == member_id).first()
    return member


@router.post("/invitations/{member_id}/decline", status_code=200)
def decline_invitation(
    member_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    norm_email = current_user.email.strip().lower()
    stmt = (
        update(CircleMember)
        .where(
            and_(
                CircleMember.id == member_id,
                func.lower(CircleMember.invite_email) == norm_email,
                CircleMember.invite_status == "pending",
            )
        )
        .values(invite_status="declined")
    )
    result = db.execute(stmt)
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(status_code=404, detail="Pending invitation not found.")
    db.commit()
    return {"status": "declined", "member_id": str(member_id)}


@router.delete("/{circle_id}", status_code=200)
def delete_circle(
    circle_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    circle = _get_circle_or_404(circle_id, db)
    if circle.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the circle owner can delete this circle.",
        )
    circle.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "deleted", "circle_id": str(circle_id)}
