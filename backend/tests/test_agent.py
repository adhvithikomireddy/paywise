"""Tests for Groq AI agent analysis, validation, error handling, and deterministic fallback."""

import json

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import get_settings
from app.integrations.groq_client import GroqClientAdapter, GroqCompletionResult
from app.integrations.hindsight_client import MockHindsightAdapter
from app.models.invoice import Invoice
from app.models.purchase_order import PurchaseOrder
from app.models.vendor import Vendor
from app.routers.agent import get_agent_service
from app.services.groq_service import GroqAgentService
from app.services.hindsight_service import HindsightService
from app.utils.exceptions import ExternalServiceError


def _seed_invoice_for_ai(db: Session) -> Invoice:
    vendor = Vendor(
        id="vnd-ai-1",
        vendor_name="Orion Tech Supplies",
        vendor_code="ORI-01",
        payment_terms="Net 30",
        bank_account_last4="2211",
    )
    po = PurchaseOrder(
        id="po-ai-1",
        po_number="PO-AI-100",
        vendor_id=vendor.id,
        total_amount=1000.0,
        currency="USD",
        status="OPEN",
    )
    inv = Invoice(
        id="inv-ai-1",
        invoice_number="INV-AI-100",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        po_number=po.po_number,
        po_amount=1000.0,
        total_amount=1250.0,
        currency="USD",
        risk_score=30,
        risk_level="LOW",
        status="NEEDS_REVIEW",
    )
    db.add_all([vendor, po, inv])
    db.commit()
    return inv


class _FakeSuccessGroqClient(GroqClientAdapter):
    def generate_json(self, *, system_prompt: str, user_prompt: str) -> GroqCompletionResult:
        return GroqCompletionResult(
            content=json.dumps(
                {
                    "recommendation": "NEEDS_REVIEW",
                    "risk_score": 72,
                    "risk_level": "HIGH",
                    "explanation": "Invoice amount exceeds PO by 25% and vendor has a prior dispute.",
                    "reasons": [
                        "Purchase order total mismatch (+25%)",
                        "Prior billing dispute recorded for vendor",
                    ],
                    "memory_used": ["Previous dispute with Orion Tech Supplies on PO overbilling"],
                    "memory_influenced": True,
                    "influence_summary": "Historical dispute increased scrutiny on the 25% variance.",
                }
            ),
            provider="groq",
            model="llama-3.3-70b-versatile",
        )


class _FakeInvalidJsonGroqClient(GroqClientAdapter):
    def generate_json(self, *, system_prompt: str, user_prompt: str) -> GroqCompletionResult:
        return GroqCompletionResult(
            content="{not valid json",
            provider="groq",
            model="llama-3.3-70b-versatile",
        )


class _FakeTimeoutGroqClient(GroqClientAdapter):
    def generate_json(self, *, system_prompt: str, user_prompt: str) -> GroqCompletionResult:
        raise ExternalServiceError("Groq AI request timed out.", details={"reason": "timeout"})


def test_agent_analyze_valid_groq_with_memory(client: TestClient, db_session: Session) -> None:
    inv = _seed_invoice_for_ai(db_session)
    settings = get_settings()
    mock_hs_adapter = MockHindsightAdapter()
    mock_hs_adapter.retain_memory(
        bank_id="paywise-vendor-vnd-ai-1",
        content="Previous dispute with Orion Tech Supplies on PO overbilling",
        document_id="doc-1",
        context="prior issue",
        metadata={"memory_category": "previous_vendor_issues"},
        tags=["paywise"],
    )
    hs_service = HindsightService(settings=settings, adapter=mock_hs_adapter)

    service = GroqAgentService(
        settings=settings,
        groq_client=_FakeSuccessGroqClient(settings),
        hindsight_service=hs_service,
    )
    client.app.dependency_overrides[get_agent_service] = lambda: service
    try:
        resp = client.post("/api/agent/analyze", json={"invoice_id": inv.id})
    finally:
        client.app.dependency_overrides.pop(get_agent_service, None)

    assert resp.status_code == 200
    body = resp.json()
    assert body["recommendation"] == "NEEDS_REVIEW"
    assert body["risk_score"] == 72
    assert body["risk_level"] == "HIGH"
    assert body["memory_influenced"] is True
    assert body["provider"] == "groq"
    assert body["is_fallback"] is False
    assert len(body["relevant_memories"]["previous_vendor_issues"]) == 1


def test_agent_analyze_invalid_json_uses_explicit_fallback(client: TestClient, db_session: Session) -> None:
    inv = _seed_invoice_for_ai(db_session)
    settings = get_settings()
    service = GroqAgentService(
        settings=settings,
        groq_client=_FakeInvalidJsonGroqClient(settings),
        hindsight_service=HindsightService(settings=settings, adapter=MockHindsightAdapter()),
    )
    client.app.dependency_overrides[get_agent_service] = lambda: service
    try:
        resp = client.post("/api/agent/analyze", json={"invoice_id": inv.id})
    finally:
        client.app.dependency_overrides.pop(get_agent_service, None)

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_fallback"] is True
    assert body["provider"] == "deterministic_fallback"
    assert "Fallback" in body["explanation"]


def test_agent_analyze_groq_timeout_uses_explicit_fallback(client: TestClient, db_session: Session) -> None:
    inv = _seed_invoice_for_ai(db_session)
    settings = get_settings()
    service = GroqAgentService(
        settings=settings,
        groq_client=_FakeTimeoutGroqClient(settings),
        hindsight_service=HindsightService(settings=settings, adapter=MockHindsightAdapter()),
    )
    client.app.dependency_overrides[get_agent_service] = lambda: service
    try:
        resp = client.post("/api/agent/analyze", json={"invoice_id": inv.id})
    finally:
        client.app.dependency_overrides.pop(get_agent_service, None)

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_fallback"] is True
    assert body["provider"] == "deterministic_fallback"
    assert body["memory_influenced"] is False


def test_agent_analyze_groq_unavailable_no_key(client: TestClient, db_session: Session) -> None:
    inv = _seed_invoice_for_ai(db_session)
    resp = client.post("/api/agent/analyze", json={"invoice_id": inv.id})
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_fallback"] is True
    assert body["provider"] == "deterministic_fallback"


def test_agent_analyze_unknown_invoice_returns_404(client: TestClient) -> None:
    resp = client.post("/api/agent/analyze", json={"invoice_id": "inv-missing"})
    assert resp.status_code == 404
