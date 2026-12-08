from decimal import Decimal
from tests.conftest import auth_headers


def test_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"
    assert res.json()["database"] == "connected"
    assert "X-Request-ID" in res.headers


def test_dashboard_reports_and_revenue_rule(client, admin_user, regular_user):
    # Non-admin denied
    assert client.get("/api/dashboard/summary", headers=auth_headers(regular_user)).status_code == 403

    prod = client.post(
        "/api/products",
        json={"name": "Monitor", "sku": "MON-1", "price": "200.00", "stock_quantity": 5},
        headers=auth_headers(admin_user),
    ).json()
    cust = client.post(
        "/api/customers",
        json={"name": "Corp", "email": "corp@test.com"},
        headers=auth_headers(admin_user),
    ).json()

    # Paid order -> counts toward revenue
    client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [{"product_id": prod["id"], "quantity": 1}],
            "payment_status": "paid",
        },
        headers=auth_headers(admin_user),
    )

    # Unpaid pending order -> does NOT count toward revenue
    client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [{"product_id": prod["id"], "quantity": 1}],
            "payment_status": "unpaid",
        },
        headers=auth_headers(admin_user),
    )

    summary = client.get("/api/dashboard/summary", headers=auth_headers(admin_user))
    assert summary.status_code == 200
    data = summary.json()
    assert data["total_customers"] == 1
    assert data["total_products"] == 1
    assert data["total_orders"] == 2
    assert data["pending_orders"] == 2
    assert data["low_stock_products"] == 1  # stock went 5 -> 3 <= threshold
    assert Decimal(data["total_revenue"]) == Decimal("200.00")

    recent = client.get("/api/dashboard/recent-orders", headers=auth_headers(admin_user))
    assert recent.status_code == 200
    assert len(recent.json()) == 2

    chart = client.get("/api/dashboard/sales-chart", headers=auth_headers(admin_user))
    assert chart.status_code == 200
    assert len(chart.json()) >= 1

    stats = client.get("/api/dashboard/order-statistics", headers=auth_headers(admin_user))
    assert stats.status_code == 200
    assert len(stats.json()["by_status"]) >= 1

    low_stock = client.get("/api/dashboard/low-stock", headers=auth_headers(admin_user))
    assert low_stock.status_code == 200
    assert len(low_stock.json()) == 1


def test_admin_users_management(client, admin_user, regular_user):
    # Non-admin denied
    assert client.get("/api/users", headers=auth_headers(regular_user)).status_code == 403

    res = client.get("/api/users", headers=auth_headers(admin_user))
    assert res.status_code == 200
    assert res.json()["total"] == 2
    for u in res.json()["items"]:
        assert "hashed_password" not in u

    # Self deactivation / demotion blocked
    assert (
        client.patch(
            f"/api/users/{admin_user.id}/status",
            json={"is_active": False},
            headers=auth_headers(admin_user),
        ).status_code
        == 400
    )
    assert (
        client.patch(
            f"/api/users/{admin_user.id}/role",
            json={"role": "user"},
            headers=auth_headers(admin_user),
        ).status_code
        == 400
    )

    # Admin updates regular user's status & role
    status_res = client.patch(
        f"/api/users/{regular_user.id}/status",
        json={"is_active": False},
        headers=auth_headers(admin_user),
    )
    assert status_res.status_code == 200
    assert status_res.json()["is_active"] is False

    role_res = client.patch(
        f"/api/users/{regular_user.id}/role",
        json={"role": "admin"},
        headers=auth_headers(admin_user),
    )
    assert role_res.status_code == 200
    assert role_res.json()["role"] == "admin"

