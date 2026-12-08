from tests.conftest import auth_headers


def test_category_crud_and_permissions(client, admin_user, regular_user):
    # Regular user cannot create category
    forbidden = client.post(
        "/api/categories",
        json={"name": "Electronics", "description": "Devices"},
        headers=auth_headers(regular_user),
    )
    assert forbidden.status_code == 403

    # Admin creates categories
    c1 = client.post(
        "/api/categories",
        json={"name": "Electronics", "description": "Devices"},
        headers=auth_headers(admin_user),
    )
    assert c1.status_code == 201
    c1_id = c1.json()["id"]

    # Duplicate category name rejected
    dup = client.post(
        "/api/categories",
        json={"name": "electronics"},
        headers=auth_headers(admin_user),
    )
    assert dup.status_code == 409

    # Create second category
    c2 = client.post(
        "/api/categories",
        json={"name": "Accessories", "description": "Cables and cases"},
        headers=auth_headers(admin_user),
    )
    assert c2.status_code == 201
    c2_id = c2.json()["id"]

    # Add product to c1
    p = client.post(
        "/api/products",
        json={
            "name": "Laptop",
            "sku": "LAP-001",
            "category_id": c1_id,
            "price": "999.99",
            "stock_quantity": 5,
        },
        headers=auth_headers(admin_user),
    )
    assert p.status_code == 201

    # List categories shows product_count
    listed = client.get("/api/categories", headers=auth_headers(regular_user))
    assert listed.status_code == 200
    assert listed.json()["total"] == 2
    counts = {item["id"]: item["product_count"] for item in listed.json()["items"]}
    assert counts[c1_id] == 1
    assert counts[c2_id] == 0

    # Update category
    upd = client.patch(
        f"/api/categories/{c1_id}",
        json={"name": "Consumer Electronics"},
        headers=auth_headers(admin_user),
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Consumer Electronics"

    # Cannot delete category with products without reassignment
    del_blocked = client.delete(
        f"/api/categories/{c1_id}",
        headers=auth_headers(admin_user),
    )
    assert del_blocked.status_code == 409

    # Delete with reassignment moves products to c2
    del_ok = client.delete(
        f"/api/categories/{c1_id}?reassign_to_category_id={c2_id}",
        headers=auth_headers(admin_user),
    )
    assert del_ok.status_code == 200

    c2_detail = client.get(f"/api/categories/{c2_id}", headers=auth_headers(admin_user))
    assert c2_detail.json()["product_count"] == 1

