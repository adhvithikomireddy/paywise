"""Deterministic duplicate invoice detection service."""

from dataclasses import dataclass
from decimal import Decimal
from typing import List, Optional, Union

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.invoice import Invoice
from app.utils.money import to_decimal


@dataclass
class DuplicateCheckResult:
    """Result of checking whether an invoice duplicates an existing submission."""

    is_duplicate: bool
    matching_invoice_ids: List[str]
    reason: Optional[str] = None


def check_duplicate_invoice(
    db: Session,
    *,
    invoice_number: str,
    vendor_id: Optional[str],
    vendor_name: str,
    total_amount: Union[Decimal, float],
    exclude_invoice_id: Optional[str] = None,
) -> DuplicateCheckResult:
    """Detect existing invoices sharing the same invoice number for the vendor or overall."""
    normalized_num = (invoice_number or "").strip().lower()
    if not normalized_num or normalized_num == "unknown":
        return DuplicateCheckResult(is_duplicate=False, matching_invoice_ids=[])

    query = db.query(Invoice).filter(
        func.lower(Invoice.invoice_number) == normalized_num,
        Invoice.status != "REJECTED",
    )
    if exclude_invoice_id:
        query = query.filter(Invoice.id != exclude_invoice_id)

    candidates = query.all()
    if not candidates:
        return DuplicateCheckResult(is_duplicate=False, matching_invoice_ids=[])

    matched: List[Invoice] = []
    norm_vendor = (vendor_name or "").strip().lower()
    for inv in candidates:
        same_vendor_id = vendor_id is not None and inv.vendor_id == vendor_id
        same_vendor_name = norm_vendor and inv.vendor_name.strip().lower() == norm_vendor
        same_amount = abs(to_decimal(inv.total_amount) - to_decimal(total_amount)) < Decimal("0.01")
        if same_vendor_id or same_vendor_name or same_amount:
            matched.append(inv)

    if not matched:
        return DuplicateCheckResult(is_duplicate=False, matching_invoice_ids=[])

    ids = [m.id for m in matched]
    return DuplicateCheckResult(
        is_duplicate=True,
        matching_invoice_ids=ids,
        reason=(
            f"Duplicate invoice number '{invoice_number}' matches previously submitted "
            f"invoice(s): {', '.join(ids)}."
        ),
    )
