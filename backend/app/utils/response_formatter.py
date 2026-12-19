"""Consistent response serialization layer mapping snake_case ORM models to camelCase JSON."""

from typing import Any, Dict, List, Optional

from app.models.ai_analysis import AIAnalysis
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.invoice_line_item import InvoiceLineItem
from app.models.resolution import Resolution
from app.models.vendor import Vendor
from app.utils.money import to_float


def serialize_line_item(item: InvoiceLineItem) -> Dict[str, Any]:
    """Serialize an InvoiceLineItem ORM instance into frontend-compatible camelCase."""
    return {
        "id": item.id,
        "description": item.description,
        "invoiceQty": item.invoice_quantity,
        "invoiceUnitPrice": to_float(item.invoice_unit_price),
        "invoiceTotal": to_float(item.invoice_total),
        "poQty": item.po_quantity,
        "poUnitPrice": to_float(item.po_unit_price),
        "poTotal": to_float(item.po_total),
        "variance": to_float(item.variance),
        "matchStatus": item.match_status,
    }


def serialize_ai_analysis(analysis: Optional[AIAnalysis]) -> Optional[Dict[str, Any]]:
    """Serialize an AIAnalysis ORM instance into the required AI response format."""
    if analysis is None:
        return None
    return {
        "id": analysis.id,
        "invoice_id": analysis.invoice_id,
        "recommendation": analysis.recommendation,
        "risk_score": analysis.risk_score,
        "risk_level": analysis.risk_level,
        "explanation": analysis.explanation,
        "reasons": analysis.reasons or [],
        "memory_used": analysis.memory_used or [],
        "memory_influenced": bool(analysis.memory_influenced),
        "influence_summary": analysis.influence_summary or "",
        "relevant_memories": analysis.relevant_memories
        or {
            "previous_vendor_issues": [],
            "previous_invoice_corrections": [],
            "company_payment_policies": [],
            "historical_approval_decisions": [],
        },
        "provider": analysis.provider,
        "model": analysis.model,
        "is_fallback": bool(analysis.is_fallback),
        "created_at": analysis.created_at,
    }


def serialize_exception(exc: InvoiceException, include_invoice_fields: bool = True) -> Dict[str, Any]:
    """Serialize an InvoiceException ORM instance into camelCase."""
    payload: Dict[str, Any] = {
        "id": exc.id,
        "invoiceId": exc.invoice_id,
        "exceptionCategory": exc.exception_category,
        "exceptionSeverity": exc.exception_severity,
        "exceptionSummary": exc.exception_summary,
        "status": exc.status,
        "details": exc.details,
        "createdAt": exc.created_at,
        "updatedAt": exc.updated_at,
    }
    if include_invoice_fields and exc.invoice is not None:
        inv = exc.invoice
        payload.update(
            {
                "invoiceNumber": inv.invoice_number,
                "vendorId": inv.vendor_id,
                "vendorName": inv.vendor_name,
                "amount": to_float(inv.total_amount),
                "poAmount": to_float(inv.po_amount),
                "poNumber": inv.po_number,
                "currency": inv.currency,
                "riskScore": inv.risk_score,
                "riskLevel": inv.risk_level,
            }
        )
    return payload


def serialize_resolution(res: Resolution) -> Dict[str, Any]:
    """Serialize a Resolution ORM instance into camelCase."""
    return {
        "id": res.id,
        "exceptionId": res.exception_id,
        "decision": res.decision,
        "resolutionNotes": res.resolution_notes,
        "actualCause": res.actual_cause,
        "verificationStatus": res.verification_status,
        "reviewerName": res.reviewer_name,
        "hindsightRetained": bool(res.hindsight_retained),
        "hindsightStatus": res.hindsight_status,
        "hindsightError": res.hindsight_error,
        "createdAt": res.created_at,
    }


def serialize_vendor(vendor: Optional[Vendor]) -> Optional[Dict[str, Any]]:
    """Serialize a Vendor ORM instance into camelCase."""
    if vendor is None:
        return None
    return {
        "id": vendor.id,
        "vendorName": vendor.vendor_name,
        "vendorCode": vendor.vendor_code,
        "paymentTerms": vendor.payment_terms,
        "bankAccountLast4": vendor.bank_account_last4,
        "address": vendor.address,
        "createdAt": vendor.created_at,
        "updatedAt": vendor.updated_at,
    }


def serialize_invoice(invoice: Invoice, include_details: bool = False) -> Dict[str, Any]:
    """Serialize an Invoice ORM instance into frontend-compatible camelCase JSON."""
    exceptions_list: List[InvoiceException] = list(invoice.exceptions or [])
    primary_exc = _pick_primary_exception(exceptions_list)
    line_items = [serialize_line_item(item) for item in (invoice.line_items or [])]
    latest_ai = invoice.ai_analyses[0] if invoice.ai_analyses else None

    data: Dict[str, Any] = {
        "id": invoice.id,
        "exceptionId": primary_exc.id if primary_exc else None,
        "invoiceNumber": invoice.invoice_number,
        "vendorId": invoice.vendor_id,
        "vendorName": invoice.vendor_name,
        "vendorCode": invoice.vendor_code or (invoice.vendor.vendor_code if invoice.vendor else None),
        "department": invoice.department,
        "costCenter": invoice.cost_center,
        "invoiceDate": invoice.invoice_date,
        "dueDate": invoice.due_date,
        "amount": to_float(invoice.total_amount),
        "subtotal": to_float(invoice.subtotal),
        "tax": to_float(invoice.tax),
        "currency": invoice.currency,
        "poNumber": invoice.po_number,
        "poAmount": to_float(invoice.po_amount),
        "status": invoice.status,
        "riskLevel": invoice.risk_level,
        "riskScore": invoice.risk_score,
        "paymentTerms": invoice.payment_terms,
        "bankLast4": invoice.bank_last4,
        "expectedBankLast4": invoice.expected_bank_last4,
        "submittedBy": invoice.submitted_by,
        "extractedAt": invoice.extracted_at,
        "exceptionCategory": primary_exc.exception_category if primary_exc else None,
        "exceptionSeverity": primary_exc.exception_severity if primary_exc else None,
        "exceptionSummary": primary_exc.exception_summary if primary_exc else None,
        "lineItems": line_items,
        "extractionConfidence": invoice.extraction_confidence,
        "extractionWarnings": invoice.extraction_warnings or [],
    }

    if include_details:
        data["poComparison"] = invoice.po_comparison
        data["exceptions"] = [
            {
                "id": exc.id,
                "exceptionCategory": exc.exception_category,
                "exceptionSeverity": exc.exception_severity,
                "exceptionSummary": exc.exception_summary,
                "status": exc.status,
                "createdAt": exc.created_at,
            }
            for exc in exceptions_list
        ]
        data["latestAiAnalysis"] = serialize_ai_analysis(latest_ai)

    return data


def _pick_primary_exception(exceptions: List[InvoiceException]) -> Optional[InvoiceException]:
    """Select the highest-priority active exception, or most recent exception overall."""
    if not exceptions:
        return None
    severity_rank = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}
    active = [e for e in exceptions if e.status not in {"RESOLVED", "REJECTED"}]
    pool = active if active else exceptions
    return max(pool, key=lambda e: severity_rank.get(e.exception_severity.upper(), 0))
