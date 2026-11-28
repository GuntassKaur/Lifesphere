"""add_subscriptions_and_circles

Revision ID: j7k8l9m0n1o2
Revises: i6j7k8l9m0n1
Create Date: 2026-11-24 00:05:00.000000

Adds additive tables:
- subscriptions
- circles
- circle_members
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'j7k8l9m0n1o2'
down_revision: Union[str, None] = 'i6j7k8l9m0n1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'subscriptions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('category', sa.String(length=80), nullable=False, server_default='General'),
        sa.Column('monthly_amount', sa.Numeric(10, 2), nullable=False),
        sa.Column('billing_cycle', sa.String(length=30), nullable=False, server_default='monthly'),
        sa.Column('renewal_date', sa.Date(), nullable=True),
        sa.Column('last_used_days_ago', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='active'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index('ix_subscriptions_id', 'subscriptions', ['id'])
    op.create_index('ix_subscriptions_user_id', 'subscriptions', ['user_id'])

    op.create_table(
        'circles',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(length=150), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(length=50), nullable=False, server_default='Family'),
        sa.Column('privacy', sa.String(length=50), nullable=False, server_default='Circle Members'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index('ix_circles_id', 'circles', ['id'])
    op.create_index('ix_circles_owner_id', 'circles', ['owner_id'])

    op.create_table(
        'circle_members',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column('circle_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('circles.id', ondelete='CASCADE'), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('invite_email', sa.String(length=255), nullable=False),
        sa.Column('display_name', sa.String(length=120), nullable=False),
        sa.Column('role', sa.String(length=20), nullable=False, server_default='Member'),
        sa.Column('invite_status', sa.String(length=20), nullable=False, server_default='pending'),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.text('now()')),
        sa.UniqueConstraint('circle_id', 'invite_email', name='uq_circle_member_email'),
    )
    op.create_index('ix_circle_members_id', 'circle_members', ['id'])
    op.create_index('ix_circle_members_circle_id', 'circle_members', ['circle_id'])
    op.create_index('ix_circle_members_user_id', 'circle_members', ['user_id'])
    op.create_index('ix_circle_members_invite_email', 'circle_members', ['invite_email'])


def downgrade() -> None:
    op.drop_table('circle_members')
    op.drop_table('circles')
    op.drop_table('subscriptions')
