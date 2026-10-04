"""align_photos_columns

Revision ID: g4h5i6j7k8l9
Revises: f3a4b5c6d7e8
Create Date: 2026-10-04 16:10:00.000000

Adds missing columns to photos table: storage_path, mime_type, file_size, checksum, latitude, longitude
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'g4h5i6j7k8l9'
down_revision: Union[str, None] = 'f3a4b5c6d7e8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.add_column('photos', sa.Column('storage_path', sa.String(1024), nullable=True))
    op.add_column('photos', sa.Column('mime_type', sa.String(100), nullable=True))
    op.add_column('photos', sa.Column('file_size', sa.Integer(), nullable=True))
    op.add_column('photos', sa.Column('checksum', sa.String(64), nullable=True))
    op.add_column('photos', sa.Column('latitude', sa.Numeric(9, 6), nullable=True))
    op.add_column('photos', sa.Column('longitude', sa.Numeric(9, 6), nullable=True))

def downgrade() -> None:
    op.drop_column('photos', 'longitude')
    op.drop_column('photos', 'latitude')
    op.drop_column('photos', 'checksum')
    op.drop_column('photos', 'file_size')
    op.drop_column('photos', 'mime_type')
    op.drop_column('photos', 'storage_path')
