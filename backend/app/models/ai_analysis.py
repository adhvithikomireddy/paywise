"""AI Analysis ORM model."""

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AIAnalysis(Base):
    """Persisted AI or fallback analysis output for an invoice."""

    __tablename__ = "ai_analyses"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: f"ai-{uuid.uuid4().hex[:12]}")
    invoice_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    recommendation: Mapped[str] = mapped_column(String(32), nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    reasons: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    memory_used: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    memory_influenced: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    influence_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    relevant_memories: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    model: Mapped[str] = mapped_column(String(128), nullable=False)
    is_fallback: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    invoice = relationship("Invoice", back_populates="ai_analyses")
