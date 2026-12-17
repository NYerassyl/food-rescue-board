from datetime import datetime, time, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.offer import Offer
from app.models.user import User
from app.schemas.organization import OpeningHours, OrganizationResponse, Picture

# All of Kazakhstan uses UTC+5.
LOCAL_TIMEZONE = timezone(timedelta(hours=5))


def is_open(opens_at: time | None, closes_at: time | None, now: time | None = None) -> bool | None:
    """None means the organization has not set its hours."""
    if opens_at is None or closes_at is None:
        return None
    now = now or datetime.now(LOCAL_TIMEZONE).time()
    if opens_at < closes_at:
        return opens_at <= now < closes_at
    # Works past midnight, for example 18:00-02:00.
    return now >= opens_at or now < closes_at


def _serialize(user: User, offers: list[Offer]) -> OrganizationResponse:
    return OrganizationResponse(
        id=user.id,
        name=user.full_name,
        opens_at=user.opens_at,
        closes_at=user.closes_at,
        is_open=is_open(user.opens_at, user.closes_at),
        active_offers=len(offers),
        pictures=[
            Picture(image_key=offer.image_key, photo_url=offer.photo_url)
            for offer in offers
            if offer.image_key or offer.photo_id
        ][:3],
    )


def _active_offers(db: Session) -> dict[int, list[Offer]]:
    stmt = (
        select(Offer)
        .where(Offer.pickup_deadline > datetime.now(timezone.utc), Offer.available_portions > 0)
        .order_by(Offer.pickup_deadline)
    )
    by_owner: dict[int, list[Offer]] = {}
    for offer in db.scalars(stmt):
        by_owner.setdefault(offer.owner_id, []).append(offer)
    return by_owner


def list_organizations(db: Session) -> list[OrganizationResponse]:
    users = db.scalars(
        select(User).where(User.role == "organization").order_by(User.full_name)
    ).all()
    offers = _active_offers(db)
    result = [_serialize(user, offers.get(user.id, [])) for user in users]
    return sorted(result, key=lambda item: item.active_offers == 0)


def get_organization(db: Session, organization_id: int) -> OrganizationResponse:
    user = db.get(User, organization_id)
    if user is None or user.role != "organization":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found",
        )
    return _serialize(user, _active_offers(db).get(user.id, []))


def update_hours(db: Session, user: User, payload: OpeningHours) -> OrganizationResponse:
    user.opens_at = payload.opens_at
    user.closes_at = payload.closes_at
    db.commit()
    return get_organization(db, user.id)
