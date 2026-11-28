"""add_photo_caption_column

Revision ID: i6j7k8l9m0n1
Revises: h5i6j7k8l9m0
Create Date: 2026-11-22 22:35:00.000000

Adds nullable `caption` column to `photos` so AI image captions do not overwrite `location`.
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'i6j7k8l9m0n1'
down_revision: Union[str, None] = 'h5i6j7k8l9m0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('photos', sa.Column('caption', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('photos', 'caption')
