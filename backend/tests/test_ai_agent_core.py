"""End-to-end orchestrator tests for PayWiseAIAgent across all hackathon scenarios."""

from __future__ import annotations

import httpx
import pytest
from groq import APITimeoutError

from agent.ai_agent import PayWiseAIAgent
from agent.config import AgentSettings
from agent.groq_client import GroqInvoiceAnalyzer
from agent.hindsight_memory import HindsightMemoryManager
from agent.schemas import (
    DuplicateCheckResult,
    GroqAnalysisOutput,
    HumanFeedbackRequest,
    InvoiceAnalysisRequest,
    InvoiceData,
    POVerificationResult,
)
from tests.ai_test_helpers import FakeGroqSDK, FakeHindsightClient


def _build_agent(
    test_settings: AgentSettings,
    *,
    fake_hs: FakeHindsightClient | None = None,
    fake_groq: FakeGroqSDK | None = None,
) -> PayWiseAIAgent:
    hs_mgr = HindsightMemoryManager(settings=test_settings, client=fake_hs or FakeHindsightClient())
    groq_client = GroqInvoiceAnalyzer(settings=test_settings, client=fake_groq or FakeGroqSDK())
    return PayWiseAIAgent(settings=test_settings, memory_manager=hs_mgr, groq_analyzer=groq_client)


def test_new_vendor_clean_invoice(test_settings: AgentSettings) -> None:
    """Scenario 1: New vendor with clean invoice and matched PO."""
    agent = _build_agent(test_settings)
    req = InvoiceAnalysisRequest(
        invoice_id="inv-001",
        invoice=InvoiceData(
            vendor_name="FreshVendor Inc",
            invoice_number="FV-1001",
            invoice_date="2026-12-01",
            due_date="2026-12-31",
            subtotal=1000.0,
            tax=100.0,
            total_amount=1100.0,
            currency="USD",
            purchase_order_number="PO-1001",
        ),
        po_verification=POVerificationResult(
            po_found=True,
            po_number="PO-1001",
            po_amount=1100.0,
            po_currency="USD",
            po_vendor_name="FreshVendor Inc",
            status="MATCHED",
        ),
        duplicate_check=DuplicateCheckResult(is_duplicate=False),
    )

    resp = agent.analyze_invoice(req)
    assert resp.memory_retrieved is True
    assert resp.recommendation == "APPROVE"
    assert resp.risk_level == "LOW"
    assert resp.requires_human_review is False
    assert "No prior vendor history" in resp.vendor_history_summary


def test_existing_vendor_clean_invoice_and_idempotency(test_settings: AgentSettings) -> None:
    """Scenario 2: Existing vendor with clean history and duplicate request_id protection."""
    fake_hs = FakeHindsightClient()
    agent = _build_agent(test_settings, fake_hs=fake_hs)
    agent.memory.retain_vendor_memory(
        vendor_name="Reliable Supplies Co",
        content="Verified approved payment amount=2000.00 bank_reference=ACCT-1234",
        tags=["verified_payment"],
        metadata={"amount": "2000.00", "bank_reference": "ACCT-1234"},
    )

    req = InvoiceAnalysisRequest(
        invoice_id="inv-002",
        request_id="req-unique-002",
        invoice=InvoiceData(
            vendor_name="Reliable Supplies Co",
            invoice_number="RS-2002",
            invoice_date="2026-12-02",
            subtotal=1800.0,
            tax=200.0,
            total_amount=2000.0,
            currency="USD",
            purchase_order_number="PO-2002",
            bank_account="ACCT-1234",
        ),
        po_verification=POVerificationResult(
            po_found=True,
            po_number="PO-2002",
            po_amount=2000.0,
            po_currency="USD",
            po_vendor_name="Reliable Supplies Co",
            status="MATCHED",
        ),
    )

    resp1 = agent.analyze_invoice(req)
    resp2 = agent.analyze_invoice(req)
    assert resp1.recommendation == "APPROVE"
    assert resp1.analysis_id == resp2.analysis_id


