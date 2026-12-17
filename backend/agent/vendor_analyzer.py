"""Vendor history normalization and anomaly comparison helpers."""

from __future__ import annotations

from typing import Optional

from agent.schemas import (
    BankDetailCheckResult,
    InvoiceData,
    VendorHistoryContext,
)


def resolve_bank_reference(invoice: InvoiceData) -> Optional[str]:
    """Return the most specific bank identifier provided on the invoice."""
    return invoice.iban or invoice.bank_account or invoice.routing_number


def evaluate_vendor_context(
    invoice: InvoiceData,
    vendor_history: VendorHistoryContext,
    bank_check: Optional[BankDetailCheckResult],
) -> dict[str, object]:
    """Compare incoming invoice against isolated Hindsight vendor history."""
    if not vendor_history.memory_retrieved:
        return {
            "summary": (
                f"Historical memory could not be retrieved for vendor '{vendor_history.vendor_key}'. "
                "Do not assume a clean vendor history."
            ),
            "has_verified_discrepancies": False,
            "has_past_rejections": False,
            "unusual_amount": False,
            "unusual_amount_reason": None,
            "bank_change_detected": bool(bank_check and bank_check.bank_details_changed),
            "bank_change_unverified": bool(
                bank_check and bank_check.bank_details_changed and bank_check.verified_change is not True
            ),
            "bank_change_reason": (
                "Backend flagged bank detail change." if bank_check and bank_check.bank_details_changed else None
            ),
        }

    verified_discrepancies_count = len(vendor_history.verified_discrepancies)
    past_rejections = [
        item
        for item in vendor_history.human_feedback
        if any(tag in ("decision:reject", "decision:hold") for tag in item.tags)
        or "decision=REJECT" in item.text
        or "decision=HOLD" in item.text
    ]

    unusual_amount = False
    unusual_reason: Optional[str] = None
    if (
        invoice.total_amount is not None
        and vendor_history.typical_amount_avg is not None
        and vendor_history.typical_amount_avg > 0
    ):
        avg = vendor_history.typical_amount_avg
        max_hist = vendor_history.typical_amount_max or avg
        if invoice.total_amount > max(avg * 2.0, max_hist * 1.5):
            unusual_amount = True
            unusual_reason = (
                f"Invoice total ({invoice.total_amount:.2f}) significantly exceeds historical "
                f"vendor average ({avg:.2f}) and max ({max_hist:.2f})."
            )

    invoice_bank = resolve_bank_reference(invoice)
    bank_change_detected = bool(bank_check and bank_check.bank_details_changed)
    bank_change_unverified = bool(
        bank_check and bank_check.bank_details_changed and bank_check.verified_change is not True
    )
    bank_change_reason: Optional[str] = None

    if bank_change_detected:
        prev_ref = bank_check.previous_bank_reference if bank_check else None
        curr_ref = bank_check.current_bank_reference if bank_check else invoice_bank
        bank_change_reason = (
            f"Bank details changed (previous={prev_ref or 'unknown'}, current={curr_ref or 'unknown'}, "
            f"verified={bank_check.verified_change if bank_check else False})."
        )
    elif (
        invoice_bank
        and vendor_history.known_bank_reference
        and invoice_bank.strip().lower() != vendor_history.known_bank_reference.strip().lower()
    ):
        bank_change_detected = True
        bank_change_unverified = True
        bank_change_reason = (
            f"Invoice bank reference ({invoice_bank}) differs from Hindsight verified bank reference "
            f"({vendor_history.known_bank_reference})."
        )

    parts: list[str] = []
    if vendor_history.reflection_summary:
        parts.append(vendor_history.reflection_summary)
    else:
        parts.append(
            f"Retrieved {len(vendor_history.transactions)} transaction record(s) and "
            f"{len(vendor_history.human_feedback)} verified human decision(s) for '{vendor_history.vendor_key}'."
        )
    if verified_discrepancies_count:
        parts.append(f"Found {verified_discrepancies_count} previously verified discrepancy record(s).")
    if past_rejections:
        parts.append(f"Found {len(past_rejections)} prior human REJECT/HOLD decision(s).")
    if not vendor_history.transactions and not vendor_history.human_feedback and not verified_discrepancies_count:
        parts.append("No prior vendor history exists in Hindsight (new or unrecorded vendor).")

    return {
        "summary": " ".join(parts),
        "has_verified_discrepancies": verified_discrepancies_count > 0,
        "has_past_rejections": len(past_rejections) > 0,
        "unusual_amount": unusual_amount,
        "unusual_amount_reason": unusual_reason,
        "bank_change_detected": bank_change_detected,
        "bank_change_unverified": bank_change_unverified,
        "bank_change_reason": bank_change_reason,
    }
