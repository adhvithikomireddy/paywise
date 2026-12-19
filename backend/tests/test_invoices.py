"""Tests for PDF validation, extraction, OCR routing, and invoice endpoints."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.purchase_order import PurchaseOrder
from app.models.vendor import Vendor
from app.services.ocr_service import MockOCRProvider
from tests.pdf_helpers import (
    build_digital_pdf_bytes,
    build_empty_text_pdf_bytes,
    build_scanned_pdf_bytes,
)


def _seed_vendor_and_po(db: Session) -> tuple[Vendor, PurchaseOrder]:
    vendor = Vendor(
        id="vnd-test-1",
        vendor_name="Acme Cloud Services",
        vendor_code="ACME-01",
        payment_terms="Net 30",
        bank_account_last4="4821",
    )
    db.add(vendor)
    db.flush()
    po = PurchaseOrder(
        id="po-test-1",
        po_number="PO-2026-1001",
        vendor_id=vendor.id,
        total_amount=1100.00,
        currency="USD",
        status="OPEN",
        expected_line_items=[
            {"description": "Cloud Compute Nodes", "quantity": 10, "unit_price": 100.0, "total": 1000.0}
        ],
    )
    db.add(po)
    db.commit()
    return vendor, po


def test_upload_valid_digital_pdf_and_retrieve(client: TestClient, db_session: Session) -> None:
    vendor, _ = _seed_vendor_and_po(db_session)
    pdf_bytes = build_digital_pdf_bytes(
        [
            "INVOICE",
            "Vendor: Acme Cloud Services",
            "Invoice Number: INV-2026-001",
            "Invoice Date: 2026-11-10",
            "Due Date: 2026-12-10",
            "PO Number: PO-2026-1001",
            "Payment Terms: Net 30",
            "Bank Account Last 4: 4821",
            "Department: Engineering",
            "Cost Center: CC-400",
            "Cloud Compute Nodes | 10 | $100.00 | $1000.00",
            "Subtotal: $1000.00",
            "Tax: $100.00",
            "Total Amount: $1100.00",
        ]
    )

    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("../../evil/invoice.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["invoiceNumber"] == "INV-2026-001"
    assert body["vendorId"] == vendor.id
    assert body["vendorName"] == "Acme Cloud Services"
    assert body["poNumber"] == "PO-2026-1001"
    assert body["amount"] == 1100.0
    assert body["status"] == "MATCHED"
    assert body["riskLevel"] == "LOW"
    assert len(body["lineItems"]) == 1
    assert body["lineItems"][0]["invoiceQty"] == 10.0

    # List & filter invoices
    list_resp = client.get("/api/invoices", params={"status": "MATCHED", "vendor_id": vendor.id})
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    # Detail endpoint
    detail_resp = client.get(f"/api/invoices/{body['id']}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["poComparison"]["poFound"] is True


def test_upload_invalid_pdf_signature_rejected(client: TestClient) -> None:
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("fake.pdf", b"NOT_A_PDF_CONTENT", "application/pdf")},
    )
    assert resp.status_code == 400
    assert resp.json()["error"] == "INVALID_FILE"


def test_upload_unsupported_file_type_rejected(client: TestClient) -> None:
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert resp.status_code == 400
    assert resp.json()["error"] == "INVALID_FILE"


def test_upload_empty_file_rejected(client: TestClient) -> None:
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert resp.status_code == 400


def test_upload_blank_pdf_returns_extraction_error(client: TestClient) -> None:
    pdf_bytes = build_empty_text_pdf_bytes()
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("blank.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 422
    assert resp.json()["error"] == "EXTRACTION_FAILED"


def test_upload_oversized_file_rejected(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_UPLOAD_SIZE_MB", "1")
    from app.config import get_settings

    get_settings.cache_clear()
    oversized = b"%PDF-1.4\n" + (b"0" * (1024 * 1024 + 100))
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("big.pdf", oversized, "application/pdf")},
    )
    assert resp.status_code == 413
    assert resp.json()["error"] == "FILE_TOO_LARGE"
    get_settings.cache_clear()


def test_read_upload_bytes_limited_stops_early() -> None:
    """Chunked reader must abort immediately after crossing the limit without reading the whole body."""
    import asyncio
    from app.utils.exceptions import FileTooLargeError
    from app.utils.file_validator import read_upload_bytes_limited

    class _CountingUpload:
        def __init__(self, total_bytes: int) -> None:
            self.remaining = total_bytes
            self.bytes_read = 0
            self.read_calls = 0

        async def read(self, size: int = -1) -> bytes:
            self.read_calls += 1
            assert size > 0, "Expected bounded chunk reads, not unbounded read()"
            if self.remaining <= 0:
                return b""
            take = min(size, self.remaining)
            self.remaining -= take
            self.bytes_read += take
            return b"x" * take

    fake_file = _CountingUpload(total_bytes=10 * 1024 * 1024)  # 10 MB body
    with pytest.raises(FileTooLargeError):
        asyncio.run(read_upload_bytes_limited(fake_file, max_size_bytes=1024 * 1024))

    # Stops on the second 1 MB chunk (2 MB read out of 10 MB)
    assert fake_file.bytes_read == 2 * 1024 * 1024
    assert fake_file.remaining == 8 * 1024 * 1024
    assert fake_file.read_calls == 2


def test_upload_content_length_rejected_early(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MAX_UPLOAD_SIZE_MB", "1")
    from app.config import get_settings

    get_settings.cache_clear()
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("small.pdf", b"%PDF-1.4\n", "application/pdf")},
        headers={"Content-Length": str(10 * 1024 * 1024)},
    )
    assert resp.status_code == 413
    assert resp.json()["error"] == "FILE_TOO_LARGE"
    get_settings.cache_clear()


def test_scanned_pdf_without_ocr_reports_clear_error(client: TestClient) -> None:
    scanned = build_scanned_pdf_bytes()
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("scanned.pdf", scanned, "application/pdf")},
    )
    assert resp.status_code == 422
    assert "OCR" in resp.json()["detail"]


def test_scanned_pdf_with_mock_ocr_provider(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _seed_vendor_and_po(db_session)
    scanned = build_scanned_pdf_bytes()
    canned = "\n".join(
        [
            "Vendor: Acme Cloud Services",
            "Invoice Number: INV-OCR-777",
            "Invoice Date: 2026-11-12",
            "PO Number: PO-2026-1001",
            "Cloud Compute Nodes | 10 | $100.00 | $1000.00",
            "Subtotal: $1000.00",
            "Tax: $100.00",
            "Total Amount: $1100.00",
        ]
    )
    monkeypatch.setattr(
        "app.services.invoice_service.get_ocr_provider",
        lambda *_args, **_kwargs: MockOCRProvider(canned_text=canned),
    )

    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("scanned.pdf", scanned, "application/pdf")},
    )
    assert resp.status_code == 200
    assert resp.json()["invoiceNumber"] == "INV-OCR-777"


def test_incomplete_extraction_preserves_warnings_without_fabricating(client: TestClient) -> None:
    pdf_bytes = build_digital_pdf_bytes(
        [
            "Vendor: Partial Supplier LLC",
            "Subtotal: $200.00",
            "Tax: $10.00",
            "Total Amount: $250.00",
        ]
    )
    resp = client.post(
        "/api/invoices/upload",
        files={"file": ("partial.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["invoiceNumber"] == "UNKNOWN"
    assert body["poNumber"] is None
    assert body["extractionConfidence"] < 1.0
    assert any("Missing invoice number" in w for w in body["extractionWarnings"])
    assert any("Inconsistent totals" in w for w in body["extractionWarnings"])


def test_get_unknown_invoice_returns_404(client: TestClient) -> None:
    resp = client.get("/api/invoices/inv-does-not-exist")
    assert resp.status_code == 404
    assert resp.json()["error"] == "NOT_FOUND"


def test_list_invoices_and_exceptions_pagination(client: TestClient, db_session: Session) -> None:
    """GET /api/invoices and /api/exceptions respect limit/offset and return full total count."""
    from app.models.exception import InvoiceException
    from app.models.invoice import Invoice

    for i in range(3):
        inv = Invoice(
            id=f"inv-page-{i}",
            invoice_number=f"INV-PAGE-{i}",
            vendor_name="Page Vendor",
            total_amount=100.0 + i,
            status="NEEDS_REVIEW",
        )
        exc = InvoiceException(
            id=f"exc-page-{i}",
            invoice_id=inv.id,
            exception_category="PRICE_VARIANCE",
            exception_severity="LOW",
            exception_summary=f"Variance {i}",
            status="OPEN",
        )
        db_session.add_all([inv, exc])
    db_session.commit()

    inv_resp = client.get("/api/invoices", params={"limit": 2, "offset": 0})
    assert inv_resp.status_code == 200
    assert inv_resp.json()["total"] == 3
    assert len(inv_resp.json()["items"]) == 2

    inv_page2 = client.get("/api/invoices", params={"limit": 2, "offset": 2})
    assert inv_page2.status_code == 200
    assert inv_page2.json()["total"] == 3
    assert len(inv_page2.json()["items"]) == 1

    exc_resp = client.get("/api/exceptions", params={"limit": 2, "offset": 1})
    assert exc_resp.status_code == 200
    assert exc_resp.json()["total"] == 3
    assert len(exc_resp.json()["items"]) == 2

    assert client.get("/api/invoices", params={"limit": 501}).status_code == 422
    assert client.get("/api/exceptions", params={"limit": 0}).status_code == 422
