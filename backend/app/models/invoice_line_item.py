"""Invoice Line Item ORM model."""

import uuid

from sqlalchemy import Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class InvoiceLineItem(Base):
    """Individual line item extracted from an invoice and matched to a PO line."""

    __tablename__ = "invoice_line_items"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"li-{uuid.uuid4().hex[:12]}")
    invoice_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    description: Mapped[str] = mapped_column(String(512), nullable=False)
    invoice_quantity: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    invoice_unit_price: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    invoice_total: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    po_quantity: Mapped[float | None] = mapped_column(Float, nullable=True)
    po_unit_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    po_total: Mapped[float | None] = mapped_column(Float, nullable=True)
    variance: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    match_status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")

    invoice = relationship("Invoice", back_populates="line_items")
