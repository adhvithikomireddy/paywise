"""Invoice ORM model."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Invoice(Base):
    """Supplier invoice extracted from PDF and evaluated against PO and risk rules."""

    __tablename__ = "invoices"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"inv-{uuid.uuid4().hex[:12]}")
    invoice_number: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    vendor_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("vendors.id", ondelete="SET NULL"), nullable=True, index=True
    )
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    vendor_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    invoice_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    due_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    tax: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="USD")
    po_number: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    po_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    department: Mapped[str | None] = mapped_column(String(128), nullable=True)
    cost_center: Mapped[str | None] = mapped_column(String(128), nullable=True)
    payment_terms: Mapped[str | None] = mapped_column(String(64), nullable=True)
    bank_last4: Mapped[str | None] = mapped_column(String(4), nullable=True)
    expected_bank_last4: Mapped[str | None] = mapped_column(String(4), nullable=True)
    submitted_by: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="EXTRACTED", index=True)
    risk_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False, default="LOW", index=True)

    # Audit & extraction metadata
    extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    extraction_confidence: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    extraction_warnings: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    source_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    stored_file_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    po_comparison: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    extracted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    vendor = relationship("Vendor", back_populates="invoices")
    line_items = relationship(
        "InvoiceLineItem",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="InvoiceLineItem.id",
    )
    exceptions = relationship(
        "InvoiceException",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="InvoiceException.created_at.desc()",
    )
    ai_analyses = relationship(
        "AIAnalysis",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="AIAnalysis.created_at.desc()",
    )
