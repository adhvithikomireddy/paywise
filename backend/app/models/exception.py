"""Invoice Exception ORM model."""

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class InvoiceException(Base):
    """Discrepancy or policy exception detected during invoice validation/matching."""

    __tablename__ = "exceptions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"exc-{uuid.uuid4().hex[:12]}")
    invoice_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    exception_category: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    exception_severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    exception_summary: Mapped[str] = mapped_column(Text, nullable=False)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    invoice = relationship("Invoice", back_populates="exceptions")
    resolutions = relationship(
        "Resolution",
        back_populates="exception",
        cascade="all, delete-orphan",
        order_by="Resolution.created_at.desc()",
    )
