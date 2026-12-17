"""Tests for Groq LLM integration, structured validation, timeouts, and missing config."""

from __future__ import annotations

import os
import httpx
import pytest
from groq import APITimeoutError

from agent.config import AgentSettings
from agent.groq_client import (
    GroqConfigurationError,
    GroqInvoiceAnalyzer,
    GroqResponseValidationError,
    GroqTimeoutError,
)
from agent.schemas import (
    DuplicateCheckResult,
    GroqAnalysisOutput,
    InvoiceData,
    POVerificationResult,
    VendorHistoryContext,
)
from tests.ai_test_helpers import FakeGroqSDK


def _sample_inputs() -> tuple[InvoiceData, POVerificationResult, DuplicateCheckResult, VendorHistoryContext]:
    invoice = InvoiceData(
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
    po = POVerificationResult(
        po_found=True,
        po_number="PO-2026-1094",
        po_amount=4590.0,
        po_currency="USD",
        po_vendor_name="Acme Cloud Infrastructure Inc.",
        status="MATCHED",
    )
    dup = DuplicateCheckResult(is_duplicate=False)
    history = VendorHistoryContext(vendor_key="acme-cloud-infrastructure-inc", memory_retrieved=True)
    return invoice, po, dup, history


def test_groq_missing_api_key_raises_configuration_error() -> None:
    """Scenario 12: Missing environment variable GROQ_API_KEY."""
    settings = AgentSettings(GROQ_API_KEY=None, _env_file=None)
    analyzer = GroqInvoiceAnalyzer(settings=settings)
    invoice, po, dup, history = _sample_inputs()

    health = analyzer.check_health()
    assert health.status == "not_configured"
    assert health.configured is False

    with pytest.raises(GroqConfigurationError):
        analyzer.analyze(invoice, po, dup, None, history, [], [])


def test_groq_invalid_json_response_raises_validation_error(test_settings: AgentSettings) -> None:
    """Scenario 13: Invalid Groq response fails Pydantic validation safely."""
    fake_sdk = FakeGroqSDK(responses=["not valid json at all"])
    analyzer = GroqInvoiceAnalyzer(settings=test_settings, client=fake_sdk)
    invoice, po, dup, history = _sample_inputs()

    with pytest.raises(GroqResponseValidationError):
        analyzer.analyze(invoice, po, dup, None, history, [], [])


def test_groq_schema_mismatch_raises_validation_error(test_settings: AgentSettings) -> None:
    """Scenario 13b: Valid JSON missing required fields is rejected by Pydantic."""
    fake_sdk = FakeGroqSDK(responses=['{"unexpected_field": 123}'])
    analyzer = GroqInvoiceAnalyzer(settings=test_settings, client=fake_sdk)
    invoice, po, dup, history = _sample_inputs()

    with pytest.raises(GroqResponseValidationError):
        analyzer.analyze(invoice, po, dup, None, history, [], [])


def test_groq_timeout_retries_and_raises_timeout_error(
    test_settings: AgentSettings,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Scenario 14: Groq timeout retries up to configured limit and raises GroqTimeoutError."""
    monkeypatch.setattr("agent.groq_client.time.sleep", lambda _: None)
    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    timeout_exc = APITimeoutError(request=req)
    fake_sdk = FakeGroqSDK(responses=[timeout_exc, timeout_exc])
    analyzer = GroqInvoiceAnalyzer(settings=test_settings, client=fake_sdk)
    invoice, po, dup, history = _sample_inputs()

    with pytest.raises(GroqTimeoutError):
        analyzer.analyze(invoice, po, dup, None, history, [], [])
    assert len(fake_sdk.calls) == 2


def test_groq_valid_structured_output(test_settings: AgentSettings) -> None:
    """Validated structured output parses into GroqAnalysisOutput."""
    fake_sdk = FakeGroqSDK()
    analyzer = GroqInvoiceAnalyzer(settings=test_settings, client=fake_sdk)
    invoice, po, dup, history = _sample_inputs()

    result = analyzer.analyze(invoice, po, dup, None, history, ["Require PO on invoices > $500"], [])
    assert isinstance(result, GroqAnalysisOutput)
    assert result.suggested_recommendation == "APPROVE"


@pytest.mark.skipif(
    not os.getenv("GROQ_API_KEY") or os.getenv("RUN_LIVE_TESTS") != "1",
    reason="Set GROQ_API_KEY and RUN_LIVE_TESTS=1 to run live Groq integration test.",
)
def test_groq_live_connection() -> None:
    """Live Groq test executed only when real credentials and RUN_LIVE_TESTS=1 are set."""
    analyzer = GroqInvoiceAnalyzer()
    health = analyzer.check_health()
    assert health.status == "healthy"
    invoice, po, dup, history = _sample_inputs()
    result = analyzer.analyze(invoice, po, dup, None, history, [], [])
    assert isinstance(result, GroqAnalysisOutput)
