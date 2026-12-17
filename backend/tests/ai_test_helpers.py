"""Shared test fixtures and isolated in-memory test doubles for PayWise AI unit tests."""

from __future__ import annotations

import json
from pathlib import Path
import sys
from types import SimpleNamespace
from typing import Any, Optional

import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from agent.config import AgentSettings
from agent.schemas import GroqAnalysisOutput


class FakeHindsightClient:
    """In-memory test double mimicking hindsight_client.Hindsight API signatures."""

    def __init__(self, *, fail_on_call: bool = False) -> None:
        self.fail_on_call = fail_on_call
        self.banks: dict[str, dict[str, Any]] = {}
        self.records: dict[str, dict[str, dict[str, Any]]] = {}

    def _check_fail(self) -> None:
        if self.fail_on_call:
            raise ConnectionError("Simulated Hindsight service outage")

    def get_version(self) -> Any:
        self._check_fail()
        return SimpleNamespace(api_version="test-1.3.2")

    def create_bank(self, bank_id: str, name: Optional[str] = None, mission: Optional[str] = None, **_: Any) -> Any:
        self._check_fail()
        self.banks.setdefault(bank_id, {"name": name or bank_id, "mission": mission})
        self.records.setdefault(bank_id, {})
        return SimpleNamespace(bank_id=bank_id)

    def retain(
        self,
        bank_id: str,
        content: str,
        timestamp: Optional[str] = None,
        context: Optional[str] = None,
        document_id: Optional[str] = None,
        metadata: Optional[dict[str, str]] = None,
        tags: Optional[list[str]] = None,
        **_: Any,
    ) -> Any:
        self._check_fail()
        self.records.setdefault(bank_id, {})
        doc_key = document_id or f"doc-{len(self.records[bank_id]) + 1}"
        self.records[bank_id][doc_key] = {
            "id": doc_key,
            "text": content,
            "type": context or "world",
            "occurred_start": timestamp,
            "mentioned_at": timestamp,
            "document_id": doc_key,
            "metadata": dict(metadata or {}),
            "tags": list(tags or []),
        }
        return SimpleNamespace(success=True, bank_id=bank_id, items_count=1)

    def recall(
        self,
        bank_id: str,
        query: str,  # noqa: ARG002
        tags: Optional[list[str]] = None,
        tags_match: str = "any",
        **_: Any,
    ) -> Any:
        self._check_fail()
        bank_docs = list(self.records.get(bank_id, {}).values())
        matched: list[Any] = []
        for rec in bank_docs:
            rec_tags = set(rec.get("tags", []))
            if tags:
                req_tags = set(tags)
                if tags_match in ("all", "all_strict") and not req_tags.issubset(rec_tags):
                    continue
                if tags_match in ("any", "any_strict") and not req_tags.intersection(rec_tags):
                    continue
            matched.append(SimpleNamespace(**rec))
        return SimpleNamespace(results=matched)

    def reflect(self, bank_id: str, query: str, **_: Any) -> Any:  # noqa: ARG002
        self._check_fail()
        bank_docs = list(self.records.get(bank_id, {}).values())
        if not bank_docs:
            return SimpleNamespace(text="")
        summary = " | ".join(d["text"][:100] for d in bank_docs[:3])
        return SimpleNamespace(text=f"Reflection summary ({len(bank_docs)} record(s)): {summary}")


class FakeGroqSDK:
    """In-memory test double mimicking groq.Groq chat.completions.create."""

    def __init__(self, responses: Optional[list[Any]] = None) -> None:
        self.calls: list[dict[str, Any]] = []
        self._responses = list(responses or [])
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))
        self.models = SimpleNamespace(list=lambda: SimpleNamespace(data=[{"id": "llama-3.3-70b-versatile"}]))

    def _create(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        if self._responses:
            nxt = self._responses.pop(0)
            if isinstance(nxt, Exception):
                raise nxt
            if isinstance(nxt, str):
                content = nxt
            else:
                content = json.dumps(nxt)
        else:
            content = GroqAnalysisOutput(
                summary_explanation="Clean invoice context verified against PO and vendor history.",
                suggested_recommendation="APPROVE",
                llm_risk_adjustment=0,
                confirmed_discrepancies=[],
                potential_anomalies=[],
                missing_information=[],
                ai_observations=["Invoice fields and PO details align."],
                vendor_history_assessment="Consistent with prior verified records.",
                policy_considerations=[],
            ).model_dump_json()

        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
        )


@pytest.fixture
def test_settings() -> AgentSettings:
    """Deterministic unit-test settings without relying on host .env."""
    return AgentSettings(
        GROQ_API_KEY="gsk_test_dummy_key",
        GROQ_MODEL="llama-3.3-70b-versatile",
        GROQ_TIMEOUT_SECONDS=5.0,
        GROQ_MAX_RETRIES=2,
        HINDSIGHT_API_KEY="hs_test_dummy_key",
        HINDSIGHT_BASE_URL="https://api.hindsight.ai",
        RISK_LOW_MAX=30,
        RISK_MEDIUM_MAX=60,
        DEFAULT_APPROVAL_THRESHOLD=10000.0,
    )
