from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schema.auth import LoginRequest, RegisterRequest


def register_user(db: Session, data: RegisterRequest) -> User:
    normalized_email = data.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing:
        raise AppException("Email already registered", status_code=409, code="EMAIL_EXISTS")

    user = User(
        name=data.name.strip(),
        email=normalized_email,
        hashed_password=hash_password(data.password),
        role="user",  # Never allow public registration to assign admin roles
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, data: LoginRequest) -> str:
    normalized_email = data.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))

    if not user or not verify_password(data.password, user.hashed_password):
        raise AppException("Invalid email or password", status_code=401, code="INVALID_CREDENTIALS")

    if not user.is_active:
        raise AppException("Account is inactive", status_code=403, code="INACTIVE_ACCOUNT")

    return create_access_token(user.id, user.role)

