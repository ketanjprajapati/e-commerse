from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.rate_limit import limit_auth_requests
from app.db.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schema.auth import LoginRequest, RegisterRequest, TokenResponse, UserMeResponse
from app.schema.common import MessageResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


class RegisterResponse(BaseModel):
    message: str
    user: UserMeResponse


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_auth_requests)],
    summary="Register a new standard user account",
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    user = auth_service.register_user(db, data)
    return {
        "message": "Registration successful",
        "user": UserMeResponse.model_validate(user),
    }


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(limit_auth_requests)],
    summary="Authenticate user and issue a JWT access token",
)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    token = auth_service.authenticate_user(db, data)
    return {
        "access_token": token,
        "token_type": "bearer",
    }


@router.get(
    "/me",
    response_model=UserMeResponse,
    summary="Get the currently authenticated user profile",
)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Stateless logout acknowledgment",
)
def logout(current_user: User = Depends(get_current_user)):
    return {"message": f"User {current_user.email} logged out"}
