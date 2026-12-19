"""Deterministic AP risk scoring engine independent of Groq AI.

Methodology:
- Score starts at 0 and accumulates weighted deterministic risk points up to 100.
- Discrepancy weights distinguish high-risk fraud/control indicators (bank detail
  mismatch, duplicate invoice) from operational variances (minor price/quantity
  differences).
- Historical vendor risk is computed strictly from persisted SQLite resolutions
  (prior rejections or recurring discrepancies), never fabricated.
- Thresholds: configured via RISK_LOW_MAX (default 30) and RISK_MEDIUM_MAX
  (default 60): LOW (0-30), MEDIUM (31-60), HIGH (61-100).
"""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.resolution import Resolution
from app.services.po_matching_service import POMatchingResult
from app.utils.money import to_decimal


@dataclass(frozen=True)
class RiskWeights:
    """Configurable deterministic scoring weights."""

    duplicate_invoice: int = 55
    bank_detail_mismatch: int = 50
    vendor_mismatch: int = 40
    missing_po: int = 35
    currency_mismatch: int = 30
    unsupported_charge: int = 30
    total_amount_mismatch_high: int = 30
    total_amount_mismatch_medium: int = 20
    price_variance: int = 18
    quantity_variance: int = 18
    extra_line_item: int = 15
    prior_vendor_rejection: int = 15
    prior_vendor_correction: int = 8
    max_historical_boost: int = 25


@dataclass
class RiskAssessment:
    """Deterministic risk calculation output."""

    risk_score: int
    risk_level: str
    findings: List[str] = field(default_factory=list)
    historical_dispute_count: int = 0
    historical_correction_count: int = 0
    methodology: str = (
        "Deterministic weighted sum of PO matching discrepancies, banking/duplicate controls, "
        "and verified historical vendor exceptions capped at 100."
    )


class RiskEngine:
    """Evaluates deterministic financial and control risk for an invoice."""

    def __init__(self, weights: Optional[RiskWeights] = None) -> None:
        self.weights = weights or RiskWeights()

    def score_invoice(
        self,
        db: Session,
        invoice: Invoice,
        matching_result: POMatchingResult,
    ) -> RiskAssessment:
        """Compute deterministic risk score (0-100) and risk level."""
        score = 0
        findings: List[str] = []

        category_weight_map: Dict[str, int] = {
            "DUPLICATE_INVOICE": self.weights.duplicate_invoice,
            "BANK_DETAIL_MISMATCH": self.weights.bank_detail_mismatch,
            "VENDOR_MISMATCH": self.weights.vendor_mismatch,
            "MISSING_PO": self.weights.missing_po,
            "CURRENCY_MISMATCH": self.weights.currency_mismatch,
            "UNSUPPORTED_CHARGE": self.weights.unsupported_charge,
            "PRICE_VARIANCE": self.weights.price_variance,
            "QUANTITY_VARIANCE": self.weights.quantity_variance,
            "EXTRA_LINE_ITEM": self.weights.extra_line_item,
        }

        for disc in matching_result.discrepancies:
            if disc.category == "TOTAL_AMOUNT_MISMATCH":
                weight = (
                    self.weights.total_amount_mismatch_high
                    if disc.severity in {"HIGH", "CRITICAL"}
                    else self.weights.total_amount_mismatch_medium
                )
            else:
                weight = category_weight_map.get(disc.category, 15)
            score += weight
            findings.append(f"[{disc.category}] {disc.summary} (+{weight} pts)")

        # Incorporate verified SQLite vendor history (only real persisted records)
        rejection_count = 0
        correction_count = 0
        if invoice.vendor_id:
            past_resolutions = (
                db.query(Resolution)
                .join(InvoiceException, Resolution.exception_id == InvoiceException.id)
                .join(Invoice, InvoiceException.invoice_id == Invoice.id)
                .filter(
                    Invoice.vendor_id == invoice.vendor_id,
                    Invoice.id != invoice.id,
                )
                .all()
            )
            rejection_count = sum(1 for r in past_resolutions if r.decision == "rejected")
            correction_count = sum(
                1 for r in past_resolutions if r.decision == "needs_more_information"
            )

            hist_points = min(
                self.weights.max_historical_boost,
                rejection_count * self.weights.prior_vendor_rejection
                + correction_count * self.weights.prior_vendor_correction,
            )
            if hist_points > 0:
                score += hist_points
                findings.append(
                    f"[VENDOR_HISTORY] {rejection_count} prior rejection(s) and "
                    f"{correction_count} clarification request(s) for vendor (+{hist_points} pts)"
                )

        # High-value invoice policy check without PO or with anomalies
        if to_decimal(invoice.total_amount) >= Decimal("25000.00") and matching_result.discrepancies:
            score += 10
            findings.append("[POLICY] High-value invoice (>= $25,000) with open discrepancy (+10 pts)")

        bounded_score = max(0, min(100, score))
        settings = get_settings()
        if bounded_score > settings.risk_medium_max:
            level = "HIGH"
        elif bounded_score > settings.risk_low_max:
            level = "MEDIUM"
        else:
            level = "LOW"

        return RiskAssessment(
            risk_score=bounded_score,
            risk_level=level,
            findings=findings,
            historical_dispute_count=rejection_count,
            historical_correction_count=correction_count,
        )
