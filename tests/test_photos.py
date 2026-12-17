import base64

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Photo

JPEG = b"\xff\xd8\xff\xe0 demo image bytes \xff\xd9"


def encode(data: bytes) -> str:
    return base64.b64encode(data).decode()


def offer_payload(deadline: str, **changes) -> dict:
    return {
        "title": "Photo dish",
        "description": "Demo dish with an uploaded photo.",
        "category": "Meal",
        "pickup_location": "Main Canteen",
        "total_portions": 3,
        "original_price": 1000,
        "price": 400,
        "pickup_deadline": deadline,
        **changes,
    }


def test_upload_replace_and_remove_photo(
    client: TestClient, db_session: Session, auth_factory, future_deadline: str
) -> None:
    host = auth_factory("photo@example.com", "Photo Host", role="organization")
    other = auth_factory("photo_other@example.com", "Other Host", role="organization")

    def photo_count() -> int:
        return db_session.scalar(select(func.count(Photo.id)))

    offer = client.post(
        "/api/offers", headers=host["headers"], json=offer_payload(future_deadline, photo=encode(JPEG))
    ).json()
    shown = client.get(offer["photo_url"])
    assert shown.status_code == 200
    assert shown.headers["content-type"] == "image/jpeg"
    assert shown.content == JPEG

    url = f"/api/offers/{offer['id']}"
    changed = JPEG[:-2] + b"new\xff\xd9"
    denied = client.patch(url, headers=other["headers"], json={"photo": encode(changed)})
    assert denied.status_code == 403

    kept = client.patch(url, headers=host["headers"], json={"title": "Renamed dish"}).json()
    assert kept["photo_url"] == offer["photo_url"]

    replaced = client.patch(url, headers=host["headers"], json={"photo": encode(changed)}).json()
    assert client.get(replaced["photo_url"]).content == changed
    assert client.get(offer["photo_url"]).status_code == 404
    assert photo_count() == 1

    ready = client.patch(url, headers=host["headers"], json={"image_key": "plov"}).json()
    assert (ready["photo_url"], ready["image_key"]) == (None, "plov")
    assert photo_count() == 0

    client.patch(url, headers=host["headers"], json={"photo": encode(JPEG)})
    assert client.delete(url, headers=host["headers"]).status_code == 204
    assert photo_count() == 0


def test_wrong_photo_files_rejected(client: TestClient, auth_factory, future_deadline: str) -> None:
    host = auth_factory("bad_photo@example.com", "Photo Host", role="organization")
    too_large = JPEG[:-2] + b"0" * 1_500_000 + b"\xff\xd9"
    for photo in ("not base64!", encode(b"<script>alert(1)</script>"), encode(too_large)):
        response = client.post(
            "/api/offers", headers=host["headers"], json=offer_payload(future_deadline, photo=photo)
        )
        assert response.status_code == 400
    assert client.get("/api/offers").json() == []
