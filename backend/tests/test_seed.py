from sqlalchemy import func, select

from app.db.seed import remove_seeded_data, seed_sample_data
from app.models import Category, Customer, Order, OrderItem, Product, User


def test_seed_sample_data_is_idempotent(db_session):
    counts_first = seed_sample_data(db_session)
    assert counts_first == {
        "users": 5,
        "categories": 5,
        "customers": 5,
        "products": 20,
        "orders": 5,
    }

    # Re-running seeder creates zero duplicates
    counts_second = seed_sample_data(db_session)
    assert counts_second == {
        "users": 0,
        "categories": 0,
        "customers": 0,
        "products": 0,
        "orders": 0,
    }

    assert db_session.scalar(select(func.count(User.id))) == 5
    assert db_session.scalar(select(func.count(Category.id))) == 5
    assert db_session.scalar(select(func.count(Customer.id))) == 5
    assert db_session.scalar(select(func.count(Product.id))) == 20
    assert db_session.scalar(select(func.count(Order.id))) == 5
    assert db_session.scalar(select(func.count(OrderItem.id))) >= 5

    # Clean removal removes seeded records except admin@example.com
    remove_seeded_data(db_session)
    assert db_session.scalar(select(func.count(Order.id))) == 0
    assert db_session.scalar(select(func.count(Product.id))) == 0
    assert db_session.scalar(select(func.count(Customer.id))) == 0
    assert db_session.scalar(select(func.count(Category.id))) == 0
    assert db_session.scalar(select(func.count(User.id))) == 1

