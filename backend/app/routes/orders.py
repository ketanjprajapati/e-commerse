from datetime import date
from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.dependencies.permissions import require_role
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.order import (
    OrderCancelRequest,
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
)
from app.services import order_service

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post(
    "",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an order with multiple items and atomic stock deduction",
)
def create_order(
    data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return order_service.create_order(db, current_user, data)


@router.get("", response_model=PaginatedResponse[OrderResponse], summary="List orders with filtering and pagination")
def list_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=150),
    status: str | None = Query(
        None, pattern="^(pending|confirmed|processing|shipped|delivered|cancelled)$"
    ),
    payment_status: str | None = Query(None, pattern="^(unpaid|paid|refunded|failed)$"),
    customer_id: int | None = Query(None, gt=0),
    date_from: date | None = None,
    date_to: date | None = None,
    sort_by: str = Query("created_at", pattern="^(created_at|total_amount|status|order_number|id)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return order_service.list_orders(
        db=db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        status=status,
        payment_status=payment_status,
        customer_id=customer_id,
        date_from=date_from,
        date_to=date_to,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{order_id}", response_model=OrderResponse, summary="Get order details with customer and items")
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return order_service.get_order(db, current_user, order_id)


@router.patch(
    "/{order_id}/status",
    response_model=OrderResponse,
    summary="Update order status and/or payment status (Admin only)",
)
def update_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return order_service.update_order_status(db, admin, order_id, data)


@router.post(
    "/{order_id}/cancel",
    response_model=OrderResponse,
    summary="Cancel an order and restore stock idempotently",
)
def cancel_order(
    order_id: int,
    data: OrderCancelRequest | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reason = data.reason if data else None
    return order_service.cancel_order(db, current_user, order_id, reason=reason)