def test_vendor_with_verified_discrepancies_and_repeated_analysis_learning(
    test_settings: AgentSettings,
) -> None:
    """Scenarios 3 & 11: Human rejection feedback changes subsequent analysis for the same vendor."""
    fake_hs = FakeHindsightClient()
    fake_groq = FakeGroqSDK(
        responses=[
            GroqAnalysisOutput(
                summary_explanation="Clean first invoice.",
                suggested_recommendation="APPROVE",
                llm_risk_adjustment=0,
            ).model_dump_json(),
            GroqAnalysisOutput(
                summary_explanation="Vendor has a prior verified rejection on file; human review required.",
                suggested_recommendation="NEEDS_REVIEW",
                llm_risk_adjustment=10,
            ).model_dump_json(),
        ]
    )
    agent = _build_agent(test_settings, fake_hs=fake_hs, fake_groq=fake_groq)

    base_req = InvoiceAnalysisRequest(
        invoice_id="inv-demo-1",
        invoice=InvoiceData(
            vendor_name="Apex Contractors",
            invoice_number="APX-01",
            invoice_date="2026-12-01",
            subtotal=2500.0,
            tax=250.0,
            total_amount=2750.0,
            currency="USD",
            purchase_order_number="PO-777",
        ),
        po_verification=POVerificationResult(
            po_found=True,
            po_number="PO-777",
            po_amount=2750.0,
            po_currency="USD",
            po_vendor_name="Apex Contractors",
            status="MATCHED",
        ),
    )

    first_resp = agent.analyze_invoice(base_req)
    assert first_resp.recommendation == "APPROVE"

    # Human discovers post-check issue and rejects invoice -> stored in Hindsight
    agent.feedback.retain_feedback(
        HumanFeedbackRequest(
            invoice_id="inv-demo-1",
            invoice_number="APX-01",
            vendor_name="Apex Contractors",
            human_decision="REJECT",
            decision_reason="Deliverables failed QA acceptance.",
            ai_recommendation=first_resp.recommendation,
            ai_risk_score=first_resp.risk_score,
            verified_discrepancies=["QA rejection on PO-777 deliverables"],
        )
    )

    # Second invoice from same vendor now retrieves prior verified discrepancy & feedback
    second_req = base_req.model_copy(
        update={
            "invoice_id": "inv-demo-2",
            "invoice": base_req.invoice.model_copy(update={"invoice_number": "APX-02"}),
        }
    )
    second_resp = agent.analyze_invoice(second_req)
    assert second_resp.memory_retrieved is True
    assert second_resp.recommendation == "NEEDS_REVIEW"
    assert second_resp.risk_score > first_resp.risk_score
    assert any(f.source == "hindsight_memory" for f in second_resp.risk_factors)


def test_agent_degraded_mode_on_groq_timeout_and_hindsight_outage(
    test_settings: AgentSettings,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Scenarios 14 & 15 combined: Agent returns explicit degraded response without crashing."""
    monkeypatch.setattr("agent.groq_client.time.sleep", lambda _: None)
    req_obj = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    failing_groq = FakeGroqSDK(responses=[APITimeoutError(request=req_obj), APITimeoutError(request=req_obj)])
    failing_hs = FakeHindsightClient(fail_on_call=True)
    agent = _build_agent(test_settings, fake_hs=failing_hs, fake_groq=failing_groq)

    resp = agent.analyze_invoice(
        InvoiceAnalysisRequest(
            invoice_id="inv-outage",
            invoice=InvoiceData(
                vendor_name="Outage Test Vendor",
                invoice_number="OT-1",
                invoice_date="2026-12-01",
                total_amount=500.0,
                currency="USD",
                purchase_order_number="PO-1",
            ),
            po_verification=POVerificationResult(
                po_found=True,
                po_number="PO-1",
                po_amount=500.0,
                po_currency="USD",
                po_vendor_name="Outage Test Vendor",
                status="MATCHED",
            ),
        )
    )

    assert resp.degraded_mode is True
    assert resp.memory_retrieved is False
    assert resp.recommendation == "NEEDS_REVIEW"
    assert resp.requires_human_review is True
    assert len(resp.service_warnings) == 2

    health = agent.check_health()
    assert health.application.status == "healthy"
    assert health.groq.status == "healthy"
    assert health.hindsight.status == "unhealthy"
