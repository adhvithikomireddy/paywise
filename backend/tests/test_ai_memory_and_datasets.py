"""Tests for Hindsight persistent memory, vendor isolation, outages, and BPI/DocILE datasets."""

from __future__ import annotations

import os
from pathlib import Path
import pytest

from agent.config import AgentSettings
from agent.hindsight_memory import HindsightMemoryManager
from data.data_normalizer import normalize_bpi_events, normalize_docile_document
from data.dataset_loader import load_bpi_2019_csv, load_docile_annotations
from data.hindsight_ingestion import ingest_bpi_2019_to_hindsight
from tests.ai_test_helpers import FakeHindsightClient


def test_hindsight_memory_retention_retrieval_and_vendor_isolation(test_settings: AgentSettings) -> None:
    """Scenario 10: Hindsight retains, recalls, reflects, and isolates vendors strictly."""
    fake_hs = FakeHindsightClient()
    mgr = HindsightMemoryManager(settings=test_settings, client=fake_hs)

    mgr.retain_vendor_memory(
        vendor_name="Vendor Alpha",
        content="Verified payment history amount=1200.00 bank_reference=IBAN-ALPHA-111",
        tags=["verified_payment"],
        metadata={"amount": "1200.00", "bank_reference": "IBAN-ALPHA-111"},
    )
    mgr.retain_vendor_memory(
        vendor_name="Vendor Beta",
        content="Verified discrepancy: billed wrong PO amount=9900.00",
        tags=["verified_discrepancy"],
        metadata={"amount": "9900.00"},
    )

    alpha_ctx = mgr.retrieve_vendor_context("Vendor Alpha", invoice_number="INV-1", total_amount=1200.0)
    beta_ctx = mgr.retrieve_vendor_context("Vendor Beta", invoice_number="INV-2", total_amount=9900.0)

    assert alpha_ctx.memory_retrieved is True
    assert len(alpha_ctx.transactions) == 1
    assert len(alpha_ctx.verified_discrepancies) == 0
    assert alpha_ctx.known_bank_reference == "IBAN-ALPHA-111"
    assert "Vendor Beta" not in (alpha_ctx.reflection_summary or "")

    assert beta_ctx.memory_retrieved is True
    assert len(beta_ctx.verified_discrepancies) == 1
    assert "IBAN-ALPHA-111" not in str(beta_ctx.transactions)


def test_hindsight_missing_config_returns_memory_not_retrieved() -> None:
    """Scenario 12: Missing Hindsight configuration does not fake memory retrieval."""
    settings = AgentSettings(HINDSIGHT_API_KEY=None, HINDSIGHT_BASE_URL=None, _env_file=None)
    mgr = HindsightMemoryManager(settings=settings)

    health = mgr.check_health()
    assert health.status == "not_configured"

    ctx = mgr.retrieve_vendor_context("Vendor Alpha")
    assert ctx.memory_retrieved is False
    assert ctx.memory_error is not None


def test_hindsight_outage_is_handled_gracefully(test_settings: AgentSettings) -> None:
    """Scenario 15: Hindsight service outage marks memory_retrieved=False rather than crashing."""
    failing_hs = FakeHindsightClient(fail_on_call=True)
    mgr = HindsightMemoryManager(settings=test_settings, client=failing_hs)

    health = mgr.check_health()
    assert health.status == "unhealthy"

    ctx = mgr.retrieve_vendor_context("Vendor Alpha")
    assert ctx.memory_retrieved is False
    assert "outage" in (ctx.memory_error or "").lower()


