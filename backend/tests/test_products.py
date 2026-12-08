from tests.conftest import auth_headers


def test_product_crud_filtering_and_soft_delete(client, admin_user, regular_user):
    cat = client.post(
        "/api/categories",
        json={"name": "Hardware"},
        headers=auth_headers(admin_user),
    ).json()

    # Non-admin cannot create product
    assert (
        client.post(
            "/api/products",
            json={"name": "Mouse", "sku": "MOU-1", "price": "25.00", "stock_quantity": 10},
            headers=auth_headers(regular_user),
        ).status_code
        == 403
    )

    p1 = client.post(
        "/api/products",
        json={
            "name": "Mechanical Keyboard",
            "sku": "KEY-100",
            "category_id": cat["id"],
            "price": "120.00",
            "stock_quantity": 5,
            "image_url": "https://example.com/kb.png",
        },
        headers=auth_headers(admin_user),
    )
    assert p1.status_code == 201
    p1_id = p1.json()["id"]

    # Duplicate SKU rejected
    assert (
        client.post(
            "/api/products",
            json={"name": "Other", "sku": "key-100", "price": "10.00", "stock_quantity": 1},
            headers=auth_headers(admin_user),
        ).status_code
        == 409
    )

    # Zero-stock product
    p2 = client.post(
        "/api/products",
        json={
            "name": "USB Hub",
            "sku": "USB-200",
            "category_id": cat["id"],
            "price": "40.00",
            "stock_quantity": 0,
        },
        headers=auth_headers(admin_user),
    )
    assert p2.status_code == 201
    p2_id = p2.json()["id"]

    # Filters
    low = client.get("/api/products?stock_status=low_stock", headers=auth_headers(regular_user))
    assert low.status_code == 200
    assert [x["id"] for x in low.json()["items"]] == [p1_id]

    oos = client.get("/api/products?stock_status=out_of_stock", headers=auth_headers(regular_user))
    assert [x["id"] for x in oos.json()["items"]] == [p2_id]

    price_filtered = client.get(
        f"/api/products?category_id={cat['id']}&min_price=50&max_price=150",
        headers=auth_headers(regular_user),
    )
    assert [x["id"] for x in price_filtered.json()["items"]] == [p1_id]

    # Hard delete unreferenced product p2
    del_p2 = client.delete(f"/api/products/{p2_id}", headers=auth_headers(admin_user))
    assert del_p2.status_code == 200
    assert del_p2.json()["soft_deleted"] is False

    # Create customer & order referencing p1, then delete p1 -> soft deleted
    cust = client.post(
        "/api/customers",
        json={"name": "Buyer", "email": "buyer@test.com"},
        headers=auth_headers(admin_user),
    ).json()
    ord_res = client.post(
        "/api/orders",
        json={"customer_id": cust["id"], "items": [{"product_id": p1_id, "quantity": 1}]},
        headers=auth_headers(admin_user),
    )
    assert ord_res.status_code == 201

    del_p1 = client.delete(f"/api/products/{p1_id}", headers=auth_headers(admin_user))
    assert del_p1.status_code == 200
    assert del_p1.json()["soft_deleted"] is True

    p1_after = client.get(f"/api/products/{p1_id}", headers=auth_headers(admin_user))
    assert p1_after.status_code == 200
    assert p1_after.json()["is_active"] is False

