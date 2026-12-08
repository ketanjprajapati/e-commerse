"""seed initial 5 records per table

Revision ID: a9c20f66a0c9
Revises: 51125e314154
Create Date: 2026-12-08 14:13:26.520657

"""
from typing import Sequence, Union

from alembic import op
from sqlalchemy.orm import Session

from app.db.seed import remove_seeded_data, seed_sample_data


# revision identifiers, used by Alembic.
revision: str = 'a9c20f66a0c9'
down_revision: Union[str, Sequence[str], None] = '51125e314154'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Seed 5 initial records per core table idempotently."""
    bind = op.get_bind()
    session = Session(bind=bind)
    seed_sample_data(session, commit=False)


def downgrade() -> None:
    """Remove only the seeded records without dropping tables or user-created data."""
    bind = op.get_bind()
    session = Session(bind=bind)
    remove_seeded_data(session, commit=False)
