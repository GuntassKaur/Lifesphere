"""Add source_document_id to utility_records and user_code index to tariff_configurations

Revision ID: k8l9m0n1o2p3
Revises: j7k8l9m0n1o2
Create Date: 2026-11-25 23:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "k8l9m0n1o2p3"
down_revision: Union[str, Sequence[str], None] = "j7k8l9m0n1o2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    # 1. Add nullable source_document_id + FK + index to utility_records
    ur_cols = {c["name"] for c in inspector.get_columns("utility_records")}
    if "source_document_id" not in ur_cols:
        op.add_column(
            "utility_records",
            sa.Column("source_document_id", postgresql.UUID(as_uuid=True), nullable=True),
        )

    ur_fks = {fk["name"] for fk in inspector.get_foreign_keys("utility_records")}
    if "fk_utility_records_source_document_id" not in ur_fks:
        op.create_foreign_key(
            "fk_utility_records_source_document_id",
            "utility_records",
            "documents",
            ["source_document_id"],
            ["id"],
            ondelete="SET NULL",
        )

    ur_indexes = {idx["name"] for idx in inspector.get_indexes("utility_records")}
    if "ix_utility_records_source_document_id" not in ur_indexes:
        op.create_index(
            "ix_utility_records_source_document_id",
            "utility_records",
            ["source_document_id"],
            unique=False,
        )

    # 2. Add user-scoped tariff lookup index if not already present
    tc_indexes = {idx["name"] for idx in inspector.get_indexes("tariff_configurations")}
    if "ix_tariff_configurations_user_code" not in tc_indexes:
        op.create_index(
            "ix_tariff_configurations_user_code",
            "tariff_configurations",
            ["user_id", "code"],
            unique=False,
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    tc_indexes = {idx["name"] for idx in inspector.get_indexes("tariff_configurations")}
    if "ix_tariff_configurations_user_code" in tc_indexes:
        op.drop_index("ix_tariff_configurations_user_code", table_name="tariff_configurations")

    ur_indexes = {idx["name"] for idx in inspector.get_indexes("utility_records")}
    if "ix_utility_records_source_document_id" in ur_indexes:
        op.drop_index("ix_utility_records_source_document_id", table_name="utility_records")

    ur_fks = {fk["name"] for fk in inspector.get_foreign_keys("utility_records")}
    if "fk_utility_records_source_document_id" in ur_fks:
        op.drop_constraint("fk_utility_records_source_document_id", "utility_records", type_="foreignkey")

    ur_cols = {c["name"] for c in inspector.get_columns("utility_records")}
    if "source_document_id" in ur_cols:
        op.drop_column("utility_records", "source_document_id")
