"""Deterministic Purchase Order matching engine independent of AI providers."""

import re
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any, Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import Settings
from app.models.invoice import Invoice
from app.models.purchase_order import PurchaseOrder
from app.models.vendor import Vendor
from app.services.duplicate_detection_service import check_duplicate_invoice
from app.utils.money import to_decimal, to_float

_UNSUPPORTED_KEYWORDS = (
    "rush",
    "surcharge",
    "expedite",
    "handling fee",
    "late fee",
    "convenience",
    "admin fee",
    "miscellaneous",
)


@dataclass
class DetectedDiscrepancy:
    """Single deterministic discrepancy found during PO matching."""

    category: str
    severity: str
    summary: str
    details: Dict[str, Any] = field(default_factory=dict)


@dataclass
class POMatchingResult:
    """Complete deterministic PO comparison output."""

    po_found: bool
    po_number: Optional[str]
    po_amount: Optional[float]
    amount_variance: float
    amount_variance_pct: float
    discrepancies: List[DetectedDiscrepancy] = field(default_factory=list)
    line_comparisons: List[Dict[str, Any]] = field(default_factory=list)
    matched_vendor_id: Optional[str] = None
    expected_bank_last4: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "poFound": self.po_found,
            "poNumber": self.po_number,
            "poAmount": self.po_amount,
            "amountVariance": round(self.amount_variance, 2),
            "amountVariancePct": round(self.amount_variance_pct, 2),
            "discrepancyCount": len(self.discrepancies),
            "discrepancies": [
                {
                    "category": d.category,
                    "severity": d.severity,
                    "summary": d.summary,
                    "details": d.details,
                }
                for d in self.discrepancies
            ],
            "lineComparisons": self.line_comparisons,
        }


