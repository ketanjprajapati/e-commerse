from decimal import Decimal
from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.dependencies.permissions import require_role
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.product import ProductCreate, ProductResponse, ProductUpdate
from app.services import product_service

router = APIRouter(prefix="/products", tags=["Products"])


class ProductDeleteResponse(BaseModel):
    message: str
    soft_deleted: bool


@router.post(
    "",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new product (Admin only)",
)
def create_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return product_service.create_product(db, data)


@router.get("", response_model=PaginatedResponse[ProductResponse], summary="List products with filters, sorting, and pagination")
def list_products(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=150),
    category_id: int | None = Query(None, gt=0),
    min_price: Decimal | None = Query(None, ge=0),
    max_price: Decimal | None = Query(None, ge=0),
    stock_status: str | None = Query(None, pattern="^(in_stock|low_stock|out_of_stock)$"),
    is_active: bool | None = None,
    sort_by: str = Query("created_at", pattern="^(name|price|stock_quantity|sku|created_at|id)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return product_service.list_products(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
        stock_status=stock_status,
        is_active=is_active,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{product_id}", response_model=ProductResponse, summary="Get product details by ID")
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return product_service.get_product(db, product_id)


@router.put("/{product_id}", response_model=ProductResponse, summary="Replace/update a product (Admin only)")
@router.patch("/{product_id}", response_model=ProductResponse, summary="Partially update a product (Admin only)")
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return product_service.update_product(db, product_id, data)


@router.delete("/{product_id}", response_model=ProductDeleteResponse, summary="Delete or soft-delete a product (Admin only)")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return product_service.delete_product(db, product_id)
