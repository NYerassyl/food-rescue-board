import base64
import binascii

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.offer import Offer
from app.models.photo import Photo

MAX_PHOTO_BYTES = 1_500_000


def decode_photo(encoded: str) -> bytes:
    """The browser sends a resized JPEG as base64 text inside the JSON body."""
    try:
        data = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        data = b""
    # JPEG files start and end with fixed bytes; the file name is never trusted.
    if not (data.startswith(b"\xff\xd8\xff") and data.endswith(b"\xff\xd9")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The photo must be a JPEG image",
        )
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The photo is too large",
        )
    return data


def set_photo(db: Session, offer: Offer, data: bytes | None) -> None:
    """Replace the uploaded photo, or remove it when data is None. The caller commits."""
    old = db.get(Photo, offer.photo_id) if offer.photo_id else None
    offer.photo_id = None
    if data is not None:
        photo = Photo(data=data)
        db.add(photo)
        db.flush()
        offer.photo_id = photo.id
        offer.image_key = None
    if old is not None:
        db.flush()
        db.delete(old)


def get_photo(db: Session, photo_id: int) -> bytes:
    photo = db.get(Photo, photo_id)
    if photo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return photo.data
