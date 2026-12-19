"""Dataset loaders for BPI Challenge 2019 (CSV/XES) and DocILE annotations."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any, Optional
import defusedxml.ElementTree as ET

from pydantic import BaseModel, Field


class DatasetInspectionReport(BaseModel):
    """Schema and quality inspection summary for a loaded dataset file."""

    dataset_name: str
    file_path: str
    total_rows_read: int = 0
    valid_records: int = 0
    invalid_records: int = 0
    columns_or_attributes: list[str] = Field(default_factory=list)
    inferred_types: dict[str, str] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)


def _infer_value_type(value: Any) -> str:
    if value is None or (isinstance(value, str) and not value.strip()):
        return "empty"
    if isinstance(value, (int, float)):
        return type(value).__name__
    s = str(value).strip()
    if s.lower() in ("true", "false"):
        return "bool"
    try:
        float(s)
        return "numeric"
    except ValueError:
        return "string"


def _first_present(row: dict[str, Any], candidates: list[str]) -> Optional[str]:
    lower_map = {k.strip().lower(): v for k, v in row.items() if k is not None}
    for cand in candidates:
        val = lower_map.get(cand.lower())
        if val is not None and str(val).strip() != "":
            return str(val).strip()
    return None


def _parse_float(value: Optional[str]) -> Optional[float]:
    if value is None or not value.strip():
        return None
    try:
        return float(value.replace(",", "").strip())
    except ValueError:
        return None


def _parse_bool(value: Optional[str]) -> Optional[bool]:
    if value is None or not value.strip():
        return None
    low = value.strip().lower()
    if low in ("true", "1", "yes", "x"):
        return True
    if low in ("false", "0", "no"):
        return False
    return None


def load_bpi_2019_csv(
    file_path: str | Path,
    max_rows: Optional[int] = None,
) -> tuple[list[dict[str, Any]], DatasetInspectionReport]:
    """Load and inspect a BPI Challenge 2019 CSV file without fabricating missing fields."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"BPI Challenge 2019 CSV not found at: {path}")

    events: list[dict[str, Any]] = []
    invalid_records = 0
    total_rows = 0
    columns: list[str] = []
    inferred_types: dict[str, str] = {}
    warnings: list[str] = []

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = list(reader.fieldnames or [])
        for row in reader:
            if max_rows is not None and total_rows >= max_rows:
                break
            total_rows += 1
            for col in columns:
                if col not in inferred_types or inferred_types[col] == "empty":
                    inferred_types[col] = _infer_value_type(row.get(col))

            case_id = _first_present(
                row,
                ["case:concept:name", "case_id", "caseID", "Case ID"],
            )
            purchasing_doc = _first_present(
                row,
                ["case:Purchasing Document", "Purchasing Document", "purchasing_document", "po_number"],
            )
            item_no = _first_present(row, ["case:Item", "Item", "item"])
            event_name = _first_present(
                row,
                ["concept:name", "eventName", "Activity", "event", "activity"],
            )
            timestamp = _first_present(
                row,
                ["time:timestamp", "Complete Timestamp", "timestamp", "Timestamp"],
            )
            vendor = _first_present(row, ["case:Vendor", "Vendor", "vendor", "vendor_id"])
            vendor_name = _first_present(row, ["case:Name", "Name", "vendor_name", "Vendor Name"])

            if not (case_id or purchasing_doc) or not event_name:
                invalid_records += 1
                continue

            derived_case_id = case_id or f"{purchasing_doc}_{item_no or '0'}"
            events.append(
                {
                    "case_id": derived_case_id,
                    "purchasing_document": purchasing_doc,
                    "item": item_no,
                    "event_name": event_name,
                    "timestamp": timestamp,
                    "vendor_id": vendor,
                    "vendor_name": vendor_name,
                    "company": _first_present(row, ["case:Company", "Company", "company"]),
                    "document_type": _first_present(row, ["case:Document Type", "Document Type"]),
                    "item_category": _first_present(row, ["case:Item Category", "Item Category"]),
                    "item_type": _first_present(row, ["case:Item Type", "Item Type"]),
                    "spend_area": _first_present(row, ["case:Spend area text", "Spend area text"]),
                    "goods_receipt_flag": _parse_bool(
                        _first_present(row, ["case:Goods Receipt", "Goods Receipt"])
                    ),
                    "gr_based_inv_verif": _parse_bool(
                        _first_present(row, ["case:GR-Based Inv. Verif.", "GR-Based Inv. Verif."])
                    ),
                    "cumulative_net_worth_eur": _parse_float(
                        _first_present(
                            row,
                            [
                                "Cumulative net worth (EUR)",
                                "case:Cumulative net worth (EUR)",
                                "net_worth_eur",
                            ],
                        )
                    ),
                    "resource": _first_present(row, ["org:resource", "User", "resource"]),
                }
            )

    if invalid_records:
        warnings.append(f"Skipped {invalid_records} row(s) missing case/PO identifier or event name.")

    report = DatasetInspectionReport(
        dataset_name="BPI Challenge 2019 (CSV)",
        file_path=str(path),
        total_rows_read=total_rows,
        valid_records=len(events),
        invalid_records=invalid_records,
        columns_or_attributes=columns,
        inferred_types=inferred_types,
        warnings=warnings,
    )
    return events, report


