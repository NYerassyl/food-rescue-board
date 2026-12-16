"""Add user roles and offer pictures."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261216_0002"
down_revision: Union[str, Sequence[str], None] = "20261214_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("role", sa.String(length=20), server_default="customer", nullable=False),
    )
    op.create_check_constraint(
        "ck_users_role_valid", "users", "role IN ('customer', 'organization')"
    )
    # Accounts that already publish offers keep that ability.
    op.execute(
        "UPDATE users SET role = 'organization' "
        "WHERE id IN (SELECT owner_id FROM offers)"
    )
    op.add_column("offers", sa.Column("image_key", sa.String(length=40), nullable=True))


def downgrade() -> None:
    op.drop_column("offers", "image_key")
    op.drop_constraint("ck_users_role_valid", "users", type_="check")
    op.drop_column("users", "role")
