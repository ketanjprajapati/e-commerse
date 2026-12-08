from tests.conftest import auth_headers


def test_customer_crud_and_idor_protection(client, admin_user, regular_user, second_user):
    # User 1 creates a customer
    res = client.post(
        "/api/customers",
        json={
            "name": "Jane Doe",
            "email": "jane@customer.com",
            "phone": "555-0100",
            "address": "123 Main St",
            "city": "Austin",
            "state": "TX",
            "postal_code": "78701",
        },
        headers=auth_headers(regular_user),
    )
    assert res.status_code == 201
    customer_id = res.json()["id"]

    # Duplicate email returns 409
    dup = client.post(
        "/api/customers",
        json={"name": "Jane 2", "email": "jane@customer.com"},
        headers=auth_headers(regular_user),
    )
    assert dup.status_code == 409

    # User 2 cannot read, update, or delete User 1's customer (IDOR protection)
    assert client.get(f"/api/customers/{customer_id}", headers=auth_headers(second_user)).status_code == 403
    assert (
        client.patch(
            f"/api/customers/{customer_id}",
            json={"name": "Hacked"},
            headers=auth_headers(second_user),
        ).status_code
        == 403
    )
    assert client.delete(f"/api/customers/{customer_id}", headers=auth_headers(second_user)).status_code == 403

    # User 2's list does not contain User 1's customer
    u2_list = client.get("/api/customers", headers=auth_headers(second_user))
    assert u2_list.json()["total"] == 0

    # Admin can see all customers
    admin_list = client.get("/api/customers?search=Jane&sort_by=name&sort_order=asc", headers=auth_headers(admin_user))
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 1

    # User 1 can update and delete their own customer (when no orders exist)
    upd = client.put(
        f"/api/customers/{customer_id}",
        json={"name": "Jane Updated", "email": "jane@customer.com", "city": "Dallas"},
        headers=auth_headers(regular_user),
    )
    assert upd.status_code == 200
    assert upd.json()["city"] == "Dallas"

    deleted = client.delete(f"/api/customers/{customer_id}", headers=auth_headers(regular_user))
    assert deleted.status_code == 200

