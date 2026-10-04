"""add_sentiment_fields_to_memory_events

Revision ID: c8f1e2d3a4b5
Revises: b46a48f4e5da
Create Date: 2026-10-02 10:05:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c8f1e2d3a4b5'
down_revision: Union[str, None] = 'b46a48f4e5da'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('memory_events', sa.Column('sentiment', sa.String(length=50), nullable=True))
    op.add_column('memory_events', sa.Column('emotion', sa.String(length=50), nullable=True))
    op.add_column('memory_events', sa.Column('confidence', sa.Float(), nullable=True))
    op.add_column('memory_events', sa.Column('intensity', sa.Float(), nullable=True))
    op.add_column('memory_events', sa.Column('wellbeing_signal', sa.String(length=50), nullable=True))
    op.add_column('memory_events', sa.Column('sentiment_analyzed_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('memory_events', sa.Column('sentiment_source', sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column('memory_events', 'sentiment_source')
    op.drop_column('memory_events', 'sentiment_analyzed_at')
    op.drop_column('memory_events', 'wellbeing_signal')
    op.drop_column('memory_events', 'intensity')
    op.drop_column('memory_events', 'confidence')
    op.drop_column('memory_events', 'emotion')
    op.drop_column('memory_events', 'sentiment')
