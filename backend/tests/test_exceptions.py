"""Tests for exception querying, deduplication, and vendor history endpoint."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.purchase_order import PurchaseOrder
from app.models.resolution import Resolution
from app.models.vendor import Vendor
from app.services.exception_service import sync_exceptions_for_invoice
from app.services.po_matching_service import DetectedDiscrepancy


def test_exceptions_list_filter_and_detail(client: TestClient, db_session: Session) -> None:
    vendor = Vendor(
        id="vnd-exc-1",
        vendor_name="Apex Materials",
        vendor_code="APX-10",
        payment_terms="Net 30",
        bank_account_last4="1122",
    )
    po = PurchaseOrder(
        id="po-exc-1",
        po_number="PO-9001",
        vendor_id=vendor.id,
        total_amount=500.0,
        currency="USD",
        status="OPEN",
    )
    inv = Invoice(
        id="inv-exc-1",
        invoice_number="INV-9001",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        po_number="PO-9001",
        po_amount=500.0,
        total_amount=750.0,
        currency="USD",
        status="NEEDS_REVIEW",
        risk_score=65,
        risk_level="MEDIUM",
    )
    db_session.add_all([vendor, po, inv])
    db_session.flush()

    discrepancies = [
        DetectedDiscrepancy(
            category="TOTAL_AMOUNT_MISMATCH",
            severity="HIGH",
            summary="Invoice exceeds PO by $250.00",
            details={"variance": 250.0},
        )
    ]
    sync_exceptions_for_invoice(db_session, inv, discrepancies)
    # Re-running sync must not duplicate active exceptions
    sync_exceptions_for_invoice(db_session, inv, discrepancies)
    db_session.commit()

    list_resp = client.get(
        "/api/exceptions",
        params={"status": "OPEN", "severity": "HIGH", "category": "TOTAL_AMOUNT_MISMATCH"},
    )
    assert list_resp.status_code == 200
    payload = list_resp.json()
    assert payload["total"] == 1
    exc_id = payload["items"][0]["id"]

    detail_resp = client.get(f"/api/exceptions/{exc_id}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["invoice"]["invoiceNumber"] == "INV-9001"
    assert detail["vendor"]["vendorCode"] == "APX-10"
    assert detail["resolutions"] == []


def test_unknown_exception_returns_404(client: TestClient) -> None:
    resp = client.get("/api/exceptions/exc-missing")
    assert resp.status_code == 404


def test_vendor_history_endpoint(client: TestClient, db_session: Session) -> None:
    vendor = Vendor(
        id="vnd-hist-1",
        vendor_name="Beacon Supply Co",
        vendor_code="BCN-01",
        payment_terms="Net 30",
        bank_account_last4="5566",
    )
    inv = Invoice(
        id="inv-hist-1",
        invoice_number="INV-H-01",
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        total_amount=800.0,
        risk_score=40,
        risk_level="MEDIUM",
        status="REJECTED",
    )
    exc = InvoiceException(
        id="exc-hist-1",
        invoice_id=inv.id,
        exception_category="PRICE_VARIANCE",
        exception_severity="MEDIUM",
        exception_summary="Unit price 15% above PO",
        status="REJECTED",
    )
    res = Resolution(
        id="res-hist-1",
        exception_id=exc.id,
        decision="rejected",
        resolution_notes="Vendor billed unapproved price tier.",
        actual_cause="Unapproved Price Increase",
        verification_status="Verified by Finance",
        hindsight_retained=False,
        hindsight_status="SKIPPED",
    )
    db_session.add_all([vendor, inv, exc, res])
    db_session.commit()

    resp = client.get(f"/api/vendors/{vendor.id}/history")
    assert resp.status_code == 200
    body = resp.json()
    assert body["vendor"]["vendorName"] == "Beacon Supply Co"
    assert len(body["previousInvoices"]) == 1
    assert len(body["previousExceptions"]) == 1
    assert len(body["historicalResolutions"]) == 1
    assert body["recurringDiscrepancies"] == [{"category": "PRICE_VARIANCE", "count": 1}]
    assert body["riskInfo"]["rejectedResolutions"] == 1
