"""Add prices, preparation time and opening hours."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261217_0004"
down_revision: Union[str, Sequence[str], None] = "20261216_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("opens_at", sa.Time(), nullable=True))
    op.add_column("users", sa.Column("closes_at", sa.Time(), nullable=True))

    # Offers and reservations made before prices existed were free.
    op.add_column("offers", sa.Column("original_price", sa.Integer(), server_default="0", nullable=False))
    op.add_column("offers", sa.Column("price", sa.Integer(), server_default="0", nullable=False))
    op.add_column("offers", sa.Column("prepared_at", sa.DateTime(timezone=True), nullable=True))
    op.execute("UPDATE offers SET prepared_at = created_at")
    op.alter_column("offers", "prepared_at", nullable=False)
    op.alter_column("offers", "original_price", server_default=None)
    op.alter_column("offers", "price", server_default=None)
    op.create_check_constraint(
        "ck_offers_price_valid", "offers", "price >= 0 AND price <= original_price"
    )

    op.add_column("reservations", sa.Column("unit_price", sa.Integer(), server_default="0", nullable=False))
    op.alter_column("reservations", "unit_price", server_default=None)
    op.create_check_constraint("ck_reservations_unit_price_valid", "reservations", "unit_price >= 0")


def downgrade() -> None:
    op.drop_constraint("ck_reservations_unit_price_valid", "reservations", type_="check")
    op.drop_column("reservations", "unit_price")
    op.drop_constraint("ck_offers_price_valid", "offers", type_="check")
    op.drop_column("offers", "prepared_at")
    op.drop_column("offers", "price")
    op.drop_column("offers", "original_price")
    op.drop_column("users", "closes_at")
    op.drop_column("users", "opens_at")
