"""Normalizers for BPI Challenge 2019 events and DocILE invoice annotations."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from agent.schemas import InvoiceData, InvoiceLineItem


class NormalizedBPICase(BaseModel):
    """Normalized purchase order item lifecycle from BPI Challenge 2019."""

    case_id: str
    purchasing_document: Optional[str] = None
    item: Optional[str] = None
    vendor_id: Optional[str] = None
    vendor_name: Optional[str] = None
    company: Optional[str] = None
    document_type: Optional[str] = None
    item_category: Optional[str] = None
    spend_area: Optional[str] = None
    goods_receipt_required: Optional[bool] = None
    gr_based_inv_verif: Optional[bool] = None
    event_count: int = 0
    events_sequence: list[str] = Field(default_factory=list)
    first_event_timestamp: Optional[str] = None
    last_event_timestamp: Optional[str] = None
    has_po_creation: bool = False
    has_goods_receipt: bool = False
    has_invoice_receipt: bool = False
    has_invoice_clearance: bool = False
    invoice_receipt_timestamp: Optional[str] = None
    invoice_clearance_timestamp: Optional[str] = None
    clearance_days_observed: Optional[float] = None
    max_cumulative_net_worth_eur: Optional[float] = None
    source_dataset: str = "bpi_2019"


class NormalizedBPIVendorSummary(BaseModel):
    """Aggregated historical vendor patterns strictly supported by BPI 2019 data."""

    vendor_id: Optional[str] = None
    vendor_name: Optional[str] = None
    vendor_display_name: str
    po_item_count: int = 0
    cases_with_invoice_receipt: int = 0
    cases_with_invoice_clearance: int = 0
    cases_with_goods_receipt: int = 0
    item_categories: list[str] = Field(default_factory=list)
    spend_areas: list[str] = Field(default_factory=list)
    earliest_timestamp: Optional[str] = None
    latest_timestamp: Optional[str] = None
    avg_net_worth_eur: Optional[float] = None
    max_net_worth_eur: Optional[float] = None
    avg_clearance_days: Optional[float] = None
    source_dataset: str = "bpi_2019"


def _parse_iso_dt(ts: Optional[str]) -> Optional[datetime]:
    if not ts:
        return None
    cleaned = ts.strip().replace("Z", "+00:00")
    for fmt in (None, "%Y-%m-%d %H:%M:%S", "%Y/%m/%d %H:%M:%S.%f", "%d-%m-%Y %H:%M:%S"):
        try:
            if fmt is None:
                return datetime.fromisoformat(cleaned)
            return datetime.strptime(cleaned, fmt)
        except ValueError:
            continue
    return None


def normalize_bpi_events(
    events: list[dict[str, Any]],
) -> tuple[list[NormalizedBPICase], list[NormalizedBPIVendorSummary]]:
    """Group BPI 2019 events by case/PO item and aggregate observable vendor patterns."""
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for ev in events:
        case_id = str(ev.get("case_id") or "").strip()
        if not case_id:
            continue
        grouped[case_id].append(ev)

    cases: list[NormalizedBPICase] = []
    vendor_buckets: dict[str, list[NormalizedBPICase]] = defaultdict(list)

    for case_id, ev_list in grouped.items():
        # Preserve chronological order when timestamps are parseable.
        ev_sorted = sorted(
            ev_list,
            key=lambda x: (_parse_iso_dt(x.get("timestamp")) is None, str(x.get("timestamp") or "")),
        )
        first = ev_sorted[0]
        event_names = [str(e.get("event_name")) for e in ev_sorted if e.get("event_name")]
        timestamps = [str(e.get("timestamp")) for e in ev_sorted if e.get("timestamp")]

        inv_receipt_ts: Optional[str] = None
        inv_clear_ts: Optional[str] = None
        has_po = False
        has_gr = False
        has_inv_receipt = False
        has_inv_clear = False
        net_worths: list[float] = []

        for ev in ev_sorted:
            name_low = str(ev.get("event_name") or "").lower()
            ts = ev.get("timestamp")
            if "create purchase order" in name_low:
                has_po = True
            if "goods receipt" in name_low and "cancel" not in name_low:
                has_gr = True
            # Keep invoice receipt and invoice clearance strictly separate.
            if "record invoice receipt" in name_low:
                has_inv_receipt = True
                if inv_receipt_ts is None and ts:
                    inv_receipt_ts = str(ts)
            if "clear invoice" in name_low:
                has_inv_clear = True
                if inv_clear_ts is None and ts:
                    inv_clear_ts = str(ts)
            nw = ev.get("cumulative_net_worth_eur")
            if isinstance(nw, (int, float)):
                net_worths.append(float(nw))

        clearance_days: Optional[float] = None
        if inv_receipt_ts and inv_clear_ts:
            dt_rec = _parse_iso_dt(inv_receipt_ts)
            dt_clr = _parse_iso_dt(inv_clear_ts)
            if dt_rec and dt_clr:
                clearance_days = round((dt_clr - dt_rec).total_seconds() / 86400.0, 2)

        case_obj = NormalizedBPICase(
            case_id=case_id,
            purchasing_document=first.get("purchasing_document"),
            item=first.get("item"),
            vendor_id=first.get("vendor_id"),
            vendor_name=first.get("vendor_name"),
            company=first.get("company"),
            document_type=first.get("document_type"),
            item_category=first.get("item_category"),
            spend_area=first.get("spend_area"),
            goods_receipt_required=first.get("goods_receipt_flag"),
            gr_based_inv_verif=first.get("gr_based_inv_verif"),
            event_count=len(ev_sorted),
            events_sequence=event_names,
            first_event_timestamp=timestamps[0] if timestamps else None,
            last_event_timestamp=timestamps[-1] if timestamps else None,
            has_po_creation=has_po,
            has_goods_receipt=has_gr,
            has_invoice_receipt=has_inv_receipt,
            has_invoice_clearance=has_inv_clear,
            invoice_receipt_timestamp=inv_receipt_ts,
            invoice_clearance_timestamp=inv_clear_ts,
            clearance_days_observed=clearance_days,
            max_cumulative_net_worth_eur=max(net_worths) if net_worths else None,
        )
        cases.append(case_obj)

        v_key = (case_obj.vendor_id or case_obj.vendor_name or "unknown_vendor").strip()
        vendor_buckets[v_key].append(case_obj)

    vendor_summaries: list[NormalizedBPIVendorSummary] = []
    for v_key, v_cases in vendor_buckets.items():
        first_c = v_cases[0]
        display = first_c.vendor_name or first_c.vendor_id or v_key
        all_ts = [t for c in v_cases for t in (c.first_event_timestamp, c.last_event_timestamp) if t]
        all_nw = [c.max_cumulative_net_worth_eur for c in v_cases if c.max_cumulative_net_worth_eur is not None]
        all_clr = [c.clearance_days_observed for c in v_cases if c.clearance_days_observed is not None]
        categories = sorted({c.item_category for c in v_cases if c.item_category})
        spend_areas = sorted({c.spend_area for c in v_cases if c.spend_area})

        vendor_summaries.append(
            NormalizedBPIVendorSummary(
                vendor_id=first_c.vendor_id,
                vendor_name=first_c.vendor_name,
                vendor_display_name=display,
                po_item_count=len(v_cases),
                cases_with_invoice_receipt=sum(1 for c in v_cases if c.has_invoice_receipt),
                cases_with_invoice_clearance=sum(1 for c in v_cases if c.has_invoice_clearance),
                cases_with_goods_receipt=sum(1 for c in v_cases if c.has_goods_receipt),
                item_categories=categories,
                spend_areas=spend_areas,
                earliest_timestamp=min(all_ts) if all_ts else None,
                latest_timestamp=max(all_ts) if all_ts else None,
                avg_net_worth_eur=round(sum(all_nw) / len(all_nw), 2) if all_nw else None,
                max_net_worth_eur=max(all_nw) if all_nw else None,
                avg_clearance_days=round(sum(all_clr) / len(all_clr), 2) if all_clr else None,
            )
        )

    return cases, vendor_summaries


def _safe_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    cleaned = str(val).replace(",", "").replace("$", "").replace("€", "").strip()
    try:
        return float(cleaned)
    except ValueError:
        return None


def normalize_docile_document(doc: dict[str, Any]) -> InvoiceData:
    """Convert a DocILE KILE/LIR JSON annotation record into InvoiceData for testing."""
    field_map: dict[str, str] = {}
    for field in doc.get("fields", []) or []:
        if isinstance(field, dict):
            ftype = str(field.get("field_type") or field.get("fieldtype") or "").strip()
            text = str(field.get("text") or "").strip()
            if ftype and text and ftype not in field_map:
                field_map[ftype] = text

    line_items: list[InvoiceLineItem] = []
    for idx, li in enumerate(doc.get("line_items", []) or [], start=1):
        if not isinstance(li, dict):
            continue
        li_fields = li.get("fields", li)
        if isinstance(li_fields, list):
            li_map = {
                str(f.get("field_type") or f.get("fieldtype") or ""): str(f.get("text") or "")
                for f in li_fields
                if isinstance(f, dict)
            }
        elif isinstance(li_fields, dict):
            li_map = {str(k): str(v.get("text") if isinstance(v, dict) else v) for k, v in li_fields.items()}
        else:
            li_map = {}

        line_items.append(
            InvoiceLineItem(
                line_number=idx,
                description=li_map.get("line_item_description") or li_map.get("description"),
                quantity=_safe_float(li_map.get("line_item_quantity") or li_map.get("quantity")),
                unit_price=_safe_float(li_map.get("line_item_amount_unit_price") or li_map.get("unit_price")),
                amount=_safe_float(li_map.get("line_item_amount_total") or li_map.get("amount")),
                sku=li_map.get("line_item_code") or li_map.get("sku"),
            )
        )

    return InvoiceData(
        vendor_name=field_map.get("vendor_name") or doc.get("vendor_name"),
        invoice_number=field_map.get("document_id") or field_map.get("invoice_number"),
        invoice_date=field_map.get("date_issue") or field_map.get("invoice_date"),
        due_date=field_map.get("date_due") or field_map.get("due_date"),
        subtotal=_safe_float(field_map.get("amount_total_base") or field_map.get("subtotal")),
        tax=_safe_float(field_map.get("amount_total_tax") or field_map.get("tax")),
        total_amount=_safe_float(field_map.get("amount_total") or field_map.get("total_amount")),
        currency=field_map.get("currency"),
        purchase_order_number=field_map.get("order_id") or field_map.get("purchase_order_number"),
        iban=field_map.get("iban"),
        bank_account=field_map.get("bank_account"),
        line_items=line_items,
        source_dataset="docile",
        raw_metadata={"doc_id": doc.get("doc_id")},
    )
