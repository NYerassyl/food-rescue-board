"""Add pickup codes to reservations."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261216_0003"
down_revision: Union[str, Sequence[str], None] = "20261216_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("reservations", sa.Column("pickup_code", sa.String(length=6), nullable=True))
    op.execute(
        "UPDATE reservations SET pickup_code = "
        "upper(substr(md5(random()::text || id::text), 1, 4))"
    )
    op.alter_column("reservations", "pickup_code", nullable=False)


def downgrade() -> None:
    op.drop_column("reservations", "pickup_code")
