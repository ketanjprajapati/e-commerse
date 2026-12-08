from datetime import date, datetime, time, timezone
from decimal import Decimal, ROUND_HALF_UP
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import settings
from app.core.exceptions import AppException
from app.models.customer import Customer
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.order import OrderCreate, OrderResponse, OrderStatusUpdate

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"confirmed", "processing", "cancelled"},
    "confirmed": {"processing", "shipped", "cancelled"},
    "processing": {"shipped", "cancelled"},
    "shipped": {"delivered"},
    "delivered": set(),
    "cancelled": set(),
}

CANCELLABLE_STATUSES = {"pending", "confirmed", "processing"}


def _money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _generate_order_number() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    random_part = uuid.uuid4().hex[:6].upper()
    return f"ORD-{date_part}-{random_part}"


def _check_order_access(order: Order, current_user: User) -> None:
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise AppException("You do not have access to this order", status_code=403, code="FORBIDDEN")


def _load_order(db: Session, order_id: int) -> Order:
    order = db.scalar(
        select(Order)
        .options(
            joinedload(Order.customer),
            selectinload(Order.items).joinedload(OrderItem.product),
        )
        .where(Order.id == order_id)
    )
    if not order:
        raise AppException("Order not found", status_code=404, code="ORDER_NOT_FOUND")
    return order


def create_order(db: Session, current_user: User, data: OrderCreate) -> Order:
    product_ids = [item.product_id for item in data.items]
    if len(product_ids) != len(set(product_ids)):
        raise AppException("Duplicate products are not allowed in a single order", status_code=400, code="DUPLICATE_PRODUCTS")

    try:
        customer = db.get(Customer, data.customer_id)
        if not customer:
            raise AppException("Customer not found", status_code=404, code="CUSTOMER_NOT_FOUND")

        if current_user.role != "admin" and customer.user_id != current_user.id:
            raise AppException("You cannot create orders for another user's customer", status_code=403, code="FORBIDDEN")

        # Lock product rows in deterministic order to avoid deadlocks under concurrency
        items_by_pid = {item.product_id: item for item in sorted(data.items, key=lambda x: x.product_id)}
        locked_products: dict[int, Product] = {}
        for pid in items_by_pid:
            product = db.scalar(
                select(Product).where(Product.id == pid).with_for_update()
            )
            if not product:
                raise AppException(f"Product {pid} not found", status_code=404, code="PRODUCT_NOT_FOUND")
            if not product.is_active:
                raise AppException(f"Product '{product.name}' is inactive and cannot be ordered", status_code=400, code="PRODUCT_INACTIVE")
            locked_products[pid] = product

        subtotal = Decimal("0.00")
        order_items: list[OrderItem] = []

        for item in data.items:
            product = locked_products[item.product_id]
            if product.stock_quantity < item.quantity:
                raise AppException(
                    f"Insufficient stock for '{product.name}' (available: {product.stock_quantity}, requested: {item.quantity})",
                    status_code=400,
                    code="INSUFFICIENT_STOCK",
                )

            unit_price = _money(Decimal(str(product.price)))
            line_total = _money(unit_price * item.quantity)
            subtotal += line_total
            product.stock_quantity -= item.quantity

            order_items.append(
                OrderItem(
                    product_id=product.id,
                    quantity=item.quantity,
                    unit_price=unit_price,
                    line_total=line_total,
                )
            )

        tax_rate = data.tax_rate if data.tax_rate is not None else Decimal(str(settings.DEFAULT_TAX_RATE))
        tax = _money(subtotal * tax_rate)
        discount = _money(data.discount)

        if discount > subtotal + tax:
            raise AppException(
                "Discount cannot exceed order subtotal plus tax",
                status_code=400,
                code="INVALID_DISCOUNT",
            )

        total_amount = _money(subtotal + tax - discount)

        order = Order(
            customer_id=customer.id,
            user_id=current_user.id,
            order_number=_generate_order_number(),
            subtotal=subtotal,
            tax=tax,
            discount=discount,
            total_amount=total_amount,
            status="pending",
            payment_status=data.payment_status,
            notes=data.notes.strip() if data.notes else None,
            stock_restored=False,
            items=order_items,
        )
        db.add(order)
        db.commit()
        return _load_order(db, order.id)
    except Exception:
        db.rollback()
        raise