def _normalize_text(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def _token_similarity(a: str, b: str) -> float:
    ta = set(_normalize_text(a).split())
    tb = set(_normalize_text(b).split())
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / max(len(ta), len(tb))


def _match_vendor(db: Session, invoice: Invoice) -> Optional[Vendor]:
    if invoice.vendor_id:
        vendor = db.query(Vendor).filter(Vendor.id == invoice.vendor_id).first()
        if vendor:
            return vendor
    if invoice.vendor_name:
        norm = invoice.vendor_name.strip().lower()
        vendor = db.query(Vendor).filter(func.lower(Vendor.vendor_name) == norm).first()
        if vendor:
            return vendor
        # Partial match when legal suffix differs (e.g. "Acme Corp" vs "Acme Corp.")
        cleaned = _normalize_text(invoice.vendor_name)
        if cleaned:
            for candidate in db.query(Vendor).all():
                cand_norm = _normalize_text(candidate.vendor_name)
                if cand_norm == cleaned or (len(cleaned) >= 5 and (cleaned in cand_norm or cand_norm in cleaned)):
                    return candidate
    return None


class POMatchingService:
    """Compares invoices against Purchase Orders, vendors, banking details, and duplicates."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def match_invoice(self, db: Session, invoice: Invoice) -> POMatchingResult:
        """Execute deterministic validation and PO comparison for an invoice."""
        discrepancies: List[DetectedDiscrepancy] = []

        vendor = _match_vendor(db, invoice)
        if vendor and not invoice.vendor_id:
            invoice.vendor_id = vendor.id
            invoice.vendor_code = vendor.vendor_code

        expected_bank = vendor.bank_account_last4 if vendor else None
        if expected_bank:
            invoice.expected_bank_last4 = expected_bank

        # 1. Duplicate invoice check
        dup_result = check_duplicate_invoice(
            db,
            invoice_number=invoice.invoice_number,
            vendor_id=invoice.vendor_id,
            vendor_name=invoice.vendor_name,
            total_amount=invoice.total_amount,
            exclude_invoice_id=invoice.id,
        )
        if dup_result.is_duplicate:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="DUPLICATE_INVOICE",
                    severity="CRITICAL",
                    summary=dup_result.reason or "Duplicate invoice number detected.",
                    details={"matching_invoice_ids": dup_result.matching_invoice_ids},
                )
            )

        # 2. Bank detail verification
        if invoice.bank_last4 and expected_bank and invoice.bank_last4 != expected_bank:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="BANK_DETAIL_MISMATCH",
                    severity="CRITICAL",
                    summary=(
                        f"Invoice bank account ending in {invoice.bank_last4} does not match "
                        f"vendor master bank account ending in {expected_bank}."
                    ),
                    details={
                        "invoice_bank_last4": invoice.bank_last4,
                        "expected_bank_last4": expected_bank,
                    },
                )
            )

        # 3. PO lookup
        po: Optional[PurchaseOrder] = None
        if invoice.po_number:
            po = (
                db.query(PurchaseOrder)
                .filter(func.lower(PurchaseOrder.po_number) == invoice.po_number.strip().lower())
                .first()
            )

        if not invoice.po_number or po is None:
            reason = (
                "Invoice does not reference a Purchase Order number."
                if not invoice.po_number
                else f"Referenced Purchase Order '{invoice.po_number}' was not found in the system."
            )
            discrepancies.append(
                DetectedDiscrepancy(
                    category="MISSING_PO",
                    severity="HIGH",
                    summary=reason,
                    details={"po_number": invoice.po_number},
                )
            )
            return POMatchingResult(
                po_found=False,
                po_number=invoice.po_number,
                po_amount=None,
                amount_variance=0.0,
                amount_variance_pct=0.0,
                discrepancies=discrepancies,
                line_comparisons=[],
                matched_vendor_id=vendor.id if vendor else None,
                expected_bank_last4=expected_bank,
            )

        invoice.po_amount = po.total_amount

        # 4. Vendor identity vs PO vendor
        po_vendor = po.vendor
        if vendor is not None and po.vendor_id != vendor.id:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="VENDOR_MISMATCH",
                    severity="HIGH",
                    summary=(
                        f"Invoice vendor '{invoice.vendor_name}' does not match PO '{po.po_number}' "
                        f"vendor '{po_vendor.vendor_name if po_vendor else po.vendor_id}'."
                    ),
                    details={
                        "invoice_vendor_id": vendor.id,
                        "po_vendor_id": po.vendor_id,
                    },
                )
            )
        elif vendor is None and po_vendor is not None:
            if _token_similarity(invoice.vendor_name, po_vendor.vendor_name) < 0.5:
                discrepancies.append(
                    DetectedDiscrepancy(
                        category="VENDOR_MISMATCH",
                        severity="HIGH",
                        summary=(
                            f"Invoice vendor '{invoice.vendor_name}' does not match PO '{po.po_number}' "
                            f"vendor '{po_vendor.vendor_name}'."
                        ),
                        details={
                            "invoice_vendor_name": invoice.vendor_name,
                            "po_vendor_name": po_vendor.vendor_name,
                        },
                    )
                )

        # 5. Currency mismatch
        if (invoice.currency or "USD").upper() != (po.currency or "USD").upper():
            discrepancies.append(
                DetectedDiscrepancy(
                    category="CURRENCY_MISMATCH",
                    severity="HIGH",
                    summary=(
                        f"Invoice currency '{invoice.currency}' differs from PO currency '{po.currency}'."
                    ),
                    details={"invoice_currency": invoice.currency, "po_currency": po.currency},
                )
            )

        # 6. Line-item comparison
        line_comparisons = self._compare_line_items(invoice, po, discrepancies)

        # 7. Total amount variance check
        inv_total_dec = to_decimal(invoice.total_amount)
        po_total_dec = to_decimal(po.total_amount)
        variance_dec = to_decimal(inv_total_dec - po_total_dec)
        amount_variance = float(variance_dec)
        amount_variance_pct = (
            float(round((abs(variance_dec) / po_total_dec) * Decimal("100"), 2))
            if po_total_dec > Decimal("0.00")
            else 0.0
        )

        if amount_variance_pct > self.settings.amount_tolerance_pct and abs(variance_dec) > Decimal("0.01"):
            severity = "HIGH" if amount_variance_pct >= 10.0 else "MEDIUM"
            discrepancies.append(
                DetectedDiscrepancy(
                    category="TOTAL_AMOUNT_MISMATCH",
                    severity=severity,
                    summary=(
                        f"Invoice total ({invoice.currency} {inv_total_dec:,.2f}) differs from "
                        f"PO {po.po_number} total ({po.currency} {po_total_dec:,.2f}) by "
                        f"{variance_dec:+,.2f} ({amount_variance_pct:.2f}%)."
                    ),
                    details={
                        "invoice_total": float(inv_total_dec),
                        "po_total": float(po_total_dec),
                        "variance": amount_variance,
                        "variance_pct": amount_variance_pct,
                    },
                )
            )

        return POMatchingResult(
            po_found=True,
            po_number=po.po_number,
            po_amount=float(po_total_dec),
            amount_variance=amount_variance,
            amount_variance_pct=amount_variance_pct,
            discrepancies=discrepancies,
            line_comparisons=line_comparisons,
            matched_vendor_id=vendor.id if vendor else po.vendor_id,
            expected_bank_last4=expected_bank or (po_vendor.bank_account_last4 if po_vendor else None),
        )

    def _compare_line_items(
        self,
        invoice: Invoice,
        po: PurchaseOrder,
        discrepancies: List[DetectedDiscrepancy],
    ) -> List[Dict[str, Any]]:
        expected_items = list(po.expected_line_items or [])
        comparisons: List[Dict[str, Any]] = []

        if not expected_items or not invoice.line_items:
            return comparisons

        used_po_indices: set[int] = set()
        price_issues: List[str] = []
        qty_issues: List[str] = []
        unsupported_items: List[str] = []
        extra_items: List[str] = []

        for inv_item in invoice.line_items:
            best_idx = None
            best_score = 0.0
            for idx, po_item in enumerate(expected_items):
                if idx in used_po_indices:
                    continue
                score = _token_similarity(inv_item.description, str(po_item.get("description", "")))
                if score > best_score:
                    best_score = score
                    best_idx = idx

            if best_idx is not None and best_score >= 0.4:
                used_po_indices.add(best_idx)
                po_line = expected_items[best_idx]
                po_qty = float(po_line.get("quantity", 0.0))
                po_unit_dec = to_decimal(po_line.get("unit_price", 0.0))
                po_total_dec = to_decimal(po_line.get("total", po_unit_dec * Decimal(str(po_qty))))
                inv_unit_dec = to_decimal(inv_item.invoice_unit_price)
                inv_total_dec = to_decimal(inv_item.invoice_total)

                inv_item.po_quantity = po_qty
                inv_item.po_unit_price = po_unit_dec
                inv_item.po_total = po_total_dec
                inv_item.variance = to_decimal(inv_total_dec - po_total_dec)

                qty_diff_pct = (
                    (abs(inv_item.invoice_quantity - po_qty) / po_qty) * 100.0 if po_qty > 0 else 0.0
                )
                price_diff_pct = (
                    float((abs(inv_unit_dec - po_unit_dec) / po_unit_dec) * Decimal("100"))
                    if po_unit_dec > Decimal("0.00")
                    else 0.0
                )

                statuses: List[str] = []
                if qty_diff_pct > self.settings.quantity_tolerance_pct and abs(inv_item.invoice_quantity - po_qty) > 1e-6:
                    statuses.append("QUANTITY_VARIANCE")
                    qty_issues.append(
                        f"{inv_item.description}: invoiced qty {inv_item.invoice_quantity:g} vs PO qty {po_qty:g}"
                    )
                if price_diff_pct > self.settings.price_tolerance_pct and abs(inv_unit_dec - po_unit_dec) > Decimal("0.01"):
                    statuses.append("PRICE_VARIANCE")
                    price_issues.append(
                        f"{inv_item.description}: invoiced unit ${inv_unit_dec:,.2f} "
                        f"vs PO unit ${po_unit_dec:,.2f}"
                    )

                inv_item.match_status = statuses[0] if statuses else "MATCHED"
            else:
                inv_total_dec = to_decimal(inv_item.invoice_total)
                inv_item.po_quantity = 0.0
                inv_item.po_unit_price = Decimal("0.00")
                inv_item.po_total = Decimal("0.00")
                inv_item.variance = inv_total_dec

                lower_desc = inv_item.description.lower()
                if any(kw in lower_desc for kw in _UNSUPPORTED_KEYWORDS):
                    inv_item.match_status = "UNSUPPORTED_CHARGE"
                    unsupported_items.append(
                        f"{inv_item.description} (${inv_total_dec:,.2f})"
                    )
                else:
                    inv_item.match_status = "EXTRA_LINE_ITEM"
                    extra_items.append(
                        f"{inv_item.description} (${inv_total_dec:,.2f})"
                    )

            comparisons.append(
                {
                    "description": inv_item.description,
                    "invoiceQty": inv_item.invoice_quantity,
                    "invoiceUnitPrice": to_float(inv_item.invoice_unit_price),
                    "invoiceTotal": to_float(inv_item.invoice_total),
                    "poQty": inv_item.po_quantity,
                    "poUnitPrice": to_float(inv_item.po_unit_price),
                    "poTotal": to_float(inv_item.po_total),
                    "variance": to_float(inv_item.variance),
                    "matchStatus": inv_item.match_status,
                }
            )

        if price_issues:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="PRICE_VARIANCE",
                    severity="MEDIUM",
                    summary="Unit price variance exceeds configured tolerance: " + "; ".join(price_issues),
                    details={"items": price_issues},
                )
            )
        if qty_issues:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="QUANTITY_VARIANCE",
                    severity="MEDIUM",
                    summary="Invoiced quantity differs from PO quantity: " + "; ".join(qty_issues),
                    details={"items": qty_issues},
                )
            )
        if unsupported_items:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="UNSUPPORTED_CHARGE",
                    severity="HIGH",
                    summary="Invoice contains unsupported charge(s) not authorized on PO: " + "; ".join(unsupported_items),
                    details={"items": unsupported_items},
                )
            )
        if extra_items:
            discrepancies.append(
                DetectedDiscrepancy(
                    category="EXTRA_LINE_ITEM",
                    severity="MEDIUM",
                    summary="Invoice includes extra line item(s) not present on PO: " + "; ".join(extra_items),
                    details={"items": extra_items},
                )
            )

        return comparisons
