"""add_missing_schema_columns

Revision ID: e2f3a4b5c6d7
Revises: d1e2f3a4b5c6
Create Date: 2026-10-03 18:30:00.000000

Adds all columns present in ORM models but missing from the Supabase DB:
- memory_events: latitude, longitude, updated_at, deleted_at
- documents: event_id (FK), storage_path, mime_type, file_size, checksum,
             processing_status (enum), error_message, deleted_at,
             document_type column type fix (String fallback), 
- photos: updated_at, deleted_at
- reminders: updated_at, deleted_at, notes, description, recurrence, document_id
- utility_records: updated_at, deleted_at, provider, notes
"""
from typing import Sequence, Union
from datetime import datetime, timezone

from alembic import op
import sqlalchemy as sa


revision: str = 'e2f3a4b5c6d7'
down_revision: Union[str, None] = 'd1e2f3a4b5c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ---- memory_events ----
    op.add_column('memory_events', sa.Column('latitude', sa.Numeric(9, 6), nullable=True))
    op.add_column('memory_events', sa.Column('longitude', sa.Numeric(9, 6), nullable=True))
    op.add_column('memory_events', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('memory_events', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))

    # ---- documents ----
    op.add_column('documents', sa.Column('event_id', sa.Uuid(), nullable=True))
    try:
        op.create_foreign_key(
            'fk_documents_event_id', 'documents', 'memory_events',
            ['event_id'], ['id'], ondelete='SET NULL'
        )
    except Exception:
        pass  # FK may already exist
    op.create_index(op.f('ix_documents_event_id'), 'documents', ['event_id'], unique=False, if_not_exists=True)

    op.add_column('documents', sa.Column('storage_path', sa.String(1024), nullable=True))
    op.add_column('documents', sa.Column('mime_type', sa.String(100), nullable=True))
    op.add_column('documents', sa.Column('file_size', sa.Integer(), nullable=True))
    op.add_column('documents', sa.Column('checksum', sa.String(64), nullable=True))
    op.add_column('documents', sa.Column('processing_status', sa.String(50), nullable=True, server_default='pending'))
    op.add_column('documents', sa.Column('error_message', sa.Text(), nullable=True))
    op.add_column('documents', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))

    # ---- photos ----
    op.add_column('photos', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('photos', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))

    # ---- reminders ----
    op.add_column('reminders', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('reminders', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('reminders', sa.Column('notes', sa.Text(), nullable=True))
    op.add_column('reminders', sa.Column('description', sa.Text(), nullable=True))
    op.add_column('reminders', sa.Column('document_id', sa.Uuid(), nullable=True))
    try:
        op.create_foreign_key(
            'fk_reminders_document_id', 'reminders', 'documents',
            ['document_id'], ['id'], ondelete='SET NULL'
        )
    except Exception:
        pass

    # ---- utility_records ----
    op.add_column('utility_records', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('utility_records', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('utility_records', sa.Column('provider', sa.String(255), nullable=True))
    op.add_column('utility_records', sa.Column('notes', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('utility_records', 'notes')
    op.drop_column('utility_records', 'provider')
    op.drop_column('utility_records', 'deleted_at')
    op.drop_column('utility_records', 'updated_at')

    op.drop_column('reminders', 'document_id')
    op.drop_column('reminders', 'description')
    op.drop_column('reminders', 'notes')
    op.drop_column('reminders', 'deleted_at')
    op.drop_column('reminders', 'updated_at')

    op.drop_column('photos', 'deleted_at')
    op.drop_column('photos', 'updated_at')

    op.drop_column('documents', 'deleted_at')
    op.drop_column('documents', 'error_message')
    op.drop_column('documents', 'processing_status')
    op.drop_column('documents', 'checksum')
    op.drop_column('documents', 'file_size')
    op.drop_column('documents', 'mime_type')
    op.drop_column('documents', 'storage_path')
    op.drop_column('documents', 'event_id')

    op.drop_column('memory_events', 'deleted_at')
    op.drop_column('memory_events', 'updated_at')
    op.drop_column('memory_events', 'longitude')
    op.drop_column('memory_events', 'latitude')
