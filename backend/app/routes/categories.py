from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.dependencies.permissions import require_role
from app.models.user import User
from app.schema.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.schema.common import MessageResponse, PaginatedResponse
from app.services import category_service

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.post(
    "",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new category (Admin only)",
)
def create_category(
    data: CategoryCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return category_service.create_category(db, data)


@router.get("", response_model=PaginatedResponse[CategoryResponse], summary="List categories with product counts")
def list_categories(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=120),
    is_active: bool | None = None,
    sort_by: str = Query("created_at", pattern="^(name|created_at|id)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return category_service.list_categories(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        is_active=is_active,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{category_id}", response_model=CategoryResponse, summary="Get a category by ID")
def get_category(
    category_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return category_service.get_category(db, category_id)


@router.put("/{category_id}", response_model=CategoryResponse, summary="Replace/update a category (Admin only)")
@router.patch("/{category_id}", response_model=CategoryResponse, summary="Update a category (Admin only)")
def update_category(
    category_id: int,
    data: CategoryUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    return category_service.update_category(db, category_id, data)


@router.delete("/{category_id}", response_model=MessageResponse, summary="Delete a category (Admin only)")
def delete_category(
    category_id: int,
    reassign_to_category_id: int | None = Query(None, gt=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_role("admin")),
):
    category_service.delete_category(db, category_id, reassign_to_category_id=reassign_to_category_id)
    return {"message": "Category deleted"}

