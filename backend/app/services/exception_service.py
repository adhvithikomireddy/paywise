"""Exception creation, deduplication, and querying service."""

from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.services.po_matching_service import DetectedDiscrepancy


def sync_exceptions_for_invoice(
    db: Session,
    invoice: Invoice,
    discrepancies: List[DetectedDiscrepancy],
) -> List[InvoiceException]:
    """Create non-duplicate active exceptions for detected discrepancies."""
    existing_active = (
        db.query(InvoiceException)
        .filter(
            InvoiceException.invoice_id == invoice.id,
            InvoiceException.status.in_(["OPEN", "UNDER_REVIEW", "NEEDS_MORE_INFORMATION"]),
        )
        .all()
    )
    by_category = {exc.exception_category: exc for exc in existing_active}

    created_or_updated: List[InvoiceException] = []
    for disc in discrepancies:
        existing = by_category.get(disc.category)
        if existing is not None:
            existing.exception_severity = disc.severity
            existing.exception_summary = disc.summary
            existing.details = disc.details
            created_or_updated.append(existing)
        else:
            new_exc = InvoiceException(
                invoice_id=invoice.id,
                exception_category=disc.category,
                exception_severity=disc.severity,
                exception_summary=disc.summary,
                details=disc.details,
                status="OPEN",
            )
            db.add(new_exc)
            by_category[disc.category] = new_exc
            created_or_updated.append(new_exc)

    db.flush()
    return created_or_updated


def list_exceptions(
    db: Session,
    *,
    status: Optional[str] = None,
    severity: Optional[str] = None,
    category: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> tuple[List[InvoiceException], int]:
    """Query paginated exceptions with optional status, severity, and category filters."""
    base_query = db.query(InvoiceException)
    if status:
        base_query = base_query.filter(InvoiceException.status == status.upper())
    if severity:
        base_query = base_query.filter(InvoiceException.exception_severity == severity.upper())
    if category:
        base_query = base_query.filter(InvoiceException.exception_category == category.upper())

    total = base_query.count()
    items = (
        base_query.options(joinedload(InvoiceException.invoice))
        .order_by(InvoiceException.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return items, total


def get_exception_by_id(db: Session, exception_id: str) -> Optional[InvoiceException]:
    """Fetch a single exception with invoice, vendor, and resolutions loaded."""
    return (
        db.query(InvoiceException)
        .options(
            joinedload(InvoiceException.invoice).joinedload(Invoice.vendor),
            joinedload(InvoiceException.invoice).joinedload(Invoice.line_items),
            joinedload(InvoiceException.resolutions),
        )
        .filter(InvoiceException.id == exception_id)
        .first()
    )
