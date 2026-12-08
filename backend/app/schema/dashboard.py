from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict


class DashboardSummaryResponse(BaseModel):
    total_customers: int
    total_products: int
    active_products: int
    low_stock_products: int
    total_orders: int
    pending_orders: int
    total_revenue: Decimal
    revenue_rule: str


class RecentOrderResponse(BaseModel):
    id: int
    order_number: str
    customer_id: int
    customer_name: str
    total_amount: Decimal
    status: str
    payment_status: str
    created_at: datetime


class SalesChartPoint(BaseModel):
    date: date
    orders_count: int
    revenue: Decimal


class OrderStatusStat(BaseModel):
    status: str
    count: int
    total_amount: Decimal


class OrderStatisticsResponse(BaseModel):
    by_status: list[OrderStatusStat]
    by_payment_status: list[OrderStatusStat]


class LowStockProductResponse(BaseModel):
    id: int
    name: str
    sku: str
    stock_quantity: int
    price: Decimal
    category_name: str | None = None

    model_config = ConfigDict(from_attributes=True)

