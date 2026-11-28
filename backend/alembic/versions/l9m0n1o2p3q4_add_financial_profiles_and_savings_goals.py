"""Add financial_profiles and savings_goals tables

Revision ID: l9m0n1o2p3q4
Revises: k8l9m0n1o2p3
Create Date: 2026-11-26 01:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "l9m0n1o2p3q4"
down_revision: Union[str, Sequence[str], None] = "k8l9m0n1o2p3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "financial_profiles" not in existing_tables:
        op.create_table(
            "financial_profiles",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column(
                "user_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
                unique=True,
            ),
            sa.Column("monthly_income_inr", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("housing_rent_inr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
            sa.Column("groceries_estimate_inr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
            sa.Column("variable_living_inr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
            sa.Column("emergency_buffer_months", sa.Numeric(4, 1), nullable=False, server_default="3.0"),
            sa.Column("current_emergency_fund_inr", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("apply_gridmind_optimisation", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        )
        op.create_index("ix_financial_profiles_user_id", "financial_profiles", ["user_id"], unique=True)

    if "savings_goals" not in existing_tables:
        op.create_table(
            "savings_goals",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column(
                "user_id",
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("users.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("title", sa.String(180), nullable=False),
            sa.Column("target_inr", sa.Numeric(12, 2), nullable=False),
            sa.Column("saved_inr", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("priority", sa.String(20), nullable=False, server_default="STANDARD"),
            sa.Column("target_date", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_savings_goals_user_id", "savings_goals", ["user_id"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "savings_goals" in existing_tables:
        op.drop_index("ix_savings_goals_user_id", table_name="savings_goals")
        op.drop_table("savings_goals")

    if "financial_profiles" in existing_tables:
        op.drop_index("ix_financial_profiles_user_id", table_name="financial_profiles")
        op.drop_table("financial_profiles")
