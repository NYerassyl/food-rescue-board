from datetime import datetime, time, timedelta, timezone

from fastapi.testclient import TestClient

from app.services.organization_service import is_open


def offer_payload(deadline: str, **changes) -> dict:
    return {
        "title": "Plov",
        "description": "Demo plov for price checks.",
        "category": "Meal",
        "pickup_location": "Main Canteen",
        "total_portions": 5,
        "original_price": 2000,
        "price": 500,
        "pickup_deadline": deadline,
        **changes,
    }


def test_discount_and_free_food(client: TestClient, auth_factory, future_deadline: str) -> None:
    host = auth_factory("price@example.com", "Price Host", role="organization")

    sale = client.post("/api/offers", headers=host["headers"], json=offer_payload(future_deadline))
    assert sale.status_code == 201
    assert sale.json()["discount_percent"] == 75

    free = client.post(
        "/api/offers", headers=host["headers"], json=offer_payload(future_deadline, price=0)
    )
    assert free.json()["price"] == 0
    assert free.json()["discount_percent"] == 100


def test_invalid_price_and_preparation_time_rejected(
    client: TestClient, auth_factory, future_deadline: str
) -> None:
    host = auth_factory("bad_price@example.com", "Price Host", role="organization")
    tomorrow = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

    def create(**changes) -> int:
        payload = offer_payload(future_deadline, **changes)
        return client.post("/api/offers", headers=host["headers"], json=payload).status_code

    assert create(price=-1) == 422
    assert create(price=2500) == 400
    assert create(prepared_at=tomorrow) == 400

    offer = client.post(
        "/api/offers", headers=host["headers"], json=offer_payload(future_deadline)
    ).json()
    raised = client.patch(
        f"/api/offers/{offer['id']}", headers=host["headers"], json={"price": 2500}
    )
    assert raised.status_code == 400
    assert client.get(f"/api/offers/{offer['id']}").json()["price"] == 500


def test_reservation_keeps_its_price(client: TestClient, auth_factory, future_deadline: str) -> None:
    host = auth_factory("keep@example.com", "Keep Host", role="organization")
    customer = auth_factory("keep_customer@example.com", "Keep Customer")
    offer = client.post(
        "/api/offers", headers=host["headers"], json=offer_payload(future_deadline)
    ).json()
    reserved = client.post(
        f"/api/offers/{offer['id']}/reservations",
        headers=customer["headers"],
        json={"portions": 2},
    ).json()
    assert reserved["total_price"] == 1000

    client.patch(f"/api/offers/{offer['id']}", headers=host["headers"], json={"price": 900})
    mine = client.get("/api/reservations/my", headers=customer["headers"]).json()
    assert mine[0]["total_price"] == 1000


def test_organization_pages_and_hours(
    client: TestClient, auth_factory, future_deadline: str
) -> None:
    first = auth_factory("org_one@example.com", "Org One", role="organization")
    second = auth_factory("org_two@example.com", "Org Two", role="organization")
    customer = auth_factory("org_customer@example.com", "Org Customer")
    client.post("/api/offers", headers=first["headers"], json=offer_payload(future_deadline))
    client.post("/api/offers", headers=second["headers"], json=offer_payload(future_deadline))

    listed = client.get("/api/organizations").json()
    assert [item["name"] for item in listed] == ["Org One", "Org Two"]
    assert "email" not in listed[0]

    first_id = first["user"]["id"]
    offers = client.get(f"/api/offers?owner_id={first_id}").json()
    assert [item["owner_id"] for item in offers] == [first_id]
    assert client.get(f"/api/organizations/{customer['user']['id']}").status_code == 404

    hours = {"opens_at": "09:00", "closes_at": "21:00"}
    saved = client.put("/api/organizations/me/hours", headers=first["headers"], json=hours)
    assert saved.status_code == 200
    assert saved.json()["opens_at"] == "09:00:00"
    denied = client.put("/api/organizations/me/hours", headers=customer["headers"], json=hours)
    assert denied.status_code == 403


def test_open_now_including_after_midnight() -> None:
    assert is_open(time(9), time(21), time(12)) is True
    assert is_open(time(9), time(21), time(21)) is False
    assert is_open(time(18), time(2), time(1)) is True
    assert is_open(time(18), time(2), time(12)) is False
    assert is_open(None, None) is None
