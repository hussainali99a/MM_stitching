"""Create the Alembic version foundation without business tables.

Revision ID: 20261207_0001
Revises:
Create Date: 2026-12-07
"""

from typing import Sequence, Union

from alembic import op

revision: str = "20261207_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