def test_bpi_dataset_invalid_records_and_duplicate_ingestion(
    tmp_path: Path,
    test_settings: AgentSettings,
) -> None:
    """Scenarios 16 & 17: Invalid BPI CSV records are skipped safely; duplicate ingestion is idempotent."""
    csv_path = tmp_path / "bpi_sample.csv"
    csv_path.write_text(
        "\n".join(
            [
                "case:concept:name,case:Purchasing Document,case:Item,concept:name,time:timestamp,case:Vendor,case:Name,case:Item Category,Cumulative net worth (EUR)",
                "PO1_10,PO1,10,Create Purchase Order Item,2018-03-01T10:00:00Z,V001,Nordic Coatings GmbH,3-way match invoice after GR,2500.00",
                "PO1_10,PO1,10,Record Goods Receipt,2018-03-05T14:00:00Z,V001,Nordic Coatings GmbH,3-way match invoice after GR,2500.00",
                "PO1_10,PO1,10,Record Invoice Receipt,2018-03-10T09:00:00Z,V001,Nordic Coatings GmbH,3-way match invoice after GR,2500.00",
                "PO1_10,PO1,10,Clear Invoice,2018-03-20T12:00:00Z,V001,Nordic Coatings GmbH,3-way match invoice after GR,2500.00",
                ",,,,,,,",  # Invalid blank row
                "PO2_10,PO2,10,,2018-04-01T08:00:00Z,V001,Nordic Coatings GmbH,,100.00",  # Invalid row missing event_name
            ]
        ),
        encoding="utf-8",
    )

    events, inspection = load_bpi_2019_csv(csv_path)
    assert inspection.total_rows_read == 6
    assert inspection.valid_records == 4
    assert inspection.invalid_records == 2

    cases, summaries = normalize_bpi_events(events)
    assert len(cases) == 1
    assert cases[0].has_invoice_receipt is True
    assert cases[0].has_invoice_clearance is True
    assert cases[0].clearance_days_observed == 10.12
    assert len(summaries) == 1

    fake_hs = FakeHindsightClient()
    mgr = HindsightMemoryManager(settings=test_settings, client=fake_hs)
    manifest = tmp_path / "manifest.json"

    first_report = ingest_bpi_2019_to_hindsight(csv_path, memory_manager=mgr, manifest_path=manifest)
    assert first_report.records_ingested == 1
    assert first_report.duplicates_skipped == 0

    second_report = ingest_bpi_2019_to_hindsight(csv_path, memory_manager=mgr, manifest_path=manifest)
    assert second_report.records_ingested == 0
    assert second_report.duplicates_skipped == 1


def test_docile_annotation_normalization(tmp_path: Path) -> None:
    """DocILE annotation structure normalizes cleanly into InvoiceData(source_dataset='docile')."""
    doc_file = tmp_path / "docile_sample.json"
    doc_file.write_text(
        """
        {
          "doc_id": "docile_001",
          "fields": [
            {"field_type": "vendor_name", "text": "Rossum Office Supplies"},
            {"field_type": "document_id", "text": "INV-9981"},
            {"field_type": "date_issue", "text": "2024-05-01"},
            {"field_type": "amount_total", "text": "1,250.50"},
            {"field_type": "currency", "text": "USD"},
            {"field_type": "order_id", "text": "PO-442"}
          ],
          "line_items": [
            {
              "fields": [
                {"field_type": "line_item_description", "text": "Printer Paper"},
                {"field_type": "line_item_quantity", "text": "10"},
                {"field_type": "line_item_amount_total", "text": "1250.50"}
              ]
            }
          ]
        }
        """,
        encoding="utf-8",
    )

    docs = load_docile_annotations(doc_file)
    assert len(docs) == 1
    inv = normalize_docile_document(docs[0])
    assert inv.vendor_name == "Rossum Office Supplies"
    assert inv.invoice_number == "INV-9981"
    assert inv.total_amount == 1250.50
    assert inv.purchase_order_number == "PO-442"
    assert inv.source_dataset == "docile"
    assert len(inv.line_items) == 1


@pytest.mark.skipif(
    not os.getenv("HINDSIGHT_API_KEY") or os.getenv("RUN_LIVE_TESTS") != "1",
    reason="Set HINDSIGHT_API_KEY and RUN_LIVE_TESTS=1 to run live Hindsight integration test.",
)
def test_hindsight_live_connection() -> None:
    """Live Hindsight smoke check when real credentials and RUN_LIVE_TESTS=1 are set."""
    mgr = HindsightMemoryManager()
    try:
        health = mgr.check_health()
        assert health.status == "healthy"
    finally:
        mgr.close()
