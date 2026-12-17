"""Deterministic and AI-assisted financial risk scoring engine for PayWise AI."""

from __future__ import annotations

from typing import Any, Optional

from agent.config import AgentSettings, get_settings
from agent.schemas import (
    BankDetailCheckResult,
    DuplicateCheckResult,
    EvidenceItem,
    GroqAnalysisOutput,
    InvoiceAnalysisResponse,
    InvoiceData,
    POVerificationResult,
    RecommendationType,
    RiskFactor,
    RiskLevelType,
    ScoreComponent,
    VendorHistoryContext,
)


def classify_risk_level(score: int, settings: AgentSettings) -> RiskLevelType:
    """Map numeric risk score (0-100) to LOW, MEDIUM, or HIGH using configured thresholds."""
    if score <= settings.risk_low_max:
        return "LOW"
    if score <= settings.risk_medium_max:
        return "MEDIUM"
    return "HIGH"


def run_deterministic_checks(
    invoice: InvoiceData,
    po_verification: POVerificationResult,
    duplicate_check: DuplicateCheckResult,
    bank_check: Optional[BankDetailCheckResult],
    vendor_history: VendorHistoryContext,
    vendor_eval: dict[str, Any],
    settings: AgentSettings,
) -> dict[str, Any]:
    """Run repeatable, auditable rule-based risk checks before/alongside Groq."""
    factors: list[RiskFactor] = []
    evidence: list[EvidenceItem] = []
    score_breakdown: list[ScoreComponent] = []
    missing_info: list[str] = []
    material_hold_triggers: list[str] = []
    review_triggers: list[str] = []

    def add_component(rule: str, points: int, reason: str) -> None:
        score_breakdown.append(ScoreComponent(rule=rule, points=points, reason=reason))

    # 1. Duplicate invoice detection
    if duplicate_check.is_duplicate:
        matches = ", ".join(duplicate_check.matching_invoice_ids) or "prior invoice record"
        detail = duplicate_check.match_reason or f"Matched existing invoice(s): {matches}"
        factors.append(
            RiskFactor(
                factor="Duplicate invoice detected",
                severity="HIGH",
                evidence=detail,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        evidence.append(
            EvidenceItem(
                claim="Duplicate invoice flagged by backend",
                evidence=detail,
                source="verified_backend_data",
            )
        )
        add_component("duplicate_invoice", 45, detail)
        material_hold_triggers.append("Duplicate invoice detected")

    # 2. Purchase order verification
    po_amount_mismatch = False
    if (
        po_verification.po_found
        and po_verification.po_amount is not None
        and invoice.total_amount is not None
        and po_verification.po_amount > 0
    ):
        diff = abs(invoice.total_amount - po_verification.po_amount)
        tolerance = max(0.02, po_verification.po_amount * settings.po_amount_tolerance_pct)
        if diff > tolerance:
            po_amount_mismatch = True
            msg = f"Invoice amount: {invoice.total_amount}, PO amount: {po_verification.po_amount}"
            factors.append(
                RiskFactor(
                    factor="Purchase order mismatch",
                    severity="HIGH",
                    evidence=msg,
                    source="verified_backend_data",
                    category="confirmed_discrepancy",
                )
            )
            evidence.append(
                EvidenceItem(
                    claim="Invoice total differs from verified purchase order amount",
                    evidence=msg,
                    source="verified_backend_data",
                )
            )
            add_component("po_amount_mismatch", 40, msg)
            material_hold_triggers.append("Purchase order amount mismatch")

    if po_verification.status == "MISMATCH" and not po_amount_mismatch:
        msg = "; ".join(po_verification.discrepancies) or "Backend reported PO mismatch"
        factors.append(
            RiskFactor(
                factor="Purchase order mismatch",
                severity="HIGH",
                evidence=msg,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        evidence.append(
            EvidenceItem(
                claim="Purchase order verification returned MISMATCH",
                evidence=msg,
                source="verified_backend_data",
            )
        )
        add_component("po_status_mismatch", 40, msg)
        material_hold_triggers.append("Purchase order mismatch")

    if (
        po_verification.po_vendor_name
        and invoice.vendor_name
        and po_verification.po_vendor_name.strip().lower() != invoice.vendor_name.strip().lower()
    ):
        msg = f"Invoice vendor '{invoice.vendor_name}' differs from PO vendor '{po_verification.po_vendor_name}'"
        factors.append(
            RiskFactor(
                factor="Vendor identity inconsistency with PO",
                severity="HIGH",
                evidence=msg,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        evidence.append(
            EvidenceItem(claim="Vendor name mismatch against PO", evidence=msg, source="verified_backend_data")
        )
        add_component("po_vendor_mismatch", 35, msg)
        material_hold_triggers.append("PO vendor mismatch")

    if (
        po_verification.po_currency
        and invoice.currency
        and po_verification.po_currency.strip().upper() != invoice.currency.strip().upper()
    ):
        msg = f"Invoice currency '{invoice.currency}' differs from PO currency '{po_verification.po_currency}'"
        factors.append(
            RiskFactor(
                factor="Currency mismatch with PO",
                severity="HIGH",
                evidence=msg,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        add_component("po_currency_mismatch", 25, msg)
        material_hold_triggers.append("PO currency mismatch")

    if po_verification.status == "NOT_FOUND":
        msg = f"Purchase order '{invoice.purchase_order_number or po_verification.po_number or 'N/A'}' not found"
        factors.append(
            RiskFactor(
                factor="Purchase order not found",
                severity="MEDIUM",
                evidence=msg,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        add_component("po_not_found", 25, msg)
        review_triggers.append("Purchase order not found")
    elif po_verification.status == "PARTIAL" or (
        po_verification.matching_type == "3-way" and po_verification.goods_received is False
    ):
        msg = "3-way matching incomplete or goods receipt not yet confirmed"
        factors.append(
            RiskFactor(
                factor="Goods receipt / partial PO verification pending",
                severity="MEDIUM",
                evidence=msg,
                source="verified_backend_data",
                category="confirmed_discrepancy",
            )
        )
        add_component("po_partial_or_no_gr", 25, msg)
        review_triggers.append("Goods receipt pending")
    elif po_verification.status == "UNVERIFIED":
        msg = "Purchase order verification has not been completed"
        factors.append(
            RiskFactor(
                factor="Unverified purchase order",
                severity="MEDIUM",
                evidence=msg,
                source="verified_backend_data",
                category="missing_information",
            )
        )
        add_component("po_unverified", 15, msg)
        missing_info.append(msg)
        review_triggers.append("Purchase order unverified")

    # 3. Bank detail change detection
    if vendor_eval.get("bank_change_unverified"):
        reason = str(vendor_eval.get("bank_change_reason") or "Unverified bank detail change detected")
        factors.append(
            RiskFactor(
                factor="Unverified bank detail change",
                severity="HIGH",
                evidence=reason,
                source="verified_backend_data" if bank_check and bank_check.bank_details_changed else "hindsight_memory",
                category="confirmed_discrepancy",
            )
        )
        evidence.append(
            EvidenceItem(
                claim="Bank details changed without verified authorization",
                evidence=reason,
                source="verified_backend_data" if bank_check and bank_check.bank_details_changed else "hindsight_memory",
            )
        )
        add_component("unverified_bank_change", 35, reason)
        material_hold_triggers.append("Unverified bank detail change")
    elif vendor_eval.get("bank_change_detected"):
        reason = str(vendor_eval.get("bank_change_reason") or "Verified bank detail update noted")
        factors.append(
            RiskFactor(
                factor="Verified bank detail change",
                severity="LOW",
                evidence=reason,
                source="verified_backend_data",
                category="ai_observation",
            )
        )
        add_component("verified_bank_change", 5, reason)

    # 4. Missing critical invoice information
    critical_fields = {
        "vendor_name": invoice.vendor_name,
        "invoice_number": invoice.invoice_number,
        "total_amount": invoice.total_amount,
    }
    secondary_fields = {
        "currency": invoice.currency,
        "invoice_date": invoice.invoice_date,
        "purchase_order_number": invoice.purchase_order_number,
    }
    missing_critical = [k for k, v in critical_fields.items() if v is None or (isinstance(v, str) and not v.strip())]
    missing_secondary = [k for k, v in secondary_fields.items() if v is None or (isinstance(v, str) and not v.strip())]

    if missing_critical:
        msg = f"Missing critical invoice field(s): {', '.join(missing_critical)}"
        factors.append(
            RiskFactor(
                factor="Missing critical invoice information",
                severity="HIGH",
                evidence=msg,
                source="deterministic_rule",
                category="missing_information",
            )
        )
        missing_info.append(msg)
        add_component("missing_critical_fields", 25, msg)
        review_triggers.append(msg)

    if missing_secondary:
        msg = f"Missing supporting invoice field(s): {', '.join(missing_secondary)}"
        factors.append(
            RiskFactor(
                factor="Missing supporting invoice information",
                severity="MEDIUM",
                evidence=msg,
                source="deterministic_rule",
                category="missing_information",
            )
        )
        missing_info.append(msg)
        add_component("missing_secondary_fields", 10, msg)
        review_triggers.append(msg)

    # 5. Arithmetic consistency check
    if invoice.total_amount is not None and invoice.total_amount <= 0:
        msg = f"Invoice total_amount must be positive (got {invoice.total_amount})"
        factors.append(
            RiskFactor(
                factor="Invalid invoice total amount",
                severity="HIGH",
                evidence=msg,
                source="deterministic_rule",
                category="confirmed_discrepancy",
            )
        )
        add_component("non_positive_amount", 30, msg)
        material_hold_triggers.append(msg)
    elif (
        invoice.subtotal is not None
        and invoice.tax is not None
        and invoice.total_amount is not None
        and abs((invoice.subtotal + invoice.tax) - invoice.total_amount) > 0.02
    ):
        expected = round(invoice.subtotal + invoice.tax, 2)
        msg = f"subtotal ({invoice.subtotal}) + tax ({invoice.tax}) = {expected}, but total_amount is {invoice.total_amount}"
        factors.append(
            RiskFactor(
                factor="Invoice arithmetic mismatch",
                severity="HIGH",
                evidence=msg,
                source="deterministic_rule",
                category="confirmed_discrepancy",
            )
        )
        evidence.append(EvidenceItem(claim="Invoice totals do not add up", evidence=msg, source="deterministic_rule"))
        add_component("arithmetic_mismatch", 25, msg)
        material_hold_triggers.append("Invoice arithmetic mismatch")

    # 6. Hindsight memory availability & historical findings
    if not vendor_history.memory_retrieved:
        msg = vendor_history.memory_error or "Hindsight memory service unavailable; vendor history unverified."
        factors.append(
            RiskFactor(
                factor="Vendor memory unavailable",
                severity="MEDIUM",
                evidence=msg,
                source="hindsight_memory",
                category="missing_information",
            )
        )
        missing_info.append(msg)
        add_component("memory_unavailable", 15, msg)
        review_triggers.append("Hindsight memory unavailable")
    else:
        if vendor_eval.get("has_verified_discrepancies"):
            sample_disc = vendor_history.verified_discrepancies[0].text
            factors.append(
                RiskFactor(
                    factor="Historical verified discrepancies",
                    severity="MEDIUM",
                    evidence=f"{len(vendor_history.verified_discrepancies)} verified discrepancy record(s) found. Latest: {sample_disc[:180]}",
                    source="hindsight_memory",
                    category="confirmed_discrepancy",
                )
            )
            evidence.append(
                EvidenceItem(
                    claim="Vendor has verified historical discrepancies in Hindsight",
                    evidence=sample_disc[:240],
                    source="hindsight_memory",
                )
            )
            add_component("historical_verified_discrepancies", 20, "Verified historical discrepancy in Hindsight")
            review_triggers.append("Vendor has prior verified discrepancies")

        if vendor_eval.get("has_past_rejections"):
            factors.append(
                RiskFactor(
                    factor="Prior human rejection or hold on record",
                    severity="MEDIUM",
                    evidence="Hindsight contains verified prior human REJECT/HOLD decision(s) for this vendor.",
                    source="hindsight_memory",
                    category="confirmed_discrepancy",
                )
            )
            add_component("prior_human_rejections", 15, "Prior human REJECT/HOLD feedback recorded")
            review_triggers.append("Prior human rejection/hold exists")

        if vendor_eval.get("unusual_amount"):
            reason = str(vendor_eval.get("unusual_amount_reason") or "Amount deviates from historical vendor range.")
            factors.append(
                RiskFactor(
                    factor="Unusual invoice amount compared to vendor history",
                    severity="MEDIUM",
                    evidence=reason,
                    source="hindsight_memory",
                    category="potential_anomaly",
                )
            )
            evidence.append(
                EvidenceItem(claim="Amount deviates from vendor baseline", evidence=reason, source="hindsight_memory")
            )
            add_component("unusual_amount_vs_history", 15, reason)
            review_triggers.append("Unusual invoice amount")

    # 7. High-value approval threshold policy
    if (
        invoice.total_amount is not None
        and settings.default_approval_threshold > 0
        and invoice.total_amount >= settings.default_approval_threshold
    ):
        msg = (
            f"Invoice total ({invoice.total_amount:.2f}) meets/exceeds approval review threshold "
            f"({settings.default_approval_threshold:.2f})."
        )
        factors.append(
            RiskFactor(
                factor="High-value approval policy threshold",
                severity="MEDIUM",
                evidence=msg,
                source="deterministic_rule",
                category="potential_anomaly",
            )
        )
        add_component("approval_threshold", 15, msg)
        review_triggers.append("Exceeds automatic approval threshold")

    deterministic_score = min(100, sum(item.points for item in score_breakdown))
    return {
        "deterministic_score": deterministic_score,
        "factors": factors,
        "evidence": evidence,
        "score_breakdown": score_breakdown,
        "missing_info": missing_info,
        "material_hold_triggers": material_hold_triggers,
        "review_triggers": review_triggers,
    }


def synthesize_risk_assessment(
    *,
    invoice: InvoiceData,
    po_verification: POVerificationResult,
    vendor_history: VendorHistoryContext,
    vendor_eval: dict[str, Any],
    deterministic: dict[str, Any],
    groq_output: Optional[GroqAnalysisOutput],
    groq_error: Optional[str],
    settings: Optional[AgentSettings] = None,
) -> InvoiceAnalysisResponse:
    """Combine deterministic checks and validated Groq analysis into the final API response."""
    cfg = settings or get_settings()
    det_score: int = deterministic["deterministic_score"]
    factors: list[RiskFactor] = list(deterministic["factors"])
    evidence: list[EvidenceItem] = list(deterministic["evidence"])
    breakdown: list[ScoreComponent] = list(deterministic["score_breakdown"])
    missing_info: list[str] = list(deterministic["missing_info"])
    hold_triggers: list[str] = list(deterministic["material_hold_triggers"])
    review_triggers: list[str] = list(deterministic["review_triggers"])
    service_warnings: list[str] = []
    ai_observations: list[str] = []

    degraded_mode = False
    if not vendor_history.memory_retrieved:
        degraded_mode = True
        if vendor_history.memory_error:
            service_warnings.append(f"Hindsight degraded: {vendor_history.memory_error}")

    if groq_output is None:
        degraded_mode = True
        warn = groq_error or "Groq LLM analysis was unavailable."
        service_warnings.append(f"Groq degraded: {warn}")
        missing_info.append("Groq AI contextual analysis did not complete.")
        final_score = det_score
        if hold_triggers:
            recommendation: RecommendationType = "HOLD"
        else:
            recommendation = "NEEDS_REVIEW"
        explanation = (
            f"Degraded mode: Groq AI analysis unavailable ({warn}). "
            f"Deterministic risk score is {final_score}/100. Human review is required."
        )
    else:
        existing_factor_names = {f.factor.lower() for f in factors}
        for item in groq_output.confirmed_discrepancies:
            if item.factor.lower() not in existing_factor_names:
                factors.append(
                    RiskFactor(
                        factor=item.factor,
                        severity=item.severity,
                        evidence=item.evidence,
                        source="ai_analysis",
                        category="confirmed_discrepancy",
                    )
                )
                existing_factor_names.add(item.factor.lower())
        for item in groq_output.potential_anomalies:
            if item.factor.lower() not in existing_factor_names:
                factors.append(
                    RiskFactor(
                        factor=item.factor,
                        severity=item.severity,
                        evidence=item.evidence,
                        source="ai_analysis",
                        category="potential_anomaly",
                    )
                )
                existing_factor_names.add(item.factor.lower())

        for m in groq_output.missing_information:
            if m and m not in missing_info:
                missing_info.append(m)
        ai_observations = [obs for obs in groq_output.ai_observations if obs]

        adj = groq_output.llm_risk_adjustment
        if adj != 0:
            breakdown.append(
                ScoreComponent(
                    rule="groq_contextual_adjustment",
                    points=adj,
                    reason="Bounded contextual risk adjustment from Groq analysis",
                )
            )
        raw_score = det_score + adj
        # Confirmed deterministic discrepancies cannot be discounted below deterministic floor.
        if hold_triggers or any(f.category == "confirmed_discrepancy" for f in factors):
            raw_score = max(det_score, raw_score)
        final_score = max(0, min(100, raw_score))

        if hold_triggers:
            recommendation = "HOLD"
        elif (
            review_triggers
            or not vendor_history.memory_retrieved
            or po_verification.status != "MATCHED"
            or final_score > cfg.risk_low_max
            or groq_output.suggested_recommendation in ("HOLD", "NEEDS_REVIEW")
        ):
            # If Groq suggested HOLD without a deterministic hold trigger, elevate to NEEDS_REVIEW unless score is HIGH
            if groq_output.suggested_recommendation == "HOLD" and final_score > cfg.risk_medium_max:
                recommendation = "HOLD"
            else:
                recommendation = "NEEDS_REVIEW"
        else:
            recommendation = "APPROVE"

        explanation = groq_output.summary_explanation

    risk_level = classify_risk_level(final_score, cfg)
    requires_human_review = recommendation != "APPROVE" or degraded_mode

    return InvoiceAnalysisResponse(
        recommendation=recommendation,
        risk_score=final_score,
        risk_level=risk_level,
        explanation=explanation,
        risk_factors=factors,
        supporting_evidence=evidence,
        vendor_history_summary=str(vendor_eval["summary"]),
        memory_retrieved=vendor_history.memory_retrieved,
        requires_human_review=requires_human_review,
        vendor_key=vendor_history.vendor_key,
        degraded_mode=degraded_mode,
        service_warnings=service_warnings,
        deterministic_score=det_score,
        score_breakdown=breakdown,
        ai_observations=ai_observations,
        missing_information=missing_info,
    )
