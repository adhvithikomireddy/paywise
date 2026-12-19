"""Convert monetary columns from Float to Numeric(14, 2).

Revision ID: a1b2c3d4e5f6
Revises: 68f5e1e019a6
Create Date: 2026-12-19 00:00:00.000000
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "68f5e1e019a6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Convert monetary columns to Numeric(14, 2) using batch mode for SQLite compatibility."""
    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.alter_column("subtotal", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)
        batch_op.alter_column("tax", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)
        batch_op.alter_column("total_amount", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)
        batch_op.alter_column("po_amount", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=True)

    with op.batch_alter_table("purchase_orders", schema=None) as batch_op:
        batch_op.alter_column("total_amount", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)

    with op.batch_alter_table("invoice_line_items", schema=None) as batch_op:
        batch_op.alter_column("invoice_unit_price", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)
        batch_op.alter_column("invoice_total", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)
        batch_op.alter_column("po_unit_price", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=True)
        batch_op.alter_column("po_total", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=True)
        batch_op.alter_column("variance", existing_type=sa.Float(), type_=sa.Numeric(14, 2), existing_nullable=False)


def downgrade() -> None:
    """Revert monetary columns back to Float."""
    with op.batch_alter_table("invoice_line_items", schema=None) as batch_op:
        batch_op.alter_column("variance", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)
        batch_op.alter_column("po_total", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=True)
        batch_op.alter_column("po_unit_price", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=True)
        batch_op.alter_column("invoice_total", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)
        batch_op.alter_column("invoice_unit_price", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)

    with op.batch_alter_table("purchase_orders", schema=None) as batch_op:
        batch_op.alter_column("total_amount", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)

    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.alter_column("po_amount", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=True)
        batch_op.alter_column("total_amount", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)
        batch_op.alter_column("tax", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)
        batch_op.alter_column("subtotal", existing_type=sa.Numeric(14, 2), type_=sa.Float(), existing_nullable=False)
