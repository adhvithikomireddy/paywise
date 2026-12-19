"""Purchase Order ORM model."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PurchaseOrder(Base):
    """Authorized Purchase Order against which supplier invoices are matched."""

    __tablename__ = "purchase_orders"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"po-{uuid.uuid4().hex[:12]}")
    po_number: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    vendor_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("vendors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    total_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN", index=True)
    expected_line_items: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    vendor = relationship("Vendor", back_populates="purchase_orders")
