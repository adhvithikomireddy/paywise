"""Tests for Hindsight memory categorisation logic."""

import pytest

from app.integrations.hindsight_client import MemoryItem
from app.services.hindsight_service import _categorize_memory


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Invoice INV-1 was not approved due to uncontracted surcharge.", "previous_vendor_issues"),
        ("Stripped unapproved support fee from invoice.", "previous_vendor_issues"),
        ("Invoice was rejected by Finance Controller.", "previous_vendor_issues"),
        ("Invoice INV-2 was approved and paid on schedule.", "historical_approval_decisions"),
        ("Company Policy AP-402 requires manual review above threshold.", "company_payment_policies"),
        ("Correction issued after vendor clarification.", "previous_invoice_corrections"),
    ],
)
def test_categorize_memory_text_fallback(text: str, expected: str) -> None:
    item = MemoryItem(text=text, category="", source_provider="mock_hindsight")
    assert _categorize_memory(item) == expected


def test_categorize_memory_prefers_metadata_over_text_and_category() -> None:
    item = MemoryItem(
        text="Invoice was rejected despite appearing approved in old note.",
        category="historical_approval_decisions",
        source_provider="mock_hindsight",
        metadata={"memory_category": "previous_vendor_issues"},
    )
    assert _categorize_memory(item) == "previous_vendor_issues"


def test_categorize_memory_uses_valid_category_when_metadata_absent() -> None:
    item = MemoryItem(
        text="Some vendor note mentioning approved.",
        category="previous_invoice_corrections",
        source_provider="mock_hindsight",
    )
    assert _categorize_memory(item) == "previous_invoice_corrections"
