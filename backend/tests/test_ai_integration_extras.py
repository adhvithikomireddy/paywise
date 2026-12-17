"""Tests for integrated health details, policy seeding, outbox retry endpoint, and fallback honesty."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import get_settings
from app.integrations.hindsight_client import MockHindsightAdapter
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.vendor import Vendor
from app.routers.agent import get_agent_service
from app.services.groq_service import GroqAgentService
from app.services.hindsight_service import HindsightService


def test_detailed_health_endpoint_reports_all_components(client: TestClient) -> None:
    resp = client.get("/health/details")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "healthy"
    components = body["components"]
    assert components["application"]["status"] == "healthy"
    assert components["database"]["status"] == "healthy"
    assert "groq" in components
    assert "hindsight" in components


def test_hindsight_company_policy_seeding_and_retrieval() -> None:
    mock_adapter = MockHindsightAdapter()
    service = HindsightService(get_settings(), adapter=mock_adapter)

    results = service.seed_default_company_policies()
    assert len(results) == 3
    assert all(r.success for r in results)

    bundle = service.retrieve_vendor_memories(
        vendor_id="vnd-policy-check",
        vendor_name="Policy Check Vendor",
        context_query="invoice approval threshold",
    )
    assert len(bundle.company_payment_policies) == 3
    assert len(bundle.previous_vendor_issues) == 0


def test_clean_invoice_fallback_requires_review_when_groq_unavailable(
    client: TestClient,
    db_session: Session,
) -> None:
    vendor = Vendor(
        id="vnd-fb-clean",
        vendor_name="Clean Fallback Vendor",
        vendor_code="CFV-1",
        bank_account_last4="1111",
    )
    inv = Invoice(
        id="inv-fb-clean",
        invoice_number="INV-FB-CLEAN",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        total_amount=500.0,
        currency="USD",
        status="NEEDS_REVIEW",
    )
    db_session.add_all([vendor, inv])
    db_session.commit()

    settings = get_settings()
    service = GroqAgentService(
        settings=settings,
        hindsight_service=HindsightService(settings, adapter=MockHindsightAdapter()),
    )
    client.app.dependency_overrides[get_agent_service] = lambda: service
    try:
        resp = client.post("/api/agent/analyze", json={"invoice_id": inv.id})
    finally:
        client.app.dependency_overrides.pop(get_agent_service, None)

    assert resp.status_code == 200
    body = resp.json()
    assert body["is_fallback"] is True
    assert body["recommendation"] == "NEEDS_REVIEW"


def test_retry_memories_endpoint(client: TestClient, db_session: Session) -> None:
    vendor = Vendor(id="vnd-retry-ep", vendor_name="Retry Endpoint Co", vendor_code="REC-1")
    inv = Invoice(
        id="inv-retry-ep",
        invoice_number="INV-RETRY-1",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        total_amount=100.0,
        status="NEEDS_REVIEW",
    )
    exc = InvoiceException(
        id="exc-retry-ep",
        invoice_id=inv.id,
        exception_category="PRICE_VARIANCE",
        exception_severity="LOW",
        exception_summary="Minor variance",
        status="OPEN",
    )
    db_session.add_all([vendor, inv, exc])
    db_session.commit()

    resp = client.post("/api/agent/retry-memories")
    assert resp.status_code == 200
    assert resp.json() == {"retriedSucceeded": 0}
