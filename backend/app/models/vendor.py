"""Vendor ORM model."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Vendor(Base):
    """Master vendor record storing payment terms and expected banking details."""

    __tablename__ = "vendors"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"vnd-{uuid.uuid4().hex[:12]}")
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    vendor_code: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    payment_terms: Mapped[str] = mapped_column(String(64), nullable=False, default="Net 30")
    bank_account_last4: Mapped[str | None] = mapped_column(String(4), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    purchase_orders = relationship("PurchaseOrder", back_populates="vendor", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="vendor")
