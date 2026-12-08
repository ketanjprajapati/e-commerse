from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schema.common import MessageResponse, PaginatedResponse
from app.schema.customer import CustomerCreate, CustomerResponse, CustomerUpdate
from app.schema.order import OrderResponse
from app.services import customer_service

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.post(
    "",
    response_model=CustomerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a customer record",
)
def create_customer(
    data: CustomerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return customer_service.create_customer(db, current_user, data)


@router.get("", response_model=PaginatedResponse[CustomerResponse], summary="List customers with search and pagination")
def list_customers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=150),
    city: str | None = Query(None, max_length=100),
    sort_by: str = Query("created_at", pattern="^(name|email|city|created_at|id)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return customer_service.list_customers(
        db=db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        city=city,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{customer_id}", response_model=CustomerResponse, summary="Get customer details")
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return customer_service.get_customer(db, current_user, customer_id)


@router.get(
    "/{customer_id}/orders",
    response_model=PaginatedResponse[OrderResponse],
    summary="List orders for a specific customer",
)
def get_customer_orders(
    customer_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return customer_service.get_customer_orders(
        db=db,
        current_user=current_user,
        customer_id=customer_id,
        page=page,
        page_size=page_size,
    )


@router.put("/{customer_id}", response_model=CustomerResponse, summary="Update customer record")
@router.patch("/{customer_id}", response_model=CustomerResponse, summary="Partially update customer record")
def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return customer_service.update_customer(db, current_user, customer_id, data)


@router.delete("/{customer_id}", response_model=MessageResponse, summary="Delete a customer record")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer_service.delete_customer(db, current_user, customer_id)
    return {"message": "Customer deleted"}
