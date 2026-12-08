from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.customer import Customer
from app.models.order import Order
from app.models.product import Product
from app.schema.dashboard import (
    DashboardSummaryResponse,
    LowStockProductResponse,
    OrderStatisticsResponse,
    OrderStatusStat,
    RecentOrderResponse,
    SalesChartPoint,
)

REVENUE_RULE_DESCRIPTION = (
    "Sum of total_amount for non-cancelled orders where payment_status == 'paid' or status == 'delivered'."
)


def _revenue_condition():
    return (
        Order.status != "cancelled",
        or_(Order.payment_status == "paid", Order.status == "delivered"),
    )


def _date_bounds(date_from: date | None, date_to: date | None) -> list:
    filters = []
    if date_from is not None:
        filters.append(Order.created_at >= datetime.combine(date_from, time.min, tzinfo=timezone.utc))
    if date_to is not None:
        filters.append(Order.created_at <= datetime.combine(date_to, time.max, tzinfo=timezone.utc))
    return filters


def get_dashboard_summary(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> DashboardSummaryResponse:
    total_customers = db.scalar(select(func.count(Customer.id))) or 0
    total_products = db.scalar(select(func.count(Product.id))) or 0
    active_products = db.scalar(select(func.count(Product.id)).where(Product.is_active.is_(True))) or 0
    low_stock_products = (
        db.scalar(
            select(func.count(Product.id)).where(
                Product.is_active.is_(True),
                Product.stock_quantity <= settings.LOW_STOCK_THRESHOLD,
            )
        )
        or 0
    )

    order_filters = _date_bounds(date_from, date_to)
    total_orders = db.scalar(select(func.count(Order.id)).where(*order_filters)) or 0
    pending_orders = (
        db.scalar(select(func.count(Order.id)).where(Order.status == "pending", *order_filters)) or 0
    )

    total_revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total_amount), Decimal("0.00"))).where(
            *_revenue_condition(),
            *order_filters,
        )
    ) or Decimal("0.00")

    return DashboardSummaryResponse(
        total_customers=int(total_customers),
        total_products=int(total_products),
        active_products=int(active_products),
        low_stock_products=int(low_stock_products),
        total_orders=int(total_orders),
        pending_orders=int(pending_orders),
        total_revenue=Decimal(str(total_revenue)),
        revenue_rule=REVENUE_RULE_DESCRIPTION,
    )


def get_recent_orders(db: Session, limit: int = 10) -> list[RecentOrderResponse]:
    orders = db.scalars(
        select(Order)
        .options(joinedload(Order.customer))
        .order_by(Order.created_at.desc(), Order.id.desc())
        .limit(limit)
    ).all()
    return [
        RecentOrderResponse(
            id=o.id,
            order_number=o.order_number,
            customer_id=o.customer_id,
            customer_name=o.customer.name if o.customer else "Unknown",
            total_amount=o.total_amount,
            status=o.status,
            payment_status=o.payment_status,
            created_at=o.created_at,
        )
        for o in orders
    ]


def get_sales_chart(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[SalesChartPoint]:
    end_date = date_to or datetime.now(timezone.utc).date()
    start_date = date_from or (end_date - timedelta(days=29))

    filters = _date_bounds(start_date, end_date)
    orders = db.scalars(
        select(Order)
        .where(Order.status != "cancelled", *filters)
        .order_by(Order.created_at.asc())
    ).all()

    buckets: dict[date, dict[str, Decimal | int]] = {}
    cursor = start_date
    while cursor <= end_date:
        buckets[cursor] = {"orders_count": 0, "revenue": Decimal("0.00")}
        cursor += timedelta(days=1)

    for order in orders:
        day = order.created_at.date() if isinstance(order.created_at, datetime) else order.created_at
        if day not in buckets:
            buckets[day] = {"orders_count": 0, "revenue": Decimal("0.00")}
        buckets[day]["orders_count"] = int(buckets[day]["orders_count"]) + 1
        if order.payment_status == "paid" or order.status == "delivered":
            buckets[day]["revenue"] = Decimal(buckets[day]["revenue"]) + Decimal(str(order.total_amount))

    return [
        SalesChartPoint(
            date=day,
            orders_count=int(vals["orders_count"]),
            revenue=Decimal(vals["revenue"]),
        )
        for day, vals in sorted(buckets.items(), key=lambda x: x[0])
    ]


def get_order_statistics(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> OrderStatisticsResponse:
    filters = _date_bounds(date_from, date_to)

    status_rows = db.execute(
        select(
            Order.status,
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), Decimal("0.00")),
        )
        .where(*filters)
        .group_by(Order.status)
    ).all()

    payment_rows = db.execute(
        select(
            Order.payment_status,
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), Decimal("0.00")),
        )
        .where(*filters)
        .group_by(Order.payment_status)
    ).all()

    return OrderStatisticsResponse(
        by_status=[
            OrderStatusStat(status=s, count=int(c), total_amount=Decimal(str(t)))
            for s, c, t in status_rows
        ],
        by_payment_status=[
            OrderStatusStat(status=ps, count=int(c), total_amount=Decimal(str(t)))
            for ps, c, t in payment_rows
        ],
    )


def get_low_stock_products(
    db: Session,
    threshold: int | None = None,
    limit: int = 10,
) -> list[LowStockProductResponse]:
    effective_threshold = settings.LOW_STOCK_THRESHOLD if threshold is None else threshold
    products = db.scalars(
        select(Product)
        .options(joinedload(Product.category))
        .where(Product.is_active.is_(True), Product.stock_quantity <= effective_threshold)
        .order_by(Product.stock_quantity.asc(), Product.id.asc())
        .limit(limit)
    ).all()
    return [
        LowStockProductResponse(
            id=p.id,
            name=p.name,
            sku=p.sku,
            stock_quantity=p.stock_quantity,
            price=p.price,
            category_name=p.category.name if p.category else None,
        )
        for p in products
    ]

