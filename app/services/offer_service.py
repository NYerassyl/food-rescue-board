from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models.offer import Offer
from app.models.reservation import Reservation
from app.models.user import User
from app.schemas.offer import OfferCreate, OfferResponse, OfferUpdate, OwnerStatsResponse
from app.services.organization_service import is_open
from app.services.photo_service import decode_photo, set_photo


def _check_price_and_times(db: Session, offer: Offer) -> None:
    """Rules that compare two fields, checked on the final values."""
    detail = None
    if offer.price > offer.original_price:
        detail = "Sale price cannot be higher than the original price"
    elif offer.prepared_at > datetime.now(timezone.utc):
        detail = "Preparation time cannot be in the future"
    elif offer.prepared_at >= offer.pickup_deadline:
        detail = "Preparation time must be before the pickup deadline"
    if detail:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


def _discount_percent(offer: Offer) -> int:
    if offer.original_price == 0:
        return 0
    return round(100 * (offer.original_price - offer.price) / offer.original_price)


def serialize_offer(offer: Offer) -> OfferResponse:
    now = datetime.now(timezone.utc)
    deadline = offer.pickup_deadline
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    return OfferResponse(
        id=offer.id,
        owner_id=offer.owner_id,
        owner_name=offer.owner.full_name,
        owner_opens_at=offer.owner.opens_at,
        owner_closes_at=offer.owner.closes_at,
        owner_is_open=is_open(offer.owner.opens_at, offer.owner.closes_at),
        title=offer.title,
        description=offer.description,
        category=offer.category,
        pickup_location=offer.pickup_location,
        image_key=offer.image_key,
        photo_url=offer.photo_url,
        original_price=offer.original_price,
        price=offer.price,
        discount_percent=_discount_percent(offer),
        prepared_at=offer.prepared_at,
        total_portions=offer.total_portions,
        available_portions=offer.available_portions,
        reserved_portions=offer.total_portions - offer.available_portions,
        pickup_deadline=deadline,
        is_expired=deadline <= now,
        created_at=offer.created_at,
        updated_at=offer.updated_at,
    )


def list_offers(
    db: Session,
    *,
    active_only: bool = False,
    available_only: bool = False,
    category: str | None = None,
    search: str | None = None,
    mine_only: bool = False,
    owner_id: int | None = None,
    current_user: User | None = None,
) -> list[OfferResponse]:
    now = datetime.now(timezone.utc)
    stmt = select(Offer).options(joinedload(Offer.owner))

    if active_only:
        stmt = stmt.where(Offer.pickup_deadline > now)
    if available_only:
        stmt = stmt.where(Offer.available_portions > 0)
    if category:
        stmt = stmt.where(Offer.category == category.strip())
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Offer.title.ilike(pattern),
                Offer.description.ilike(pattern),
                Offer.pickup_location.ilike(pattern),
            )
        )
    if owner_id is not None:
        stmt = stmt.where(Offer.owner_id == owner_id)
    if mine_only:
        if current_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to view your offers",
            )
        stmt = stmt.where(Offer.owner_id == current_user.id)

    expired_order = case((Offer.pickup_deadline <= now, 1), else_=0)
    stmt = stmt.order_by(expired_order.asc(), Offer.pickup_deadline.asc(), Offer.id.desc())
    offers = db.scalars(stmt).unique().all()
    return [serialize_offer(offer) for offer in offers]


def get_owner_stats(db: Session, owner: User) -> OwnerStatsResponse:
    offers_count, portions_posted = db.execute(
        select(func.count(Offer.id), func.coalesce(func.sum(Offer.total_portions), 0)).where(
            Offer.owner_id == owner.id
        )
    ).one()
    by_status = dict(
        db.execute(
            select(Reservation.status, func.sum(Reservation.portions))
            .join(Offer, Offer.id == Reservation.offer_id)
            .where(Offer.owner_id == owner.id)
            .group_by(Reservation.status)
        ).all()
    )
    return OwnerStatsResponse(
        offers_count=offers_count,
        portions_posted=portions_posted,
        portions_waiting=by_status.get("reserved", 0),
        portions_collected=by_status.get("collected", 0),
    )


def get_offer_by_id(db: Session, offer_id: int) -> OfferResponse:
    offer = db.scalar(
        select(Offer).options(joinedload(Offer.owner)).where(Offer.id == offer_id)
    )
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food offer not found",
        )
    return serialize_offer(offer)


def create_offer(db: Session, owner: User, payload: OfferCreate) -> OfferResponse:
    now = datetime.now(timezone.utc)
    if payload.pickup_deadline <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pickup deadline must be in the future",
        )
    offer = Offer(
        owner_id=owner.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        pickup_location=payload.pickup_location,
        image_key=payload.image_key,
        original_price=payload.original_price,
        price=payload.price,
        prepared_at=payload.prepared_at,
        total_portions=payload.total_portions,
        available_portions=payload.total_portions,
        pickup_deadline=payload.pickup_deadline,
    )
    _check_price_and_times(db, offer)
    if payload.photo:
        set_photo(db, offer, decode_photo(payload.photo))
    db.add(offer)
    db.commit()
    db.refresh(offer)
    offer.owner = owner
    return serialize_offer(offer)


def update_offer(db: Session, offer_id: int, owner: User, payload: OfferUpdate) -> OfferResponse:
    offer = db.scalar(
        select(Offer).where(Offer.id == offer_id).with_for_update()
    )
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food offer not found",
        )
    if offer.owner_id != owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the offer owner can modify this offer",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "pickup_deadline" in updates and updates["pickup_deadline"] is not None:
        if updates["pickup_deadline"] <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Pickup deadline must be in the future",
            )
        offer.pickup_deadline = updates["pickup_deadline"]

    if "total_portions" in updates and updates["total_portions"] is not None:
        allocated = offer.total_portions - offer.available_portions
        new_total = updates["total_portions"]
        if new_total < allocated:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Total portions cannot be less than already allocated portions ({allocated})",
            )
        offer.total_portions = new_total
        offer.available_portions = new_total - allocated

    # Choosing a ready picture (or null for none) also removes the uploaded photo.
    if "image_key" in updates:
        offer.image_key = updates["image_key"]
    if updates.get("photo"):
        new_photo = decode_photo(updates["photo"])
    else:
        new_photo = None

    for field in (
        "title",
        "description",
        "category",
        "pickup_location",
        "original_price",
        "price",
        "prepared_at",
    ):
        if field in updates and updates[field] is not None:
            setattr(offer, field, updates[field])
    _check_price_and_times(db, offer)
    if new_photo is not None or "image_key" in updates:
        set_photo(db, offer, new_photo)

    db.commit()
    db.refresh(offer)
    offer.owner = owner
    return serialize_offer(offer)


def delete_offer(db: Session, offer_id: int, owner: User) -> None:
    offer = db.get(Offer, offer_id)
    if offer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food offer not found",
        )
    if offer.owner_id != owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the offer owner can delete this offer",
        )
    set_photo(db, offer, None)
    db.delete(offer)
    db.commit()
