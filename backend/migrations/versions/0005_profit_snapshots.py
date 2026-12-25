"""Snapshot cost of goods at checkout without rewriting historical sales.

Historical rows have NULL costs: prior gross-profit figures cannot be calculated reliably.
"""

import sqlalchemy as sa
from alembic import op

revision = "0005_profit_snapshots"
down_revision = "0004_refunds"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("sale_items") as batch:
        batch.add_column(sa.Column("unit_cost_snapshot", sa.Numeric(12, 2), nullable=True))
        batch.add_column(sa.Column("line_cost_snapshot", sa.Numeric(12, 2), nullable=True))


def downgrade():
    with op.batch_alter_table("sale_items") as batch:
        batch.drop_column("line_cost_snapshot")
        batch.drop_column("unit_cost_snapshot")
