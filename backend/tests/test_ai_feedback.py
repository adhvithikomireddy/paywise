"""Tests for human feedback retention, distinction from AI predictions, and retrieval."""

from __future__ import annotations

from agent.config import AgentSettings
from agent.feedback_manager import FeedbackManager
from agent.hindsight_memory import HindsightMemoryManager
from agent.schemas import HumanFeedbackRequest
from tests.ai_test_helpers import FakeHindsightClient


def test_human_rejection_feedback_stored_and_recalled(test_settings: AgentSettings) -> None:
    """Scenario 8: Human rejection feedback stores experience and verified discrepancy."""
    fake_hs = FakeHindsightClient()
    mgr = HindsightMemoryManager(settings=test_settings, client=fake_hs)
    fb = FeedbackManager(memory_manager=mgr)

    resp = fb.retain_feedback(
        HumanFeedbackRequest(
            invoice_id="inv-101",
            invoice_number="INV-101",
            vendor_name="Nova Logistics Ltd",
            human_decision="REJECT",
            decision_reason="Unit price exceeded contracted rate by 18%.",
            ai_recommendation="NEEDS_REVIEW",
            ai_risk_score=72,
            verified_discrepancies=["Contract rate mismatch on line item 2"],
            invoice_amount=14500.0,
            currency="USD",
            purchase_order_number="PO-901",
        )
    )
    assert resp.status == "stored"
    assert len(resp.document_ids) == 2

    recalled_fb = fb.recall_feedback("Nova Logistics Ltd")
    assert len(recalled_fb) == 1
    assert "[VERIFIED HUMAN DECISION]" in recalled_fb[0].text
    assert "decision=REJECT" in recalled_fb[0].text

    recalled_disc = mgr.recall_vendor_memory("Nova Logistics Ltd", tags=["verified_discrepancy"])
    assert len(recalled_disc) == 1
    assert "Contract rate mismatch" in recalled_disc[0].text


def test_human_approval_feedback_and_correction_replaces_prior_decision(
    test_settings: AgentSettings,
) -> None:
    """Scenario 9: Human approval feedback and corrections update without duplicate records."""
    fake_hs = FakeHindsightClient()
    mgr = HindsightMemoryManager(settings=test_settings, client=fake_hs)
    fb = FeedbackManager(memory_manager=mgr)

    fb.retain_feedback(
        HumanFeedbackRequest(
            invoice_id="inv-202",
            invoice_number="INV-202",
            vendor_name="CloudHost Corp",
            human_decision="HOLD",
            decision_reason="Awaiting signed addendum.",
            invoice_amount=3000.0,
            currency="USD",
        )
    )
    fb.retain_feedback(
        HumanFeedbackRequest(
            invoice_id="inv-202",
            invoice_number="INV-202",
            vendor_name="CloudHost Corp",
            human_decision="APPROVE",
            decision_reason="Signed addendum verified by procurement.",
            correction_to_previous=True,
            invoice_amount=3000.0,
            currency="USD",
            bank_reference="ACCT-998877",
        )
    )

    recalled = fb.recall_feedback("CloudHost Corp")
    assert len(recalled) == 1
    assert "decision=APPROVE" in recalled[0].text
    assert "[CORRECTION TO PREVIOUS DECISION]" in recalled[0].text
