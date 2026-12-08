from app.core.config import settings
from app.core.security import hash_password
from app.models.user import User
from tests.conftest import auth_headers


def test_register_and_login_success(client):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Shopper",
            "email": "Alice@Example.com",
            "password": "StrongPassword123",
            "role": "admin",  # Attempted privilege escalation must be ignored
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["email"] == "alice@example.com"
    assert body["user"]["role"] == "user"
    assert "hashed_password" not in body["user"]
    assert "password_hash" not in body["user"]

    login_res = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "StrongPassword123"},
    )
    assert login_res.status_code == 200
    token_data = login_res.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["access_token"]

    me_res = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "alice@example.com"
    assert "hashed_password" not in me_res.json()


def test_register_duplicate_email_returns_409(client, regular_user):
    res = client.post(
        "/api/auth/register",
        json={
            "name": "Duplicate",
            "email": regular_user.email,
            "password": "Password123!",
        },
    )
    assert res.status_code == 409


def test_login_invalid_and_inactive_user(client, db_session):
    inactive = User(
        name="Inactive",
        email="inactive@test.com",
        hashed_password=hash_password("Password123!"),
        role="user",
        is_active=False,
    )
    db_session.add(inactive)
    db_session.commit()

    bad = client.post(
        "/api/auth/login",
        json={"email": "inactive@test.com", "password": "wrong"},
    )
    assert bad.status_code == 401

    disabled = client.post(
        "/api/auth/login",
        json={"email": "inactive@test.com", "password": "Password123!"},
    )
    assert disabled.status_code == 403


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
        == 401
    )


def test_auth_rate_limiting(client, monkeypatch):
    monkeypatch.setattr(settings, "AUTH_RATE_LIMIT_MAX_REQUESTS", 3)
    for _ in range(3):
        res = client.post(
            "/api/auth/login",
            json={"email": "nobody@test.com", "password": "wrong"},
        )
        assert res.status_code == 401

    blocked = client.post(
        "/api/auth/login",
        json={"email": "nobody@test.com", "password": "wrong"},
    )
    assert blocked.status_code == 429


def test_logout_endpoint(client, regular_user):
    res = client.post("/api/auth/logout", headers=auth_headers(regular_user))
    assert res.status_code == 200

