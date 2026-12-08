# create directory backend

# define virtual environment
python -m venv venv
.\venv\Scripts\activate

# install packages
pip install fastapi uvicorn sqlalchemy pymysql python-dotenv

alembic init alembic

# ---------------------
# env.py
from app.db.base import Base
from app.core.config import settings

from app.models import (
    User,
    Customer,
    Product,
    Order,
    OrderItem
)

target_metadata = Base.metadata

config.set_main_option(
    "sqlalchemy.url",
    settings.DATABASE_URL
)
# ---------------
alembic revision --autogenerate -m "initial tables"
alembic upgrade head

alembic revision --autogenerate -m "add index on customer id"
alembic upgrade head


# {
#   "email": "admin@example.com",
#   "password": "admin@1234"
# }