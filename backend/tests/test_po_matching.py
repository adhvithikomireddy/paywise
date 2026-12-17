"""Tests for deterministic PO matching, duplicate detection, and risk scoring."""

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.invoice import Invoice
from app.models.invoice_line_item import InvoiceLineItem
from app.models.purchase_order import PurchaseOrder
from app.models.vendor import Vendor
from app.services.po_matching_service import POMatchingService
from app.services.risk_engine import RiskEngine


def _setup_base_vendor_and_po(db: Session) -> tuple[Vendor, Vendor, PurchaseOrder]:
    v1 = Vendor(
        id="vnd-1",
        vendor_name="Northstar Logistics",
        vendor_code="NSL-01",
        payment_terms="Net 30",
        bank_account_last4="9012",
    )
    v2 = Vendor(
        id="vnd-2",
        vendor_name="Summit Industrial",
        vendor_code="SUM-02",
        payment_terms="Net 45",
        bank_account_last4="3344",
    )
    db.add_all([v1, v2])
    db.flush()

    po = PurchaseOrder(
        id="po-1",
        po_number="PO-5001",
        vendor_id=v1.id,
        total_amount=1000.00,
        currency="USD",
        status="OPEN",
        expected_line_items=[
            {"description": "Freight Pallets", "quantity": 10.0, "unit_price": 100.0, "total": 1000.0}
        ],
    )
    db.add(po)
    db.commit()
    return v1, v2, po


def _create_invoice(db: Session, **kwargs) -> Invoice:
    line_items = kwargs.pop("line_items", [])
    inv = Invoice(**kwargs)
    db.add(inv)
    db.flush()
    for li in line_items:
        db.add(InvoiceLineItem(invoice_id=inv.id, **li))
    db.commit()
    db.refresh(inv)
    return inv


def test_po_exact_match(db_session: Session) -> None:
    v1, _, po = _setup_base_vendor_and_po(db_session)
    inv = _create_invoice(
        db_session,
        invoice_number="INV-5001",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number=po.po_number,
        total_amount=1000.0,
        currency="USD",
        bank_last4="9012",
        line_items=[
            {
                "description": "Freight Pallets",
                "invoice_quantity": 10.0,
                "invoice_unit_price": 100.0,
                "invoice_total": 1000.0,
            }
        ],
    )
    matcher = POMatchingService(get_settings())
    result = matcher.match_invoice(db_session, inv)
    risk = RiskEngine().score_invoice(db_session, inv, result)

    assert result.po_found is True
    assert result.discrepancies == []
    assert risk.risk_score == 0
    assert risk.risk_level == "LOW"


def test_po_amount_quantity_and_price_mismatches(db_session: Session) -> None:
    v1, _, po = _setup_base_vendor_and_po(db_session)
    inv = _create_invoice(
        db_session,
        invoice_number="INV-5002",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number=po.po_number,
        total_amount=1440.0,
        currency="USD",
        bank_last4="9012",
        line_items=[
            {
                "description": "Freight Pallets",
                "invoice_quantity": 12.0,
                "invoice_unit_price": 120.0,
                "invoice_total": 1440.0,
            }
        ],
    )
    result = POMatchingService(get_settings()).match_invoice(db_session, inv)
    cats = {d.category for d in result.discrepancies}
    assert {"PRICE_VARIANCE", "QUANTITY_VARIANCE", "TOTAL_AMOUNT_MISMATCH"}.issubset(cats)

    risk = RiskEngine().score_invoice(db_session, inv, result)
    assert risk.risk_score >= 50
    assert risk.risk_level in {"MEDIUM", "HIGH"}


def test_vendor_mismatch_and_currency_mismatch(db_session: Session) -> None:
    _, v2, po = _setup_base_vendor_and_po(db_session)
    inv = _create_invoice(
        db_session,
        invoice_number="INV-5003",
        vendor_id=v2.id,
        vendor_name=v2.vendor_name,
        po_number=po.po_number,
        total_amount=1000.0,
        currency="EUR",
    )
    result = POMatchingService(get_settings()).match_invoice(db_session, inv)
    cats = {d.category for d in result.discrepancies}
    assert "VENDOR_MISMATCH" in cats
    assert "CURRENCY_MISMATCH" in cats


def test_missing_po_detected(db_session: Session) -> None:
    v1, _, _ = _setup_base_vendor_and_po(db_session)
    inv = _create_invoice(
        db_session,
        invoice_number="INV-5004",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number="PO-UNKNOWN-999",
        total_amount=500.0,
        currency="USD",
    )
    result = POMatchingService(get_settings()).match_invoice(db_session, inv)
    assert result.po_found is False
    assert [d.category for d in result.discrepancies] == ["MISSING_PO"]


def test_duplicate_invoice_and_bank_detail_mismatch(db_session: Session) -> None:
    v1, _, po = _setup_base_vendor_and_po(db_session)
    _create_invoice(
        db_session,
        invoice_number="INV-DUP-100",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number=po.po_number,
        total_amount=1000.0,
        currency="USD",
        bank_last4="9012",
    )
    duplicate = _create_invoice(
        db_session,
        invoice_number="INV-DUP-100",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number=po.po_number,
        total_amount=1000.0,
        currency="USD",
        bank_last4="6677",
    )
    result = POMatchingService(get_settings()).match_invoice(db_session, duplicate)
    cats = {d.category for d in result.discrepancies}
    assert "DUPLICATE_INVOICE" in cats
    assert "BANK_DETAIL_MISMATCH" in cats

    risk = RiskEngine().score_invoice(db_session, duplicate, result)
    assert risk.risk_score == 100
    assert risk.risk_level == "HIGH"


def test_unsupported_charge_line_item_detected(db_session: Session) -> None:
    v1, _, po = _setup_base_vendor_and_po(db_session)
    inv = _create_invoice(
        db_session,
        invoice_number="INV-5006",
        vendor_id=v1.id,
        vendor_name=v1.vendor_name,
        po_number=po.po_number,
        total_amount=1250.0,
        currency="USD",
        line_items=[
            {
                "description": "Freight Pallets",
                "invoice_quantity": 10.0,
                "invoice_unit_price": 100.0,
                "invoice_total": 1000.0,
            },
            {
                "description": "Expedite Rush Surcharge",
                "invoice_quantity": 1.0,
                "invoice_unit_price": 250.0,
                "invoice_total": 250.0,
            },
        ],
    )
    result = POMatchingService(get_settings()).match_invoice(db_session, inv)
    cats = {d.category for d in result.discrepancies}
    assert "UNSUPPORTED_CHARGE" in cats
    assert "TOTAL_AMOUNT_MISMATCH" in cats
