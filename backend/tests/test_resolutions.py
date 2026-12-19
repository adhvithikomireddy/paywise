"""Tests for human reviewer resolutions, Hindsight memory isolation, and failure resilience."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import get_settings
from app.integrations.hindsight_client import HindsightAdapter, MemoryItem, MockHindsightAdapter, RetentionResult
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.resolution import Resolution
from app.models.vendor import Vendor
from app.routers.exceptions import get_hindsight_service
from app.services.hindsight_service import HindsightService
from app.services.resolution_service import retry_pending_retentions
from app.utils.exceptions import ExternalServiceError


def _seed_exception(db: Session, suffix: str = "1") -> tuple[Vendor, Invoice, InvoiceException]:
    vendor = Vendor(
        id=f"vnd-res-{suffix}",
        vendor_name=f"Vendor {suffix}",
        vendor_code=f"V{suffix}",
        payment_terms="Net 30",
        bank_account_last4="7788",
    )
    inv = Invoice(
        id=f"inv-res-{suffix}",
        invoice_number=f"INV-RES-{suffix}",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        total_amount=500.0,
        status="NEEDS_REVIEW",
    )
    exc = InvoiceException(
        id=f"exc-res-{suffix}",
        invoice_id=inv.id,
        exception_category="PRICE_VARIANCE",
        exception_severity="MEDIUM",
        exception_summary="Price differs by 5%",
        status="OPEN",
    )
    db.add_all([vendor, inv, exc])
    db.commit()
    return vendor, inv, exc


class _FailingHindsightAdapter(HindsightAdapter):
    provider_name = "hindsight"

    def recall_memories(self, *, bank_id: str, query: str) -> list[MemoryItem]:
        raise ExternalServiceError("Hindsight unreachable")

    def retain_memory(self, **_kwargs) -> RetentionResult:
        return RetentionResult(
            success=False,
            provider="hindsight",
            status="FAILED",
            error="Connection refused",
        )


def test_resolve_approve_reject_and_more_info(client: TestClient, db_session: Session) -> None:
    _, _, exc1 = _seed_exception(db_session, "1")
    _, _, exc2 = _seed_exception(db_session, "2")
    _, _, exc3 = _seed_exception(db_session, "3")

    mock_adapter = MockHindsightAdapter()
    hs_service = HindsightService(get_settings(), adapter=mock_adapter)
    client.app.dependency_overrides[get_hindsight_service] = lambda: hs_service
    try:
        r1 = client.post(
            f"/api/exceptions/{exc1.id}/resolve",
            json={
                "decision": "approved",
                "resolution_notes": "Contract price update confirmed.",
                "actual_cause": "Approved Contract Amendment",
                "verification_status": "Verified by Finance",
            },
        )
        r2 = client.post(
            f"/api/exceptions/{exc2.id}/resolve",
            json={
                "decision": "rejected",
                "resolution_notes": "Duplicate charge rejected.",
                "actual_cause": "Unauthorized Price Increase",
                "verification_status": "Verified by Finance",
            },
        )
        r3 = client.post(
            f"/api/exceptions/{exc3.id}/resolve",
            json={
                "decision": "needs_more_information",
                "resolution_notes": "Requested signed delivery receipt.",
                "actual_cause": "Missing Supporting Documentation",
                "verification_status": "Pending Vendor Confirmation",
            },
        )
    finally:
        client.app.dependency_overrides.pop(get_hindsight_service, None)

    assert r1.status_code == 200
    assert r1.json()["exceptionStatus"] == "RESOLVED"
    assert r1.json()["invoiceStatus"] == "APPROVED"
    assert r1.json()["hindsightRetained"] is True
    assert r1.json()["hindsightStatus"] == "MOCK_RETAINED"

    assert r2.status_code == 200
    assert r2.json()["exceptionStatus"] == "REJECTED"
    assert r2.json()["invoiceStatus"] == "REJECTED"

    assert r3.status_code == 200
    assert r3.json()["exceptionStatus"] == "NEEDS_MORE_INFORMATION"
    assert r3.json()["invoiceStatus"] == "NEEDS_MORE_INFORMATION"
    assert r3.json()["hindsightRetained"] is False
    assert r3.json()["hindsightStatus"] == "SKIPPED"

    # Verify vendor isolation in mock Hindsight banks
    v1_mem = hs_service.retrieve_vendor_memories(vendor_id="vnd-res-1", vendor_name="Vendor 1", context_query="price")
    v2_mem = hs_service.retrieve_vendor_memories(vendor_id="vnd-res-2", vendor_name="Vendor 2", context_query="price")
    assert len(v1_mem.historical_approval_decisions) == 1
    assert len(v2_mem.previous_vendor_issues) == 1
    assert v1_mem.historical_approval_decisions != v2_mem.previous_vendor_issues


def test_resolve_persists_even_when_hindsight_fails_and_supports_retry(
    client: TestClient, db_session: Session
) -> None:
    _, _, exc = _seed_exception(db_session, "fail")
    failing_service = HindsightService(get_settings(), adapter=_FailingHindsightAdapter())
    client.app.dependency_overrides[get_hindsight_service] = lambda: failing_service
    try:
        resp = client.post(
            f"/api/exceptions/{exc.id}/resolve",
            json={
                "decision": "approved",
                "resolution_notes": "Verified offline.",
                "actual_cause": "PO Variance",
                "verification_status": "Verified by Finance",
            },
        )
    finally:
        client.app.dependency_overrides.pop(get_hindsight_service, None)

    assert resp.status_code == 200
    body = resp.json()
    assert body["exceptionStatus"] == "RESOLVED"
    assert body["hindsightRetained"] is False
    assert body["hindsightStatus"] == "FAILED"

    # Verify persisted in SQLite
    db_res = db_session.query(Resolution).filter(Resolution.id == body["id"]).first()
    assert db_res is not None
    assert db_res.decision == "approved"

    # Retry outbox with healthy adapter succeeds
    healthy_service = HindsightService(get_settings(), adapter=MockHindsightAdapter())
    retried = retry_pending_retentions(db_session, get_settings(), hindsight_service=healthy_service)
    assert retried == 1
    db_session.refresh(db_res)
    assert db_res.hindsight_retained is True
    assert db_res.hindsight_status == "MOCK_RETAINED"


def test_resolve_invalid_decision_and_unknown_exception(client: TestClient, db_session: Session) -> None:
    _, _, exc = _seed_exception(db_session, "inv")
    bad = client.post(
        f"/api/exceptions/{exc.id}/resolve",
        json={
            "decision": "auto_pay",
            "resolution_notes": "bad",
            "actual_cause": "bad",
            "verification_status": "Verified by Finance",
        },
    )
    assert bad.status_code == 422

    missing = client.post(
        "/api/exceptions/exc-unknown/resolve",
        json={
            "decision": "approved",
            "resolution_notes": "ok",
            "actual_cause": "ok",
            "verification_status": "Verified by Finance",
        },
    )
    assert missing.status_code == 404


def test_resolve_conflict_on_already_resolved_exception(client: TestClient, db_session: Session) -> None:
    """A second resolve on a RESOLVED/REJECTED exception returns 409 and creates no extra row."""
    _, _, exc = _seed_exception(db_session, "dup-resolve")
    mock_adapter = MockHindsightAdapter()
    hs_service = HindsightService(get_settings(), adapter=mock_adapter)
    client.app.dependency_overrides[get_hindsight_service] = lambda: hs_service
    try:
        first = client.post(
            f"/api/exceptions/{exc.id}/resolve",
            json={
                "decision": "approved",
                "resolution_notes": "First valid approval.",
                "actual_cause": "Approved Contract Amendment",
                "verification_status": "Verified by Finance",
            },
        )
        second = client.post(
            f"/api/exceptions/{exc.id}/resolve",
            json={
                "decision": "rejected",
                "resolution_notes": "Conflicting second click.",
                "actual_cause": "Duplicate Invoice Submission",
                "verification_status": "Verified by Finance",
            },
        )
    finally:
        client.app.dependency_overrides.pop(get_hindsight_service, None)

    assert first.status_code == 200
    assert second.status_code == 409
    assert db_session.query(Resolution).filter(Resolution.exception_id == exc.id).count() == 1


def test_needs_more_information_can_be_resolved_later(client: TestClient, db_session: Session) -> None:
    """NEEDS_MORE_INFORMATION stays open for a final human decision."""
    _, _, exc = _seed_exception(db_session, "nmi-followup")
    mock_adapter = MockHindsightAdapter()
    hs_service = HindsightService(get_settings(), adapter=mock_adapter)
    client.app.dependency_overrides[get_hindsight_service] = lambda: hs_service
    try:
        first = client.post(
            f"/api/exceptions/{exc.id}/resolve",
            json={
                "decision": "needs_more_information",
                "resolution_notes": "Waiting on vendor credit memo.",
                "actual_cause": "Missing Supporting Documentation",
                "verification_status": "Pending Vendor Confirmation",
            },
        )
        second = client.post(
            f"/api/exceptions/{exc.id}/resolve",
            json={
                "decision": "approved",
                "resolution_notes": "Vendor provided signed confirmation.",
                "actual_cause": "Approved Contract Amendment",
                "verification_status": "Verified with Procurement / Ops",
            },
        )
    finally:
        client.app.dependency_overrides.pop(get_hindsight_service, None)

    assert first.status_code == 200
    assert first.json()["hindsightStatus"] == "SKIPPED"
    assert second.status_code == 200
    assert second.json()["exceptionStatus"] == "RESOLVED"
    assert second.json()["hindsightRetained"] is True


def test_resolve_rejects_invalid_verification_status_and_overlong_fields(
    client: TestClient, db_session: Session
) -> None:
    """Invalid verification_status or over-long text fields return 422."""
    _, _, exc = _seed_exception(db_session, "validation")

    bad_status = client.post(
        f"/api/exceptions/{exc.id}/resolve",
        json={
            "decision": "approved",
            "resolution_notes": "Looks fine.",
            "actual_cause": "PO Variance",
            "verification_status": "Totally Made Up Status",
        },
    )
    assert bad_status.status_code == 422

    overlong_notes = client.post(
        f"/api/exceptions/{exc.id}/resolve",
        json={
            "decision": "approved",
            "resolution_notes": "x" * 2001,
            "actual_cause": "PO Variance",
            "verification_status": "Verified by Finance",
        },
    )
    assert overlong_notes.status_code == 422


def test_hindsight_retrieval_failure_handled_gracefully() -> None:
    hs = HindsightService(get_settings(), adapter=_FailingHindsightAdapter())
    bundle = hs.retrieve_vendor_memories(vendor_id="v-1", vendor_name="Test", context_query="dispute")
    assert bundle.retrieval_success is False
    assert bundle.has_memories is False
    assert bundle.error is not None
