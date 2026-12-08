from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import AppException
from app.models.customer import Customer
from app.models.order import Order, OrderItem
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.customer import CustomerCreate, CustomerResponse, CustomerUpdate
from app.schema.order import OrderResponse


def _check_customer_access(customer: Customer, current_user: User) -> None:
    if current_user.role != "admin" and customer.user_id != current_user.id:
        raise AppException("You do not have access to this customer record", status_code=403, code="FORBIDDEN")


def _customer_stats(db: Session, customer_id: int) -> tuple[int, float]:
    row = db.execute(
        select(
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), 0),
        ).where(Order.customer_id == customer_id, Order.status != "cancelled")
    ).one()
    return int(row[0] or 0), float(row[1] or 0)


def _to_customer_response(customer: Customer, order_count: int = 0, total_spent: float = 0.0) -> CustomerResponse:
    return CustomerResponse(
        id=customer.id,
        user_id=customer.user_id,
        name=customer.name,
        email=customer.email,
        phone=customer.phone,
        address=customer.address,
        city=customer.city,
        state=customer.state,
        postal_code=customer.postal_code,
        order_count=order_count,
        total_spent=total_spent,
        created_at=customer.created_at,
        updated_at=customer.updated_at,
    )


def create_customer(db: Session, current_user: User, data: CustomerCreate) -> CustomerResponse:
    normalized_email = data.email.strip().lower()
    existing = db.scalar(select(Customer).where(Customer.email == normalized_email))
    if existing:
        raise AppException("Customer email already exists", status_code=409, code="CUSTOMER_EMAIL_EXISTS")

    customer = Customer(
        user_id=current_user.id,
        name=data.name.strip(),
        email=normalized_email,
        phone=data.phone.strip() if data.phone else None,
        address=data.address.strip() if data.address else None,
        city=data.city.strip() if data.city else None,
        state=data.state.strip() if data.state else None,
        postal_code=data.postal_code.strip() if data.postal_code else None,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return _to_customer_response(customer, 0, 0.0)


def list_customers(
    db: Session,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    city: str | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> PaginatedResponse[CustomerResponse]:
    stats_subq = (
        select(
            Order.customer_id.label("customer_id"),
            func.count(Order.id).label("order_count"),
            func.coalesce(func.sum(Order.total_amount), 0).label("total_spent"),
        )
        .where(Order.status != "cancelled")
        .group_by(Order.customer_id)
        .subquery()
    )

    order_count_col = func.coalesce(stats_subq.c.order_count, 0).label("order_count")
    total_spent_col = func.coalesce(stats_subq.c.total_spent, 0).label("total_spent")

    stmt = select(Customer, order_count_col, total_spent_col).outerjoin(
        stats_subq, Customer.id == stats_subq.c.customer_id
    )
    total_stmt = select(func.count(Customer.id))

    filters = []
    if current_user.role != "admin":
        filters.append(Customer.user_id == current_user.id)
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Customer.name.ilike(term),
                Customer.email.ilike(term),
                Customer.phone.ilike(term),
                Customer.city.ilike(term),
            )
        )
    if city:
        filters.append(Customer.city.ilike(f"%{city.strip()}%"))

    if filters:
        stmt = stmt.where(*filters)
        total_stmt = total_stmt.where(*filters)

    sort_map = {
        "name": Customer.name,
        "email": Customer.email,
        "city": Customer.city,
        "created_at": Customer.created_at,
        "id": Customer.id,
    }
    sort_col = sort_map.get(sort_by, Customer.created_at)
    order_expr = sort_col.asc() if sort_order == "asc" else sort_col.desc()

    total = db.scalar(total_stmt) or 0
    offset = (page - 1) * page_size
    rows = db.execute(stmt.order_by(order_expr, Customer.id.desc()).offset(offset).limit(page_size)).all()

    items = [
        _to_customer_response(customer, int(o_count), float(spent))
        for customer, o_count, spent in rows
    ]
    return PaginatedResponse.create(items=items, page=page, page_size=page_size, total=total)


def get_customer(db: Session, current_user: User, customer_id: int) -> CustomerResponse:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise AppException("Customer not found", status_code=404, code="CUSTOMER_NOT_FOUND")
    _check_customer_access(customer, current_user)
    order_count, total_spent = _customer_stats(db, customer_id)
    return _to_customer_response(customer, order_count, total_spent)


def update_customer(
    db: Session,
    current_user: User,
    customer_id: int,
    data: CustomerUpdate,
) -> CustomerResponse:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise AppException("Customer not found", status_code=404, code="CUSTOMER_NOT_FOUND")
    _check_customer_access(customer, current_user)

    updates = data.model_dump(exclude_unset=True)
    if "email" in updates and updates["email"] is not None:
        new_email = updates["email"].strip().lower()
        conflict = db.scalar(
            select(Customer).where(Customer.email == new_email, Customer.id != customer_id)
        )
        if conflict:
            raise AppException("Customer email already exists", status_code=409, code="CUSTOMER_EMAIL_EXISTS")
        updates["email"] = new_email

    for field in ("name", "phone", "address", "city", "state", "postal_code"):
        if field in updates and isinstance(updates[field], str):
            updates[field] = updates[field].strip()

    for key, value in updates.items():
        setattr(customer, key, value)

    db.commit()
    db.refresh(customer)
    order_count, total_spent = _customer_stats(db, customer_id)
    return _to_customer_response(customer, order_count, total_spent)


def delete_customer(db: Session, current_user: User, customer_id: int) -> None:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise AppException("Customer not found", status_code=404, code="CUSTOMER_NOT_FOUND")
    _check_customer_access(customer, current_user)

    order_count = db.scalar(select(func.count(Order.id)).where(Order.customer_id == customer_id)) or 0
    if order_count > 0:
        raise AppException(
            "Cannot delete customer with existing orders",
            status_code=409,
            code="CUSTOMER_HAS_ORDERS",
        )

    db.delete(customer)
    db.commit()


def get_customer_orders(
    db: Session,
    current_user: User,
    customer_id: int,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[OrderResponse]:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise AppException("Customer not found", status_code=404, code="CUSTOMER_NOT_FOUND")
    _check_customer_access(customer, current_user)

    stmt = (
        select(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.items).joinedload(OrderItem.product),
        )
        .where(Order.customer_id == customer_id)
    )
    total_stmt = select(func.count(Order.id)).where(Order.customer_id == customer_id)

    if current_user.role != "admin":
        stmt = stmt.where(Order.user_id == current_user.id)
        total_stmt = total_stmt.where(Order.user_id == current_user.id)

    total = db.scalar(total_stmt) or 0
    offset = (page - 1) * page_size
    orders = db.scalars(
        stmt.order_by(Order.created_at.desc(), Order.id.desc()).offset(offset).limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[OrderResponse.model_validate(o) for o in orders],
        page=page,
        page_size=page_size,
        total=total,
    )

