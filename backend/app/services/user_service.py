from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.models.user import User
from app.schema.common import PaginatedResponse
from app.schema.user import UserResponse


def list_users(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    role: str | None = None,
    is_active: bool | None = None,
) -> PaginatedResponse[UserResponse]:
    stmt = select(User)
    count_stmt = select(func.count(User.id))

    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(User.name.ilike(term), User.email.ilike(term)))
    if role:
        filters.append(User.role == role)
    if is_active is not None:
        filters.append(User.is_active == is_active)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    offset = (page - 1) * page_size
    users = db.scalars(stmt.order_by(User.created_at.desc(), User.id.desc()).offset(offset).limit(page_size)).all()

    return PaginatedResponse.create(
        items=[UserResponse.model_validate(u) for u in users],
        page=page,
        page_size=page_size,
        total=total,
    )


def get_user_by_id(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if not user:
        raise AppException("User not found", status_code=404, code="USER_NOT_FOUND")
    return user


def update_user_status(db: Session, user_id: int, is_active: bool, actor_id: int) -> User:
    user = get_user_by_id(db, user_id)
    if user.id == actor_id and not is_active:
        raise AppException("You cannot deactivate your own account", status_code=400, code="SELF_DEACTIVATE")
    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user


def update_user_role(db: Session, user_id: int, role: str, actor_id: int) -> User:
    user = get_user_by_id(db, user_id)
    if user.id == actor_id and role != "admin":
        raise AppException("You cannot remove your own admin role", status_code=400, code="SELF_DEMOTE")
    user.role = role
    db.commit()
    db.refresh(user)
    return user

