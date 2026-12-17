from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.reservation import Reservation
    from app.models.user import User


class Offer(Base):
    __tablename__ = "offers"
    __table_args__ = (
        CheckConstraint("total_portions > 0", name="ck_offers_total_portions_positive"),
        CheckConstraint("available_portions >= 0", name="ck_offers_available_non_negative"),
        CheckConstraint("available_portions <= total_portions", name="ck_offers_available_lte_total"),
        CheckConstraint("price >= 0 AND price <= original_price", name="ck_offers_price_valid"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Meal")
    pickup_location: Mapped[str] = mapped_column(String(200), nullable=False)
    image_key: Mapped[str | None] = mapped_column(String(40), nullable=True)
    photo_id: Mapped[int | None] = mapped_column(
        ForeignKey("photos.id", ondelete="SET NULL"), nullable=True
    )
    # Whole tenge for one portion. price = 0 means the food is free.
    original_price: Mapped[int] = mapped_column(Integer, nullable=False)
    price: Mapped[int] = mapped_column(Integer, nullable=False)
    prepared_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    total_portions: Mapped[int] = mapped_column(Integer, nullable=False)
    available_portions: Mapped[int] = mapped_column(Integer, nullable=False)
    pickup_deadline: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    @property
    def photo_url(self) -> str | None:
        return f"/api/photos/{self.photo_id}" if self.photo_id else None

    owner: Mapped["User"] = relationship(back_populates="offers")
    reservations: Mapped[list["Reservation"]] = relationship(
        back_populates="offer", cascade="all, delete-orphan"
    )
