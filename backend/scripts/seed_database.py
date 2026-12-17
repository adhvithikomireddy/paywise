"""Standalone development seed script for PayWise AI.

Populates realistic demo vendors, Purchase Orders, historical invoices,
exceptions, and verified reviewer resolutions covering all 6 scenarios:
1. Perfect invoice and PO match
2. Invoice amount mismatch
3. Unsupported additional charge
4. Duplicate invoice
5. Vendor bank detail mismatch
6. Previous vendor dispute

Also generates matching sample PDFs in `scripts/sample_pdfs/` for live upload testing.
Never run automatically in production (`APP_ENV=production` is blocked unless --force).
"""

import argparse
import sys
from pathlib import Path

import pymupdf as fitz

# Allow running directly as `python scripts/seed_database.py`
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.invoice_line_item import InvoiceLineItem
from app.models.purchase_order import PurchaseOrder
from app.models.resolution import Resolution
from app.models.vendor import Vendor


def _write_sample_pdf(path: Path, lines: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    y = 50
    for line in lines:
        page.insert_text((45, y), line, fontsize=10.5, fontname="helv")
        y += 16
    doc.save(str(path))
    doc.close()


def generate_sample_pdfs() -> list[Path]:
    """Generate realistic PDF invoices for manual upload testing."""
    out_dir = BACKEND_ROOT / "scripts" / "sample_pdfs"
    specs = {
        "01_perfect_match.pdf": [
            "INVOICE",
            "Vendor: Apex Cloud Infrastructure",
            "Invoice Number: INV-LIVE-101",
            "Invoice Date: 2026-12-10",
            "Due Date: 2027-01-09",
            "PO Number: PO-2026-101",
            "Payment Terms: Net 30",
            "Bank Account Last 4: 4821",
            "Department: Platform Engineering",
            "Cost Center: CC-101",
            "Dedicated GPU Nodes | 10 | $450.00 | $4500.00",
            "Subtotal: $4500.00",
            "Tax: $0.00",
            "Total Amount: $4500.00",
        ],
        "02_amount_mismatch.pdf": [
            "INVOICE",
            "Vendor: Northstar Logistics Group",
            "Invoice Number: INV-LIVE-202",
            "Invoice Date: 2026-12-11",
            "Due Date: 2027-01-10",
            "PO Number: PO-2026-202",
            "Payment Terms: Net 30",
            "Bank Account Last 4: 7390",
            "Department: Supply Chain",
            "Cost Center: CC-205",
            "Regional Pallet Freight | 20 | $240.00 | $4800.00",
            "Subtotal: $4800.00",
            "Tax: $0.00",
            "Total Amount: $4800.00",
        ],
        "03_unsupported_charge.pdf": [
            "INVOICE",
            "Vendor: Summit Office Solutions",
            "Invoice Number: INV-LIVE-303",
            "Invoice Date: 2026-12-12",
            "PO Number: PO-2026-303",
            "Bank Account Last 4: 1184",
            "Ergonomic Workstations | 5 | $600.00 | $3000.00",
            "Expedite Rush Handling Fee | 1 | $350.00 | $350.00",
            "Subtotal: $3350.00",
            "Tax: $0.00",
            "Total Amount: $3350.00",
        ],
        "04_duplicate_invoice.pdf": [
            "INVOICE",
            "Vendor: Apex Cloud Infrastructure",
            "Invoice Number: INV-SEED-1001",
            "Invoice Date: 2026-12-01",
            "PO Number: PO-2026-101",
            "Bank Account Last 4: 4821",
            "Dedicated GPU Nodes | 10 | $450.00 | $4500.00",
            "Subtotal: $4500.00",
            "Tax: $0.00",
            "Total Amount: $4500.00",
        ],
        "05_bank_detail_mismatch.pdf": [
            "INVOICE",
            "Vendor: Meridian Security Partners",
            "Invoice Number: INV-LIVE-505",
            "Invoice Date: 2026-12-14",
            "PO Number: PO-2026-505",
            "Bank Account Last 4: 9999",
            "Annual SOC2 Audit Retainer | 1 | $12000.00 | $12000.00",
            "Subtotal: $12000.00",
            "Tax: $0.00",
            "Total Amount: $12000.00",
        ],
    }
    paths: list[Path] = []
    for filename, lines in specs.items():
        target = out_dir / filename
        _write_sample_pdf(target, lines)
        paths.append(target)
    return paths


def seed_database(force: bool = False) -> None:
    """Populate demo vendors, POs, invoices, exceptions, and historical resolutions."""
    settings = get_settings()
    if settings.app_env.lower() == "production" and not force:
        raise RuntimeError("Refusing to seed production database without --force.")

    init_db()
    db = SessionLocal()
    try:
        if db.query(Vendor).filter(Vendor.id == "vnd-seed-apex").first() and not force:
            print("Database already contains seed records. Skipping duplicate seed.")
            return

        vendors = [
            Vendor(
                id="vnd-seed-apex",
                vendor_name="Apex Cloud Infrastructure",
                vendor_code="APEX-001",
                payment_terms="Net 30",
                bank_account_last4="4821",
                address="400 Market St, San Francisco, CA",
            ),
            Vendor(
                id="vnd-seed-northstar",
                vendor_name="Northstar Logistics Group",
                vendor_code="NSLG-002",
                payment_terms="Net 30",
                bank_account_last4="7390",
                address="880 Freight Way, Chicago, IL",
            ),
            Vendor(
                id="vnd-seed-summit",
                vendor_name="Summit Office Solutions",
                vendor_code="SUMM-003",
                payment_terms="Net 45",
                bank_account_last4="1184",
                address="120 Commerce Blvd, Austin, TX",
            ),
            Vendor(
                id="vnd-seed-meridian",
                vendor_name="Meridian Security Partners",
                vendor_code="MRDN-004",
                payment_terms="Net 30",
                bank_account_last4="5520",
                address="55 Liberty St, New York, NY",
            ),
        ]
        for v in vendors:
            db.merge(v)
        db.flush()

        pos = [
            PurchaseOrder(
                id="po-seed-101",
                po_number="PO-2026-101",
                vendor_id="vnd-seed-apex",
                total_amount=4500.00,
                currency="USD",
                status="OPEN",
                expected_line_items=[
                    {"description": "Dedicated GPU Nodes", "quantity": 10.0, "unit_price": 450.0, "total": 4500.0}
                ],
            ),
            PurchaseOrder(
                id="po-seed-202",
                po_number="PO-2026-202",
                vendor_id="vnd-seed-northstar",
                total_amount=4000.00,
                currency="USD",
                status="OPEN",
                expected_line_items=[
                    {"description": "Regional Pallet Freight", "quantity": 20.0, "unit_price": 200.0, "total": 4000.0}
                ],
            ),
            PurchaseOrder(
                id="po-seed-303",
                po_number="PO-2026-303",
                vendor_id="vnd-seed-summit",
                total_amount=3000.00,
                currency="USD",
                status="OPEN",
                expected_line_items=[
                    {"description": "Ergonomic Workstations", "quantity": 5.0, "unit_price": 600.0, "total": 3000.0}
                ],
            ),
            PurchaseOrder(
                id="po-seed-505",
                po_number="PO-2026-505",
                vendor_id="vnd-seed-meridian",
                total_amount=12000.00,
                currency="USD",
                status="OPEN",
                expected_line_items=[
                    {"description": "Annual SOC2 Audit Retainer", "quantity": 1.0, "unit_price": 12000.0, "total": 12000.0}
                ],
            ),
        ]
        for po in pos:
            db.merge(po)
        db.flush()

        # Seed demo invoices covering all 6 scenarios
        demo_invoices = [
            Invoice(
                id="inv-seed-1001",
                invoice_number="INV-SEED-1001",
                vendor_id="vnd-seed-apex",
                vendor_name="Apex Cloud Infrastructure",
                vendor_code="APEX-001",
                invoice_date="2026-11-15",
                due_date="2026-12-15",
                subtotal=4500.0,
                tax=0.0,
                total_amount=4500.0,
                currency="USD",
                po_number="PO-2026-101",
                po_amount=4500.0,
                department="Platform Engineering",
                cost_center="CC-101",
                payment_terms="Net 30",
                bank_last4="4821",
                expected_bank_last4="4821",
                submitted_by="Seed Demo",
                status="MATCHED",
                risk_score=0,
                risk_level="LOW",
                is_demo=True,
            ),
            Invoice(
                id="inv-seed-1002",
                invoice_number="INV-SEED-1002",
                vendor_id="vnd-seed-northstar",
                vendor_name="Northstar Logistics Group",
                vendor_code="NSLG-002",
                invoice_date="2026-11-18",
                due_date="2026-12-18",
                subtotal=4800.0,
                tax=0.0,
                total_amount=4800.0,
                currency="USD",
                po_number="PO-2026-202",
                po_amount=4000.0,
                department="Supply Chain",
                cost_center="CC-205",
                payment_terms="Net 30",
                bank_last4="7390",
                expected_bank_last4="7390",
                submitted_by="Seed Demo",
                status="NEEDS_REVIEW",
                risk_score=53,
                risk_level="MEDIUM",
                is_demo=True,
            ),
            Invoice(
                id="inv-seed-1003",
                invoice_number="INV-SEED-1003",
                vendor_id="vnd-seed-summit",
                vendor_name="Summit Office Solutions",
                vendor_code="SUMM-003",
                invoice_date="2026-11-20",
                due_date="2027-01-04",
                subtotal=3350.0,
                tax=0.0,
                total_amount=3350.0,
                currency="USD",
                po_number="PO-2026-303",
                po_amount=3000.0,
                department="Workplace Ops",
                cost_center="CC-310",
                payment_terms="Net 45",
                bank_last4="1184",
                expected_bank_last4="1184",
                submitted_by="Seed Demo",
                status="NEEDS_REVIEW",
                risk_score=60,
                risk_level="MEDIUM",
                is_demo=True,
            ),
            Invoice(
                id="inv-seed-1004",
                invoice_number="INV-SEED-1001",
                vendor_id="vnd-seed-apex",
                vendor_name="Apex Cloud Infrastructure",
                vendor_code="APEX-001",
                invoice_date="2026-11-22",
                due_date="2026-12-22",
                subtotal=4500.0,
                tax=0.0,
                total_amount=4500.0,
                currency="USD",
                po_number="PO-2026-101",
                po_amount=4500.0,
                department="Platform Engineering",
                cost_center="CC-101",
                payment_terms="Net 30",
                bank_last4="4821",
                expected_bank_last4="4821",
                submitted_by="Seed Demo",
                status="NEEDS_REVIEW",
                risk_score=55,
                risk_level="MEDIUM",
                is_demo=True,
            ),
            Invoice(
                id="inv-seed-1005",
                invoice_number="INV-SEED-1005",
                vendor_id="vnd-seed-meridian",
                vendor_name="Meridian Security Partners",
                vendor_code="MRDN-004",
                invoice_date="2026-11-25",
                due_date="2026-12-25",
                subtotal=12000.0,
                tax=0.0,
                total_amount=12000.0,
                currency="USD",
                po_number="PO-2026-505",
                po_amount=12000.0,
                department="Security",
                cost_center="CC-500",
                payment_terms="Net 30",
                bank_last4="9999",
                expected_bank_last4="5520",
                submitted_by="Seed Demo",
                status="NEEDS_REVIEW",
                risk_score=50,
                risk_level="MEDIUM",
                is_demo=True,
            ),
            # Scenario 6: Historical disputed & rejected invoice for Northstar Logistics
            Invoice(
                id="inv-seed-1006-hist",
                invoice_number="INV-SEED-0990",
                vendor_id="vnd-seed-northstar",
                vendor_name="Northstar Logistics Group",
                vendor_code="NSLG-002",
                invoice_date="2026-10-05",
                due_date="2026-11-04",
                subtotal=4600.0,
                tax=0.0,
                total_amount=4600.0,
                currency="USD",
                po_number="PO-2026-202",
                po_amount=4000.0,
                department="Supply Chain",
                cost_center="CC-205",
                payment_terms="Net 30",
                bank_last4="7390",
                expected_bank_last4="7390",
                submitted_by="Seed Demo",
                status="REJECTED",
                risk_score=75,
                risk_level="HIGH",
                is_demo=True,
            ),
        ]
        for inv in demo_invoices:
            db.merge(inv)
        db.flush()

        line_items = [
            InvoiceLineItem(
                id="li-seed-1",
                invoice_id="inv-seed-1001",
                description="Dedicated GPU Nodes",
                invoice_quantity=10.0,
                invoice_unit_price=450.0,
                invoice_total=4500.0,
                po_quantity=10.0,
                po_unit_price=450.0,
                po_total=4500.0,
                variance=0.0,
                match_status="MATCHED",
            ),
            InvoiceLineItem(
                id="li-seed-2",
                invoice_id="inv-seed-1002",
                description="Regional Pallet Freight",
                invoice_quantity=20.0,
                invoice_unit_price=240.0,
                invoice_total=4800.0,
                po_quantity=20.0,
                po_unit_price=200.0,
                po_total=4000.0,
                variance=800.0,
                match_status="PRICE_VARIANCE",
            ),
            InvoiceLineItem(
                id="li-seed-3a",
                invoice_id="inv-seed-1003",
                description="Ergonomic Workstations",
                invoice_quantity=5.0,
                invoice_unit_price=600.0,
                invoice_total=3000.0,
                po_quantity=5.0,
                po_unit_price=600.0,
                po_total=3000.0,
                variance=0.0,
                match_status="MATCHED",
            ),
            InvoiceLineItem(
                id="li-seed-3b",
                invoice_id="inv-seed-1003",
                description="Expedite Rush Handling Fee",
                invoice_quantity=1.0,
                invoice_unit_price=350.0,
                invoice_total=350.0,
                po_quantity=0.0,
                po_unit_price=0.0,
                po_total=0.0,
                variance=350.0,
                match_status="UNSUPPORTED_CHARGE",
            ),
        ]
        for li in line_items:
            db.merge(li)
        db.flush()

        exceptions = [
            InvoiceException(
                id="exc-seed-2002",
                invoice_id="inv-seed-1002",
                exception_category="TOTAL_AMOUNT_MISMATCH",
                exception_severity="HIGH",
                exception_summary="Invoice total ($4,800.00) exceeds PO-2026-202 ($4,000.00) by +20.00%.",
                status="OPEN",
            ),
            InvoiceException(
                id="exc-seed-2003",
                invoice_id="inv-seed-1003",
                exception_category="UNSUPPORTED_CHARGE",
                exception_severity="HIGH",
                exception_summary="Invoice includes unapproved Expedite Rush Handling Fee ($350.00).",
                status="OPEN",
            ),
            InvoiceException(
                id="exc-seed-2004",
                invoice_id="inv-seed-1004",
                exception_category="DUPLICATE_INVOICE",
                exception_severity="CRITICAL",
                exception_summary="Duplicate invoice number INV-SEED-1001 matches inv-seed-1001.",
                status="OPEN",
            ),
            InvoiceException(
                id="exc-seed-2005",
                invoice_id="inv-seed-1005",
                exception_category="BANK_DETAIL_MISMATCH",
                exception_severity="CRITICAL",
                exception_summary="Bank account ending 9999 differs from verified vendor account 5520.",
                status="OPEN",
            ),
            InvoiceException(
                id="exc-seed-2006",
                invoice_id="inv-seed-1006-hist",
                exception_category="PRICE_VARIANCE",
                exception_severity="HIGH",
                exception_summary="Historical freight rate billed 15% above contracted PO rate.",
                status="REJECTED",
            ),
        ]
        for exc in exceptions:
            db.merge(exc)
        db.flush()

        res = Resolution(
            id="res-seed-3006",
            exception_id="exc-seed-2006",
            decision="rejected",
            resolution_notes="Northstar Logistics billed fuel surcharge outside contracted rate; credit memo issued.",
            actual_cause="Unapproved Rate Increase / Surcharge",
            verification_status="Verified by Finance",
            reviewer_name="Sarah Jenkins (AP Lead)",
            hindsight_retained=False,
            hindsight_status="SKIPPED",
        )
        db.merge(res)
        db.commit()
        print("Seeded 4 vendors, 4 POs, 6 demo invoices, 5 exceptions, and 1 historical resolution.")
    finally:
        db.close()

    pdfs = generate_sample_pdfs()
    print(f"Generated {len(pdfs)} sample invoice PDFs in {BACKEND_ROOT / 'scripts' / 'sample_pdfs'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed PayWise AI development database.")
    parser.add_argument("--force", action="store_true", help="Force re-seed / merge existing records.")
    args = parser.parse_args()
    seed_database(force=args.force)
