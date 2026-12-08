from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.dependencies.permissions import require_role
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.user import UserResponse, UserRoleUpdate, UserStatusUpdate
from app.services import user_service

router = APIRouter(
    prefix="/users",
    tags=["Users"],
    dependencies=[Depends(require_role("admin"))],
)


@router.get("", response_model=PaginatedResponse[UserResponse], summary="List all users (Admin only)")
def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=150),
    role: str | None = Query(None, pattern="^(admin|user)$"),
    is_active: bool | None = None,
    db: Session = Depends(get_db),
):
    return user_service.list_users(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        is_active=is_active,
    )


@router.get("/{user_id}", response_model=UserResponse, summary="Get user details (Admin only)")
def get_user(user_id: int, db: Session = Depends(get_db)):
    return user_service.get_user_by_id(db, user_id)


@router.patch("/{user_id}/status", response_model=UserResponse, summary="Activate or deactivate a user (Admin only)")
def update_user_status(
    user_id: int,
    data: UserStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return user_service.update_user_status(db, user_id, data.is_active, actor_id=admin.id)


@router.patch("/{user_id}/role", response_model=UserResponse, summary="Update a user's role (Admin only)")
def update_user_role(
    user_id: int,
    data: UserRoleUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return user_service.update_user_role(db, user_id, data.role, actor_id=admin.id)

