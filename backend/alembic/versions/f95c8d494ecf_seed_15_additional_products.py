"""seed 15 additional products

Revision ID: f95c8d494ecf
Revises: a9c20f66a0c9
Create Date: 2026-12-08 14:18:54.763755

"""
from typing import Sequence, Union

from alembic import op
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.seed import seed_sample_data
from app.models.product import Product


# revision identifiers, used by Alembic.
revision: str = 'f95c8d494ecf'
down_revision: Union[str, Sequence[str], None] = 'a9c20f66a0c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

ADDITIONAL_SKUS = [
    "ELEC-102", "ELEC-103", "ELEC-104",
    "HOME-203", "HOME-204", "HOME-205",
    "FASH-304", "FASH-305", "FASH-306",
    "OFFC-405", "OFFC-406", "OFFC-407",
    "SPRT-506", "SPRT-507", "SPRT-508",
]


def upgrade() -> None:
    """Idempotently seed the 15 additional products."""
    bind = op.get_bind()
    session = Session(bind=bind)
    seed_sample_data(session, commit=False)


def downgrade() -> None:
    """Remove only the 15 additional seeded products."""
    bind = op.get_bind()
    session = Session(bind=bind)
    for prod in session.scalars(select(Product).where(Product.sku.in_(ADDITIONAL_SKUS))).all():
        session.delete(prod)
    session.flush()
