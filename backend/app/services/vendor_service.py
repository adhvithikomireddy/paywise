"""Vendor history aggregation service combining SQLite records and Hindsight memories."""

from collections import Counter
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session, joinedload

from app.config import Settings
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.vendor import Vendor
from app.services.hindsight_service import HindsightService
from app.utils.exceptions import NotFoundError
from app.utils.response_formatter import (
    serialize_exception,
    serialize_invoice,
    serialize_resolution,
    serialize_vendor,
)


def get_vendor_history(
    db: Session,
    settings: Settings,
    vendor_id: str,
    hindsight_service: Optional[HindsightService] = None,
) -> Dict[str, Any]:
    """Assemble full vendor historical invoices, exceptions, resolutions, risk, and memories."""
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if vendor is None:
        raise NotFoundError(f"Vendor '{vendor_id}' was not found.")

    invoices = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.line_items),
            joinedload(Invoice.exceptions).joinedload(InvoiceException.resolutions),
            joinedload(Invoice.ai_analyses),
        )
        .filter(Invoice.vendor_id == vendor.id)
        .order_by(Invoice.created_at.desc())
        .all()
    )

    all_exceptions: List[InvoiceException] = []
    all_resolutions: List[Dict[str, Any]] = []
    category_counts: Counter[str] = Counter()

    for inv in invoices:
        for exc in inv.exceptions:
            all_exceptions.append(exc)
            category_counts[exc.exception_category] += 1
            for res in exc.resolutions:
                res_dict = serialize_resolution(res)
                res_dict["invoiceId"] = inv.id
                res_dict["invoiceNumber"] = inv.invoice_number
                res_dict["exceptionCategory"] = exc.exception_category
                all_resolutions.append(res_dict)

    recurring = [
        {"category": cat, "count": count}
        for cat, count in category_counts.most_common()
        if count > 0
    ]

    avg_risk = (
        round(sum(inv.risk_score for inv in invoices) / len(invoices), 1)
        if invoices
        else 0.0
    )
    rejected_count = sum(1 for r in all_resolutions if r["decision"] == "rejected")
    approved_count = sum(1 for r in all_resolutions if r["decision"] == "approved")

    hs = hindsight_service or HindsightService(settings)
    memory_bundle = hs.retrieve_vendor_memories(
        vendor_id=vendor.id,
        vendor_name=vendor.vendor_name,
        context_query=f"Historical invoice issues, approvals, and disputes for {vendor.vendor_name}",
    )

    return {
        "vendor": serialize_vendor(vendor),
        "previousInvoices": [serialize_invoice(inv, include_details=False) for inv in invoices],
        "previousExceptions": [serialize_exception(exc, include_invoice_fields=True) for exc in all_exceptions],
        "historicalResolutions": all_resolutions,
        "recurringDiscrepancies": recurring,
        "riskInfo": {
            "totalInvoices": len(invoices),
            "totalExceptions": len(all_exceptions),
            "averageRiskScore": avg_risk,
            "approvedResolutions": approved_count,
            "rejectedResolutions": rejected_count,
        },
        "memoryInfo": {
            "provider": memory_bundle.provider,
            "retrievalSuccess": memory_bundle.retrieval_success,
            "error": memory_bundle.error,
            "relevantMemories": memory_bundle.to_relevant_memories_dict(),
            "memoryCount": len(memory_bundle.summary_items),
        },
    }
