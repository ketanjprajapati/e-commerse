from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.permissions import require_role
from app.schema.dashboard import (
    DashboardSummaryResponse,
    LowStockProductResponse,
    OrderStatisticsResponse,
    RecentOrderResponse,
    SalesChartPoint,
)
from app.services import dashboard_service

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard & Reports"],
    dependencies=[Depends(require_role("admin"))],
)


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse,
    summary="Get KPI summary metrics (Admin only). Revenue sums non-cancelled orders that are paid or delivered.",
)
def get_summary(
    date_from: date | None = None,
    date_to: date | None = None,
    db: Session = Depends(get_db),
):
    return dashboard_service.get_dashboard_summary(db, date_from=date_from, date_to=date_to)


@router.get(
    "/recent-orders",
    response_model=list[RecentOrderResponse],
    summary="Get recent orders (Admin only)",
)
def get_recent_orders(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_recent_orders(db, limit=limit)


@router.get(
    "/sales-chart",
    response_model=list[SalesChartPoint],
    summary="Get daily sales and order volume series over a date range (Admin only)",
)
def get_sales_chart(
    date_from: date | None = None,
    date_to: date | None = None,
    db: Session = Depends(get_db),
):
    return dashboard_service.get_sales_chart(db, date_from=date_from, date_to=date_to)


@router.get(
    "/order-statistics",
    response_model=OrderStatisticsResponse,
    summary="Get order counts and totals grouped by status and payment status (Admin only)",
)
def get_order_statistics(
    date_from: date | None = None,
    date_to: date | None = None,
    db: Session = Depends(get_db),
):
    return dashboard_service.get_order_statistics(db, date_from=date_from, date_to=date_to)


@router.get(
    "/low-stock",
    response_model=list[LowStockProductResponse],
    summary="Get active products at or below the low-stock threshold (Admin only)",
)
def get_low_stock(
    threshold: int | None = Query(None, ge=0),
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_low_stock_products(db, threshold=threshold, limit=limit)

