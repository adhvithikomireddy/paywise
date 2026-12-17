"""Unit tests for deterministic risk scoring rules and recommendation boundaries."""

from __future__ import annotations

from agent.config import AgentSettings
from agent.risk_analyzer import run_deterministic_checks, synthesize_risk_assessment
from agent.schemas import (
    BankDetailCheckResult,
    DuplicateCheckResult,
    GroqAnalysisOutput,
    InvoiceData,
    MemoryItem,
    POVerificationResult,
    VendorHistoryContext,
)
from agent.vendor_analyzer import evaluate_vendor_context


def _clean_invoice() -> InvoiceData:
    return InvoiceData(
        vendor_name="Acme Cloud Infrastructure Inc.",
        invoice_number="INV-2026-0842",
        invoice_date="2026-12-01",
        due_date="2026-12-31",
        subtotal=4250.0,
        tax=340.0,
        total_amount=4590.0,
        currency="USD",
        purchase_order_number="PO-2026-1094",
    )


def _clean_po() -> POVerificationResult:
    return POVerificationResult(
        po_found=True,
        po_number="PO-2026-1094",
        po_amount=4590.0,
        po_currency="USD",
        po_vendor_name="Acme Cloud Infrastructure Inc.",
        status="MATCHED",
    )


def _clean_groq() -> GroqAnalysisOutput:
    return GroqAnalysisOutput(
        summary_explanation="Verified clean invoice.",
        suggested_recommendation="APPROVE",
        llm_risk_adjustment=0,
    )


def test_duplicate_invoice_triggers_hold_high_risk(test_settings: AgentSettings) -> None:
    """Scenario 4: Duplicate invoice raises score and recommends HOLD."""
    inv = _clean_invoice()
    po = _clean_po()
    dup = DuplicateCheckResult(
        is_duplicate=True,
        duplicate_confidence=0.98,
        matching_invoice_ids=["inv-old-001"],
        match_reason="Same vendor and invoice_number INV-2026-0842 already processed.",
    )
    history = VendorHistoryContext(vendor_key="acme", memory_retrieved=True)
    v_eval = evaluate_vendor_context(inv, history, None)
    det = run_deterministic_checks(inv, po, dup, None, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=GroqAnalysisOutput(
            summary_explanation="Duplicate invoice detected.",
            suggested_recommendation="HOLD",
            llm_risk_adjustment=20,
        ),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.recommendation == "HOLD"
    assert resp.risk_level == "HIGH"
    assert resp.risk_score >= 61
    assert resp.requires_human_review is True


def test_po_mismatch_triggers_hold_even_if_llm_tries_to_approve(test_settings: AgentSettings) -> None:
    """Scenario 5: PO mismatch enforces HOLD and deterministic floor."""
    inv = _clean_invoice()
    inv.total_amount = 50000.0
    po = POVerificationResult(
        po_found=True,
        po_number="PO-2026-1094",
        po_amount=42000.0,
        po_currency="USD",
        po_vendor_name="Acme Cloud Infrastructure Inc.",
        status="MISMATCH",
    )
    history = VendorHistoryContext(vendor_key="acme", memory_retrieved=True)
    v_eval = evaluate_vendor_context(inv, history, None)
    det = run_deterministic_checks(inv, po, DuplicateCheckResult(), None, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=GroqAnalysisOutput(
            summary_explanation="PO mismatch detected.",
            suggested_recommendation="APPROVE",
            llm_risk_adjustment=-15,
        ),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.recommendation == "HOLD"
    assert resp.risk_score >= det["deterministic_score"]
    assert any(f.factor == "Purchase order mismatch" for f in resp.risk_factors)


def test_changed_bank_details_triggers_hold(test_settings: AgentSettings) -> None:
    """Scenario 6: Unverified bank detail change triggers HOLD."""
    inv = _clean_invoice()
    inv.iban = "DE99500105175407324999"
    po = _clean_po()
    history = VendorHistoryContext(
        vendor_key="acme",
        memory_retrieved=True,
        known_bank_reference="DE89370400440532013000",
    )
    bank_check = BankDetailCheckResult(
        bank_details_changed=True,
        previous_bank_reference="DE89370400440532013000",
        current_bank_reference="DE99500105175407324999",
        verified_change=False,
    )
    v_eval = evaluate_vendor_context(inv, history, bank_check)
    det = run_deterministic_checks(inv, po, DuplicateCheckResult(), bank_check, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=_clean_groq(),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.recommendation == "HOLD"
    assert any("bank detail" in f.factor.lower() for f in resp.risk_factors)


def test_missing_invoice_info_requires_human_review(test_settings: AgentSettings) -> None:
    """Scenario 7: Missing critical invoice fields forces NEEDS_REVIEW."""
    inv = InvoiceData(vendor_name="Acme Cloud Infrastructure Inc.", total_amount=None, invoice_number=None)
    po = POVerificationResult(status="UNVERIFIED")
    history = VendorHistoryContext(vendor_key="acme", memory_retrieved=True)
    v_eval = evaluate_vendor_context(inv, history, None)
    det = run_deterministic_checks(inv, po, DuplicateCheckResult(), None, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=_clean_groq(),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.recommendation == "NEEDS_REVIEW"
    assert resp.requires_human_review is True
    assert len(resp.missing_information) >= 2


def test_unavailable_memory_never_auto_approves(test_settings: AgentSettings) -> None:
    """Unavailable Hindsight memory must never be treated as clean history."""
    inv = _clean_invoice()
    po = _clean_po()
    history = VendorHistoryContext(
        vendor_key="acme",
        memory_retrieved=False,
        memory_error="Connection refused",
    )
    v_eval = evaluate_vendor_context(inv, history, None)
    det = run_deterministic_checks(inv, po, DuplicateCheckResult(), None, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=_clean_groq(),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.memory_retrieved is False
    assert resp.recommendation == "NEEDS_REVIEW"
    assert resp.degraded_mode is True


def test_unusual_amount_flagged_as_potential_anomaly_not_fraud(test_settings: AgentSettings) -> None:
    """Unusual amount compared to history flags potential_anomaly without claiming fraud."""
    inv = _clean_invoice()
    inv.subtotal = 8000.0
    inv.tax = 640.0
    inv.total_amount = 8640.0
    po = POVerificationResult(
        po_found=True,
        po_number="PO-2026-1094",
        po_amount=8640.0,
        po_currency="USD",
        po_vendor_name="Acme Cloud Infrastructure Inc.",
        status="MATCHED",
    )
    history = VendorHistoryContext(
        vendor_key="acme",
        memory_retrieved=True,
        transactions=[MemoryItem(text="Verified transaction amount=1000.00")],
        typical_amount_min=900.0,
        typical_amount_max=1200.0,
        typical_amount_avg=1000.0,
    )
    v_eval = evaluate_vendor_context(inv, history, None)
    det = run_deterministic_checks(inv, po, DuplicateCheckResult(), None, history, v_eval, test_settings)
    resp = synthesize_risk_assessment(
        invoice=inv,
        po_verification=po,
        vendor_history=history,
        vendor_eval=v_eval,
        deterministic=det,
        groq_output=_clean_groq(),
        groq_error=None,
        settings=test_settings,
    )
    assert resp.recommendation == "NEEDS_REVIEW"
    anomaly_factors = [f for f in resp.risk_factors if f.category == "potential_anomaly"]
    assert len(anomaly_factors) >= 1
    assert "fraud" not in resp.explanation.lower()
