"""Idempotent BPI Challenge 2019 ingestion into Hindsight vendor memory."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Literal, Optional

from pydantic import BaseModel, Field

from agent.hindsight_memory import HindsightMemoryManager, build_document_id
from data.data_normalizer import NormalizedBPIVendorSummary, normalize_bpi_events
from data.dataset_loader import DatasetInspectionReport, load_bpi_2019_csv, load_bpi_2019_xes


class DatasetIngestionReport(BaseModel):
    """Summary of BPI Challenge 2019 processing and Hindsight memory ingestion."""

    source_file: str
    source_dataset: str = "bpi_2019"
    inspection: DatasetInspectionReport
    total_cases_grouped: int = 0
    total_vendors_aggregated: int = 0
    records_ingested: int = 0
    duplicates_skipped: int = 0
    policies_seeded: int = 0
    errors: list[str] = Field(default_factory=list)


def _load_manifest(manifest_path: Path) -> set[str]:
    if not manifest_path.exists():
        return set()
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
        return set(data.get("ingested_document_ids", []))
    except Exception:
        return set()


def _save_manifest(manifest_path: Path, doc_ids: set[str]) -> None:
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(
        json.dumps({"ingested_document_ids": sorted(doc_ids)}, indent=2),
        encoding="utf-8",
    )


def _format_vendor_summary_text(summary: NormalizedBPIVendorSummary) -> str:
    parts = [
        f"[BPI_2019 HISTORICAL P2P SUMMARY] vendor={summary.vendor_display_name}",
        f"(vendor_id={summary.vendor_id or 'N/A'}).",
        f"Observed {summary.po_item_count} PO line item(s):",
        f"{summary.cases_with_goods_receipt} had goods receipt events,",
        f"{summary.cases_with_invoice_receipt} had Record Invoice Receipt events,",
        f"{summary.cases_with_invoice_clearance} had Clear Invoice events.",
    ]
    if summary.avg_net_worth_eur is not None:
        parts.append(
            f"Observed net_worth_eur avg={summary.avg_net_worth_eur} max={summary.max_net_worth_eur}."
        )
    if summary.avg_clearance_days is not None:
        parts.append(f"Observed receipt-to-clearance span avg_days={summary.avg_clearance_days}.")
    if summary.item_categories:
        parts.append(f"Item categories: {', '.join(summary.item_categories)}.")
    if summary.earliest_timestamp or summary.latest_timestamp:
        parts.append(
            f"Observed timestamp range: {summary.earliest_timestamp or 'unknown'} to {summary.latest_timestamp or 'unknown'}."
        )
    return " ".join(parts)


def ingest_bpi_2019_to_hindsight(
    file_path: str | Path,
    *,
    memory_manager: Optional[HindsightMemoryManager] = None,
    tenant_id: str = "default",
    manifest_path: str | Path = "data/.bpi_ingestion_manifest.json",
    max_records: Optional[int] = None,
    max_vendors: Optional[int] = None,
    target_mode: Literal["agent", "app", "both"] = "agent",
    seed_policies: bool = False,
    verbose: bool = False,
) -> DatasetIngestionReport:
    """Load, inspect, normalize, and idempotently ingest BPI 2019 data into Hindsight."""
    path = Path(file_path)
    suffix = path.suffix.lower()
    if suffix == ".csv":
        events, inspection = load_bpi_2019_csv(path, max_rows=max_records)
    elif suffix in (".xes", ".xml"):
        events, inspection = load_bpi_2019_xes(path, max_traces=max_records)
    else:
        raise ValueError(f"Unsupported BPI 2019 file format '{suffix}'. Expected .csv or .xes.")

    cases, vendor_summaries = normalize_bpi_events(events)
    if max_vendors is not None:
        vendor_summaries = vendor_summaries[:max_vendors]

    owns_mgr = memory_manager is None
    mgr = memory_manager or HindsightMemoryManager()
    manifest_file = Path(manifest_path)
    ingested_ids = _load_manifest(manifest_file)

    app_hs_service = None
    policies_seeded = 0
    if target_mode in ("app", "both") or seed_policies:
        from app.config import get_settings as get_app_settings
        from app.services.hindsight_service import HindsightService

        app_hs_service = HindsightService(get_app_settings())
        if seed_policies:
            if verbose:
                print("Seeding default company AP policies into Hindsight...", flush=True)
            results = app_hs_service.seed_default_company_policies()
            policies_seeded = sum(1 for r in results if r.success)

    ingested_count = 0
    skipped_count = 0
    errors: list[str] = []
    total_vendors = len(vendor_summaries)

    try:
        for idx, summary in enumerate(vendor_summaries, start=1):
            doc_id = build_document_id(
                "bpi2019",
                tenant_id,
                target_mode,
                summary.vendor_id or summary.vendor_display_name,
                str(summary.po_item_count),
                summary.earliest_timestamp or "",
                summary.latest_timestamp or "",
            )
            if doc_id in ingested_ids:
                skipped_count += 1
                continue

            content = _format_vendor_summary_text(summary)
            meta: dict[str, str] = {
                "po_item_count": str(summary.po_item_count),
                "invoice_receipt_count": str(summary.cases_with_invoice_receipt),
                "invoice_clearance_count": str(summary.cases_with_invoice_clearance),
                "source_dataset": "bpi_2019",
                "memory_category": "historical_approval_decisions",
            }
            if summary.avg_net_worth_eur is not None:
                meta["amount"] = str(summary.avg_net_worth_eur)

            try:
                if target_mode in ("agent", "both"):
                    mgr.retain_vendor_memory(
                        vendor_name=summary.vendor_display_name,
                        vendor_id=summary.vendor_id,
                        tenant_id=tenant_id,
                        content=content,
                        document_id=doc_id,
                        context="bpi_2019_historical_p2p",
                        tags=["bpi_2019", "historical_pattern"],
                        metadata=meta,
                        timestamp=summary.latest_timestamp,
                        source_dataset="bpi_2019",
                    )
                if target_mode in ("app", "both") and app_hs_service is not None:
                    from app.services.hindsight_service import build_vendor_bank_id

                    bank_id = build_vendor_bank_id(summary.vendor_id, summary.vendor_display_name)
                    res = app_hs_service.adapter.retain_memory(
                        bank_id=bank_id,
                        content=content,
                        document_id=doc_id,
                        context="bpi_2019_historical_p2p",
                        metadata=meta,
                        tags=["paywise", "bpi_2019", "historical_pattern"],
                    )
                    if not res.success:
                        raise RuntimeError(res.error or "App Hindsight retain failed")
                ingested_ids.add(doc_id)
                ingested_count += 1
                if verbose:
                    print(
                        f"[{idx}/{total_vendors}] Ingested {summary.vendor_display_name} ({summary.po_item_count} PO items)",
                        flush=True,
                    )
            except Exception as exc:
                errors.append(f"Vendor '{summary.vendor_display_name}': {exc}")
                if verbose:
                    print(f"[{idx}/{total_vendors}] Error for {summary.vendor_display_name}: {exc}", flush=True)
    finally:
        _save_manifest(manifest_file, ingested_ids)
        if owns_mgr:
            mgr.close()

    return DatasetIngestionReport(
        source_file=str(path),
        inspection=inspection,
        total_cases_grouped=len(cases),
        total_vendors_aggregated=total_vendors,
        records_ingested=ingested_count,
        duplicates_skipped=skipped_count,
        policies_seeded=policies_seeded,
        errors=errors,
    )


def _main() -> None:
    import argparse

    parser = argparse.ArgumentParser(description="Ingest BPI Challenge 2019 CSV/XES into Hindsight.")
    parser.add_argument("dataset_path", help="Path to downloaded BPI Challenge 2019 .csv or .xes file")
    parser.add_argument("--tenant-id", default="default", help="Target tenant ID")
    parser.add_argument("--max-records", type=int, default=None, help="Optional max rows/traces to read")
    parser.add_argument("--max-vendors", type=int, default=None, help="Optional max aggregated vendors to ingest")
    parser.add_argument(
        "--target-mode",
        choices=("agent", "app", "both"),
        default="both",
        help="Write to standalone agent banks, Member 3 FastAPI app banks, or both (default: both).",
    )
    parser.add_argument(
        "--seed-policies",
        action="store_true",
        help="Also seed default company AP policies (AP-401..403) into Hindsight.",
    )
    parser.add_argument("--quiet", action="store_true", help="Suppress per-vendor progress output")
    args = parser.parse_args()

    report = ingest_bpi_2019_to_hindsight(
        args.dataset_path,
        tenant_id=args.tenant_id,
        max_records=args.max_records,
        max_vendors=args.max_vendors,
        target_mode=args.target_mode,
        seed_policies=args.seed_policies,
        verbose=not args.quiet,
    )
    print(report.model_dump_json(indent=2))


if __name__ == "__main__":
    _main()