def _local_tag(tag: str) -> str:
    return tag.split("}", 1)[-1] if "}" in tag else tag


def _extract_xes_attrs(elem: ET.Element) -> dict[str, str]:
    attrs: dict[str, str] = {}
    for child in elem:
        if _local_tag(child.tag) in ("string", "date", "int", "float", "boolean", "id"):
            key = child.attrib.get("key")
            val = child.attrib.get("value")
            if key is not None and val is not None:
                attrs[key] = val
    return attrs


def load_bpi_2019_xes(
    file_path: str | Path,
    max_traces: Optional[int] = None,
) -> tuple[list[dict[str, Any]], DatasetInspectionReport]:
    """Stream-parse a BPI Challenge 2019 XES event log safely."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"BPI Challenge 2019 XES not found at: {path}")

    events: list[dict[str, Any]] = []
    seen_attrs: set[str] = set()
    inferred_types: dict[str, str] = {}
    total_traces = 0
    invalid_records = 0

    context = ET.iterparse(path, events=("end",))
    for _, elem in context:
        if _local_tag(elem.tag) != "trace":
            continue

        if max_traces is not None and total_traces >= max_traces:
            elem.clear()
            break

        total_traces += 1
        trace_attrs = _extract_xes_attrs(elem)
        for k, v in trace_attrs.items():
            seen_attrs.add(k)
            inferred_types.setdefault(k, _infer_value_type(v))

        case_id = trace_attrs.get("concept:name")
        purchasing_doc = trace_attrs.get("Purchasing Document")
        item_no = trace_attrs.get("Item")

        for child in elem:
            if _local_tag(child.tag) != "event":
                continue
            ev_attrs = _extract_xes_attrs(child)
            for k, v in ev_attrs.items():
                seen_attrs.add(k)
                inferred_types.setdefault(k, _infer_value_type(v))

            event_name = ev_attrs.get("concept:name")
            if not (case_id or purchasing_doc) or not event_name:
                invalid_records += 1
                continue

            events.append(
                {
                    "case_id": case_id or f"{purchasing_doc}_{item_no or '0'}",
                    "purchasing_document": purchasing_doc,
                    "item": item_no,
                    "event_name": event_name,
                    "timestamp": ev_attrs.get("time:timestamp"),
                    "vendor_id": trace_attrs.get("Vendor"),
                    "vendor_name": trace_attrs.get("Name"),
                    "company": trace_attrs.get("Company"),
                    "document_type": trace_attrs.get("Document Type"),
                    "item_category": trace_attrs.get("Item Category"),
                    "item_type": trace_attrs.get("Item Type"),
                    "spend_area": trace_attrs.get("Spend area text"),
                    "goods_receipt_flag": _parse_bool(trace_attrs.get("Goods Receipt")),
                    "gr_based_inv_verif": _parse_bool(trace_attrs.get("GR-Based Inv. Verif.")),
                    "cumulative_net_worth_eur": _parse_float(
                        ev_attrs.get("Cumulative net worth (EUR)")
                        or trace_attrs.get("Cumulative net worth (EUR)")
                    ),
                    "resource": ev_attrs.get("org:resource") or ev_attrs.get("User"),
                }
            )
        elem.clear()

    report = DatasetInspectionReport(
        dataset_name="BPI Challenge 2019 (XES)",
        file_path=str(path),
        total_rows_read=len(events) + invalid_records,
        valid_records=len(events),
        invalid_records=invalid_records,
        columns_or_attributes=sorted(seen_attrs),
        inferred_types=inferred_types,
    )
    return events, report


def load_docile_annotations(path: str | Path, max_docs: Optional[int] = None) -> list[dict[str, Any]]:
    """Load DocILE JSON annotations from a single JSON file or directory of JSON files."""
    target = Path(path)
    if not target.exists():
        raise FileNotFoundError(
            f"DocILE data path not found: {target}. "
            "Request access and download from https://docile.rossum.ai/ before running DocILE tests."
        )

    docs: list[dict[str, Any]] = []
    if target.is_file():
        data = json.loads(target.read_text(encoding="utf-8"))
        if isinstance(data, list):
            docs = data[:max_docs] if max_docs else data
        elif isinstance(data, dict):
            if "documents" in data and isinstance(data["documents"], list):
                docs = data["documents"][:max_docs] if max_docs else data["documents"]
            else:
                docs = [data]
        return docs

    json_files = sorted(target.glob("*.json"))
    for jf in json_files:
        if max_docs is not None and len(docs) >= max_docs:
            break
        payload = json.loads(jf.read_text(encoding="utf-8"))
        if isinstance(payload, dict):
            payload.setdefault("doc_id", jf.stem)
            docs.append(payload)
    return docs
