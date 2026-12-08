from decimal import Decimal
from tests.conftest import auth_headers


def _setup_catalog_and_customer(client, admin_user, owner_user):
    p1 = client.post(
        "/api/products",
        json={"name": "Widget A", "sku": "WID-A", "price": "50.00", "stock_quantity": 10},
        headers=auth_headers(admin_user),
    ).json()
    p2 = client.post(
        "/api/products",
        json={"name": "Widget B", "sku": "WID-B", "price": "25.50", "stock_quantity": 4},
        headers=auth_headers(admin_user),
    ).json()
    cust = client.post(
        "/api/customers",
        json={"name": "Order Customer", "email": "ordercust@test.com"},
        headers=auth_headers(owner_user),
    ).json()
    return p1, p2, cust


def test_order_totals_price_snapshot_stock_and_cancellation(client, admin_user, regular_user, second_user):
    p1, p2, cust = _setup_catalog_and_customer(client, admin_user, regular_user)

    # Insufficient stock fails atomically without deducting p1
    fail_res = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [
                {"product_id": p1["id"], "quantity": 2},
                {"product_id": p2["id"], "quantity": 99},
            ],
        },
        headers=auth_headers(regular_user),
    )
    assert fail_res.status_code == 400
    assert client.get(f"/api/products/{p1['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 10

    # Create valid multi-product order with tax_rate and discount
    # subtotal = 2*50.00 + 2*25.50 = 151.00
    # tax (10%) = 15.10, discount = 10.00 -> total = 156.10
    order_res = client.post(
        "/api/orders",
        json={
            "customer_id": cust["id"],
            "items": [
                {"product_id": p1["id"], "quantity": 2},
                {"product_id": p2["id"], "quantity": 2},
            ],
            "tax_rate": "0.10",
            "discount": "10.00",
            "payment_status": "paid",
        },
        headers=auth_headers(regular_user),
    )
    assert order_res.status_code == 201
    order = order_res.json()
    assert Decimal(order["subtotal"]) == Decimal("151.00")
    assert Decimal(order["tax"]) == Decimal("15.10")
    assert Decimal(order["discount"]) == Decimal("10.00")
    assert Decimal(order["total_amount"]) == Decimal("156.10")
    assert order["order_number"].startswith("ORD-")

    # Stock deducted
    assert client.get(f"/api/products/{p1['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 8
    assert client.get(f"/api/products/{p2['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 2

    # Price change on product does NOT mutate historical order item price
    client.patch(
        f"/api/products/{p1['id']}",
        json={"price": "999.00"},
        headers=auth_headers(admin_user),
    )
    fetched_order = client.get(f"/api/orders/{order['id']}", headers=auth_headers(regular_user)).json()
    p1_item = next(i for i in fetched_order["items"] if i["product_id"] == p1["id"])
    assert Decimal(p1_item["unit_price"]) == Decimal("50.00")

    # IDOR: second_user cannot view or cancel regular_user's order
    assert client.get(f"/api/orders/{order['id']}", headers=auth_headers(second_user)).status_code == 403
    assert client.post(f"/api/orders/{order['id']}/cancel", headers=auth_headers(second_user)).status_code == 403

    # Cancel order restores stock once and sets payment_status=refunded
    cancel_res = client.post(
        f"/api/orders/{order['id']}/cancel",
        json={"reason": "Customer requested"},
        headers=auth_headers(regular_user),
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"
    assert cancel_res.json()["payment_status"] == "refunded"
    assert cancel_res.json()["stock_restored"] is True
    assert client.get(f"/api/products/{p1['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 10
    assert client.get(f"/api/products/{p2['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 4

    # Duplicate cancel rejected without restoring stock again
    double_cancel = client.post(
        f"/api/orders/{order['id']}/cancel",
        headers=auth_headers(regular_user),
    )
    assert double_cancel.status_code == 400
    assert client.get(f"/api/products/{p1['id']}", headers=auth_headers(admin_user)).json()["stock_quantity"] == 10


def test_order_status_workflow_and_non_cancellable_shipped(client, admin_user, regular_user):
    p1, _p2, cust = _setup_catalog_and_customer(client, admin_user, regular_user)
    order = client.post(
        "/api/orders",
        json={"customer_id": cust["id"], "items": [{"product_id": p1["id"], "quantity": 1}]},
        headers=auth_headers(regular_user),
    ).json()

    # Non-admin cannot change fulfillment status
    assert (
        client.patch(
            f"/api/orders/{order['id']}/status",
            json={"status": "confirmed"},
            headers=auth_headers(regular_user),
        ).status_code
        == 403
    )

    # Invalid transition pending -> delivered rejected
    assert (
        client.patch(
            f"/api/orders/{order['id']}/status",
            json={"status": "delivered"},
            headers=auth_headers(admin_user),
        ).status_code
        == 400
    )

    # Valid flow: pending -> confirmed -> processing -> shipped -> delivered
    for st in ("confirmed", "processing", "shipped"):
        res = client.patch(
            f"/api/orders/{order['id']}/status",
            json={"status": st},
            headers=auth_headers(admin_user),
        )
        assert res.status_code == 200
        assert res.json()["status"] == st

    # Shipped order cannot be cancelled
    assert (
        client.post(f"/api/orders/{order['id']}/cancel", headers=auth_headers(admin_user)).status_code
        == 400
    )

    delivered = client.patch(
        f"/api/orders/{order['id']}/status",
        json={"status": "delivered", "payment_status": "paid"},
        headers=auth_headers(admin_user),
    )
    assert delivered.status_code == 200
    assert delivered.json()["status"] == "delivered"
    assert delivered.json()["payment_status"] == "paid"

