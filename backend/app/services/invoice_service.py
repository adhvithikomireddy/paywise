"""Invoice ingestion, persistence, listing, and detail retrieval service."""

from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.config import Settings
from app.models.invoice import Invoice
from app.models.invoice_line_item import InvoiceLineItem
from app.services.exception_service import sync_exceptions_for_invoice
from app.services.ocr_service import get_ocr_provider
from app.services.pdf_extractor import PDFInvoiceExtractor
from app.services.po_matching_service import POMatchingService
from app.services.risk_engine import RiskEngine
from app.utils.exceptions import ExtractionError
from app.utils.file_validator import validate_and_save_pdf
from app.utils.logger import get_logger

logger = get_logger(__name__)


def process_uploaded_invoice(
    db: Session,
    settings: Settings,
    *,
    file_bytes: bytes,
    filename: Optional[str],
    content_type: Optional[str],
) -> Invoice:
    """Validate PDF, extract invoice fields, match PO, create exceptions, and score risk."""
    original_name, saved_path = validate_and_save_pdf(
        content=file_bytes,
        original_filename=filename,
        content_type=content_type,
        upload_dir=settings.resolved_upload_dir,
        max_size_bytes=settings.max_upload_size_bytes,
    )

    ocr_provider = get_ocr_provider(settings.ocr_provider, tesseract_cmd=settings.tesseract_cmd)
    extractor = PDFInvoiceExtractor(ocr_provider=ocr_provider)

    try:
        extracted = extractor.extract_from_path(saved_path)
    except Exception:
        # Remove unusable uploaded file if extraction itself fails completely
        _safe_unlink(saved_path)
        raise

    # Guard against totally empty/unparseable documents lacking both invoice # and total
    if not extracted.invoice_number and extracted.total_amount is None and not extracted.vendor_name:
        _safe_unlink(saved_path)
        raise ExtractionError(
            "Unable to extract core invoice fields (invoice number, vendor, or total amount) from PDF.",
            details={"warnings": extracted.warnings},
        )

    computed_subtotal = extracted.subtotal
    if computed_subtotal is None and extracted.line_items:
        computed_subtotal = round(sum(li.total for li in extracted.line_items), 2)
    computed_tax = extracted.tax if extracted.tax is not None else 0.0
    computed_total = extracted.total_amount
    if computed_total is None and computed_subtotal is not None:
        computed_total = round(computed_subtotal + computed_tax, 2)

    try:
        invoice = Invoice(
            invoice_number=extracted.invoice_number or "UNKNOWN",
            vendor_name=extracted.vendor_name or "Unknown Vendor",
            invoice_date=extracted.invoice_date,
            due_date=extracted.due_date,
            subtotal=computed_subtotal or 0.0,
            tax=computed_tax,
            total_amount=computed_total or 0.0,
            currency=extracted.currency,
            po_number=extracted.po_number,
            department=extracted.department,
            cost_center=extracted.cost_center,
            payment_terms=extracted.payment_terms,
            bank_last4=extracted.bank_last4,
            submitted_by=extracted.submitted_by or "Supplier Portal",
            status="EXTRACTED",
            extracted_text=extracted.raw_text,
            extraction_confidence=extracted.confidence,
            extraction_warnings=extracted.warnings,
            source_filename=original_name,
            stored_file_path=str(saved_path),
            extracted_at=datetime.now(timezone.utc),
        )
        db.add(invoice)
        db.flush()

        for li in extracted.line_items:
            db.add(
                InvoiceLineItem(
                    invoice_id=invoice.id,
                    description=li.description,
                    invoice_quantity=li.quantity,
                    invoice_unit_price=li.unit_price,
                    invoice_total=li.total,
                    match_status="PENDING",
                )
            )
        db.flush()
        db.refresh(invoice)

        # Deterministic PO matching & duplicate detection
        matcher = POMatchingService(settings=settings)
        matching_result = matcher.match_invoice(db, invoice)
        invoice.po_comparison = matching_result.to_dict()

        # Generate non-duplicate exceptions for discrepancies
        created_exceptions = sync_exceptions_for_invoice(db, invoice, matching_result.discrepancies)

        # Deterministic risk scoring
        risk_engine = RiskEngine()
        assessment = risk_engine.score_invoice(db, invoice, matching_result)
        invoice.risk_score = assessment.risk_score
        invoice.risk_level = assessment.risk_level
        invoice.status = "NEEDS_REVIEW" if created_exceptions else "MATCHED"

        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Transaction rolled back during invoice upload processing")
        raise

    return get_invoice_by_id(db, invoice.id) or invoice


def list_invoices(
    db: Session,
    *,
    status: Optional[str] = None,
    vendor_id: Optional[str] = None,
    risk_level: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> tuple[List[Invoice], int]:
    """Return paginated invoices with optional filters and full matching count."""
    base_query = db.query(Invoice)
    if status:
        base_query = base_query.filter(Invoice.status == status.upper())
    if vendor_id:
        base_query = base_query.filter(Invoice.vendor_id == vendor_id)
    if risk_level:
        base_query = base_query.filter(Invoice.risk_level == risk_level.upper())

    total = base_query.count()
    items = (
        base_query.options(
            joinedload(Invoice.vendor),
            joinedload(Invoice.line_items),
            joinedload(Invoice.exceptions),
            joinedload(Invoice.ai_analyses),
        )
        .order_by(Invoice.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return items, total


def get_invoice_by_id(db: Session, invoice_id: str) -> Optional[Invoice]:
    """Return a complete invoice with line items, exceptions, vendor, and AI analyses."""
    return (
        db.query(Invoice)
        .options(
            joinedload(Invoice.vendor),
            joinedload(Invoice.line_items),
            joinedload(Invoice.exceptions),
            joinedload(Invoice.ai_analyses),
        )
        .filter(Invoice.id == invoice_id)
        .first()
    )


def _safe_unlink(path: Path) -> None:
    try:
        if path.exists():
            path.unlink()
    except OSError:
        logger.warning("Failed to remove temporary invalid upload %s", path.name)