def list_orders(
    db: Session,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    status: str | None = None,
    payment_status: str | None = None,
    customer_id: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> PaginatedResponse[OrderResponse]:
    stmt = select(Order).options(
        joinedload(Order.customer),
        selectinload(Order.items).joinedload(OrderItem.product),
    )
    total_stmt = select(func.count(Order.id))

    filters = []
    if current_user.role != "admin":
        filters.append(Order.user_id == current_user.id)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.join(Customer, Order.customer_id == Customer.id)
        total_stmt = total_stmt.join(Customer, Order.customer_id == Customer.id)
        filters.append(
            or_(
                Order.order_number.ilike(term),
                Customer.name.ilike(term),
                Customer.email.ilike(term),
            )
        )
    if status:
        filters.append(Order.status == status)
    if payment_status:
        filters.append(Order.payment_status == payment_status)
    if customer_id is not None:
        filters.append(Order.customer_id == customer_id)
    if date_from is not None:
        filters.append(Order.created_at >= datetime.combine(date_from, time.min, tzinfo=timezone.utc))
    if date_to is not None:
        filters.append(Order.created_at <= datetime.combine(date_to, time.max, tzinfo=timezone.utc))

    if filters:
        stmt = stmt.where(*filters)
        total_stmt = total_stmt.where(*filters)

    sort_map = {
        "created_at": Order.created_at,
        "total_amount": Order.total_amount,
        "status": Order.status,
        "order_number": Order.order_number,
        "id": Order.id,
    }
    sort_col = sort_map.get(sort_by, Order.created_at)
    order_expr = sort_col.asc() if sort_order == "asc" else sort_col.desc()

    total = db.scalar(total_stmt) or 0
    offset = (page - 1) * page_size
    orders = db.scalars(
        stmt.order_by(order_expr, Order.id.desc()).offset(offset).limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[OrderResponse.model_validate(o) for o in orders],
        page=page,
        page_size=page_size,
        total=total,
    )


def get_order(db: Session, current_user: User, order_id: int) -> Order:
    order = _load_order(db, order_id)
    _check_order_access(order, current_user)
    return order


def _restore_order_stock(db: Session, order: Order) -> None:
    if order.stock_restored:
        return
    ordered_items = sorted(order.items, key=lambda i: i.product_id)
    for item in ordered_items:
        product = db.scalar(
            select(Product).where(Product.id == item.product_id).with_for_update()
        )
        if product:
            product.stock_quantity += item.quantity
    order.stock_restored = True


def cancel_order(
    db: Session,
    current_user: User,
    order_id: int,
    reason: str | None = None,
) -> Order:
    try:
        order = db.scalar(
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == order_id)
            .with_for_update()
        )
        if not order:
            raise AppException("Order not found", status_code=404, code="ORDER_NOT_FOUND")
        _check_order_access(order, current_user)

        if order.status == "cancelled":
            raise AppException("Order is already cancelled", status_code=400, code="ALREADY_CANCELLED")
        if order.status not in CANCELLABLE_STATUSES:
            raise AppException(
                f"Cannot cancel order in '{order.status}' status",
                status_code=400,
                code="INVALID_CANCELLATION",
            )

        _restore_order_stock(db, order)
        order.status = "cancelled"
        if order.payment_status == "paid":
            order.payment_status = "refunded"
        if reason:
            note_entry = f"Cancelled: {reason.strip()}"
            order.notes = f"{order.notes}\n{note_entry}" if order.notes else note_entry

        db.commit()
        return _load_order(db, order.id)
    except Exception:
        db.rollback()
        raise


def update_order_status(
    db: Session,
    current_user: User,
    order_id: int,
    data: OrderStatusUpdate,
) -> Order:
    if data.status == "cancelled":
        cancelled = cancel_order(db, current_user, order_id)
        if data.payment_status is not None:
            cancelled_row = db.get(Order, order_id)
            if cancelled_row:
                cancelled_row.payment_status = data.payment_status
                db.commit()
            return _load_order(db, order_id)
        return cancelled

    try:
        order = db.scalar(select(Order).where(Order.id == order_id).with_for_update())
        if not order:
            raise AppException("Order not found", status_code=404, code="ORDER_NOT_FOUND")

        if data.status != order.status:
            allowed = ALLOWED_TRANSITIONS.get(order.status, set())
            if data.status not in allowed:
                raise AppException(
                    f"Cannot transition order status from '{order.status}' to '{data.status}'",
                    status_code=400,
                    code="INVALID_STATUS_TRANSITION",
                )
            order.status = data.status

        if data.payment_status is not None:
            order.payment_status = data.payment_status

        db.commit()
        return _load_order(db, order.id)
    except Exception:
        db.rollback()
        raise

