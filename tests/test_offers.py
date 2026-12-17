from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient


def test_offer_crud_lifecycle(client: TestClient, auth_factory, future_deadline: str) -> None:
    host = auth_factory("host@example.com", "Host User", role="organization")

    created = client.post(
        "/api/offers",
        headers=host["headers"],
        json={
            "title": "Evening Pasta Boxes",
            "description": "Sealed vegetarian pasta trays from campus canteen.",
            "category": "Meal",
            "pickup_location": "Canteen Counter 2",
            "total_portions": 6,
            "original_price": 2000,
            "price": 800,
            "pickup_deadline": future_deadline,
        },
    )
    assert created.status_code == 201
    offer = created.json()
    assert offer["owner_id"] == host["user"]["id"]
    assert offer["total_portions"] == 6
    assert offer["available_portions"] == 6
    assert offer["is_expired"] is False

    listed = client.get("/api/offers")
    assert listed.status_code == 200
    assert any(item["id"] == offer["id"] for item in listed.json())

    updated = client.patch(
        f"/api/offers/{offer['id']}",
        headers=host["headers"],
        json={"title": "Updated Pasta Boxes", "total_portions": 8},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated Pasta Boxes"
    assert updated.json()["total_portions"] == 8
    assert updated.json()["available_portions"] == 8

    deleted = client.delete(f"/api/offers/{offer['id']}", headers=host["headers"])
    assert deleted.status_code == 204

    after_delete = client.get(f"/api/offers/{offer['id']}")
    assert after_delete.status_code == 404


def test_another_user_unauthorized_modification_rejected(
    client: TestClient, auth_factory, future_deadline: str
) -> None:
    owner = auth_factory("owner@example.com", "Offer Owner", role="organization")
    intruder = auth_factory("intruder@example.com", "Other Customer")

    created = client.post(
        "/api/offers",
        headers=owner["headers"],
        json={
            "title": "Bakery Bagels",
            "description": "Fresh plain and sesame bagels in paper bags.",
            "category": "Bakery",
            "pickup_location": "Library Cafe",
            "total_portions": 5,
            "original_price": 2000,
            "price": 800,
            "pickup_deadline": future_deadline,
        },
    )
    offer_id = created.json()["id"]

    patch_resp = client.patch(
        f"/api/offers/{offer_id}",
        headers=intruder["headers"],
        json={"title": "Hijacked Title"},
    )
    assert patch_resp.status_code == 403

    delete_resp = client.delete(
        f"/api/offers/{offer_id}",
        headers=intruder["headers"],
    )
    assert delete_resp.status_code == 403

    res_list_resp = client.get(
        f"/api/offers/{offer_id}/reservations",
        headers=intruder["headers"],
    )
    assert res_list_resp.status_code == 403


def test_invalid_offer_input_rejected(client: TestClient, auth_factory, future_deadline: str) -> None:
    host = auth_factory("validator@example.com", "Validation Host", role="organization")

    zero_portions = client.post(
        "/api/offers",
        headers=host["headers"],
        json={
            "title": "Zero Portions",
            "description": "Invalid zero portion offer.",
            "category": "Meal",
            "pickup_location": "Main Hall",
            "total_portions": 0,
            "original_price": 2000,
            "price": 800,
            "pickup_deadline": future_deadline,
        },
    )
    assert zero_portions.status_code == 422

    fractional_portions = client.post(
        "/api/offers",
        headers=host["headers"],
        json={
            "title": "Fractional Portions",
            "description": "Invalid fractional portion offer.",
            "category": "Meal",
            "pickup_location": "Main Hall",
            "total_portions": 2.5,
            "original_price": 2000,
            "price": 800,
            "pickup_deadline": future_deadline,
        },
    )
    assert fractional_portions.status_code == 422

    past_deadline = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    expired_create = client.post(
        "/api/offers",
        headers=host["headers"],
        json={
            "title": "Past Offer",
            "description": "Cannot publish with a past deadline.",
            "category": "Snacks",
            "pickup_location": "Block C",
            "total_portions": 4,
            "original_price": 2000,
            "price": 800,
            "pickup_deadline": past_deadline,
        },
    )
    assert expired_create.status_code == 400


def test_role_rules_enforced_by_backend(
    client: TestClient, auth_factory, future_deadline: str
) -> None:
    host = auth_factory("role_host@example.com", "Role Host", role="organization")
    other_org = auth_factory("role_org@example.com", "Other Org", role="organization")
    customer = auth_factory("role_customer@example.com", "Role Customer")
    payload = {
        "title": "Role Check Soup",
        "description": "Demo soup used to check account roles.",
        "category": "Meal",
        "pickup_location": "Main Canteen",
        "total_portions": 3,
        "original_price": 2000,
        "price": 800,
        "pickup_deadline": future_deadline,
    }

    assert client.post("/api/offers", headers=customer["headers"], json=payload).status_code == 403

    offer = client.post("/api/offers", headers=host["headers"], json=payload).json()
    reserve = client.post(
        f"/api/offers/{offer['id']}/reservations",
        headers=other_org["headers"],
        json={"portions": 1},
    )
    assert reserve.status_code == 403

    bad_role = client.post(
        "/api/auth/register",
        json={
            "email": "role_admin@example.com",
            "full_name": "Not Allowed",
            "password": "StrongPass123!",
            "role": "admin",
        },
    )
    assert bad_role.status_code == 422


def test_offer_picture_is_limited_to_prepared_images(
    client: TestClient, auth_factory, future_deadline: str
) -> None:
    host = auth_factory("picture_host@example.com", "Picture Host", role="organization")
    payload = {
        "title": "Picture Check",
        "description": "Demo offer with a prepared picture.",
        "category": "Meal",
        "pickup_location": "Main Canteen",
        "total_portions": 2,
        "original_price": 2000,
        "price": 800,
        "pickup_deadline": future_deadline,
    }

    unknown = client.post(
        "/api/offers",
        headers=host["headers"],
        json={**payload, "image_key": "../secret"},
    )
    assert unknown.status_code == 422

    created = client.post(
        "/api/offers", headers=host["headers"], json={**payload, "image_key": "plov"}
    ).json()
    assert created["image_key"] == "plov"

    cleared = client.patch(
        f"/api/offers/{created['id']}", headers=host["headers"], json={"image_key": None}
    )
    assert cleared.status_code == 200
    assert cleared.json()["image_key"] is None
