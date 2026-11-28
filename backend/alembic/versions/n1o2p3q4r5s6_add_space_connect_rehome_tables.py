"""Add space_items, connect_messages, and rehome_listings tables

Revision ID: n1o2p3q4r5s6
Revises: m0n1o2p3q4r5
Create Date: 2026-11-26 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "n1o2p3q4r5s6"
down_revision: Union[str, Sequence[str], None] = "m0n1o2p3q4r5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "space_items" not in existing_tables:
        op.create_table(
            "space_items",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("household_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("households.id", ondelete="SET NULL"), nullable=True),
            sa.Column("room_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True),
            sa.Column("room_name", sa.String(120), nullable=False),
            sa.Column("name", sa.String(180), nullable=False),
            sa.Column("category", sa.String(80), nullable=False, server_default="Household Inventory"),
            sa.Column("location_path", sa.String(300), nullable=False),
            sa.Column("qr_box_code", sa.String(60), nullable=True),
            sa.Column("verification_status", sa.String(40), nullable=False, server_default="NEEDS_VERIFICATION"),
            sa.Column("estimated_value_inr", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_space_items_user_id", "space_items", ["user_id"], unique=False)
        op.create_index("ix_space_items_household_id", "space_items", ["household_id"], unique=False)
        op.create_index("ix_space_items_room_id", "space_items", ["room_id"], unique=False)

    if "connect_messages" not in existing_tables:
        op.create_table(
            "connect_messages",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("circle_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("circles.id", ondelete="CASCADE"), nullable=False),
            sa.Column("sender_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("message_type", sa.String(40), nullable=False, server_default="TEXT"),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("shared_memory_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("memory_events.id", ondelete="SET NULL"), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_connect_messages_circle_id", "connect_messages", ["circle_id"], unique=False)
        op.create_index("ix_connect_messages_sender_user_id", "connect_messages", ["sender_user_id"], unique=False)

    if "rehome_listings" not in existing_tables:
        op.create_table(
            "rehome_listings",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("space_item_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("space_items.id", ondelete="SET NULL"), nullable=True),
            sa.Column("title", sa.String(180), nullable=False),
            sa.Column("activity_type", sa.String(30), nullable=False, server_default="SWAP"),
            sa.Column("category", sa.String(80), nullable=False),
            sa.Column("occasion", sa.String(80), nullable=False, server_default="Everyday Reuse"),
            sa.Column("condition", sa.String(80), nullable=False, server_default="Verified Eligible Condition"),
            sa.Column("suggested_price_inr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
            sa.Column("neighbourhood", sa.String(120), nullable=False, server_default="Local Community"),
            sa.Column("status", sa.String(30), nullable=False, server_default="AVAILABLE"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_rehome_listings_user_id", "rehome_listings", ["user_id"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "rehome_listings" in existing_tables:
        op.drop_index("ix_rehome_listings_user_id", table_name="rehome_listings")
        op.drop_table("rehome_listings")
    if "connect_messages" in existing_tables:
        op.drop_index("ix_connect_messages_sender_user_id", table_name="connect_messages")
        op.drop_index("ix_connect_messages_circle_id", table_name="connect_messages")
        op.drop_table("connect_messages")
    if "space_items" in existing_tables:
        op.drop_index("ix_space_items_room_id", table_name="space_items")
        op.drop_index("ix_space_items_household_id", table_name="space_items")
        op.drop_index("ix_space_items_user_id", table_name="space_items")
        op.drop_table("space_items")
