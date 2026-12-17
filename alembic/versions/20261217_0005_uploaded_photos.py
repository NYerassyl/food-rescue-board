"""Add uploaded offer photos."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261217_0005"
down_revision: Union[str, Sequence[str], None] = "20261217_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "photos",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.add_column("offers", sa.Column("photo_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "offers_photo_id_fkey", "offers", "photos", ["photo_id"], ["id"], ondelete="SET NULL"
    )


def downgrade() -> None:
    op.drop_constraint("offers_photo_id_fkey", "offers", type_="foreignkey")
    op.drop_column("offers", "photo_id")
    op.drop_table("photos")
