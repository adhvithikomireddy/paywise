"""Resolution ORM model."""

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Resolution(Base):
    """Human reviewer resolution decision for an AP exception."""

    __tablename__ = "resolutions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"res-{uuid.uuid4().hex[:12]}")
    exception_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("exceptions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    decision: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    resolution_notes: Mapped[str] = mapped_column(Text, nullable=False)
    actual_cause: Mapped[str] = mapped_column(String(255), nullable=False)
    verification_status: Mapped[str] = mapped_column(String(128), nullable=False)
    reviewer_name: Mapped[str] = mapped_column(String(128), nullable=False, default="Finance Reviewer")

    # Hindsight outbox / retention tracking
    hindsight_retained: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    hindsight_status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")
    hindsight_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    exception = relationship("InvoiceException", back_populates="resolutions")
