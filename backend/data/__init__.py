"""Real-world dataset loaders, normalizers, and Hindsight ingestion pipelines."""

from __future__ import annotations

from typing import Any

__all__ = [
    "DatasetIngestionReport",
    "DatasetInspectionReport",
    "NormalizedBPICase",
    "NormalizedBPIVendorSummary",
    "ingest_bpi_2019_to_hindsight",
    "load_bpi_2019_csv",
    "load_bpi_2019_xes",
    "load_docile_annotations",
    "normalize_bpi_events",
    "normalize_docile_document",
]


def __getattr__(name: str) -> Any:
    if name in ("NormalizedBPICase", "NormalizedBPIVendorSummary", "normalize_bpi_events", "normalize_docile_document"):
        from data import data_normalizer

        return getattr(data_normalizer, name)
    if name in ("DatasetInspectionReport", "load_bpi_2019_csv", "load_bpi_2019_xes", "load_docile_annotations"):
        from data import dataset_loader

        return getattr(dataset_loader, name)
    if name in ("DatasetIngestionReport", "ingest_bpi_2019_to_hindsight"):
        from data import hindsight_ingestion

        return getattr(hindsight_ingestion, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
