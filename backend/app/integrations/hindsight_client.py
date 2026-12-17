"""Modular Hindsight long-term memory client adapter.

Uses the verified `hindsight_client.Hindsight` SDK (`retain`, `recall`, `reflect`, `get_version`)
when configured and enabled, or an explicit local adapter/disabled mode otherwise.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
import time
from typing import Any, Dict, List, Optional

from hindsight_client import Hindsight

from app.config import Settings
from app.utils.exceptions import ExternalServiceError
from app.utils.logger import get_logger

logger = get_logger(__name__)


@dataclass
class MemoryItem:
    """Single retrieved memory entry."""

    text: str
    category: str
    source_provider: str
    document_id: Optional[str] = None
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class RetentionResult:
    """Outcome of a Hindsight retain call."""

    success: bool
    provider: str
    status: str
    error: Optional[str] = None


class HindsightAdapter(ABC):
    """Abstract interface for vendor-scoped long-term memory operations."""

    provider_name: str = "base"

    @abstractmethod
    def recall_memories(self, *, bank_id: str, query: str) -> List[MemoryItem]:
        """Retrieve relevant memories scoped to a vendor memory bank."""

    @abstractmethod
    def retain_memory(
        self,
        *,
        bank_id: str,
        content: str,
        document_id: str,
        context: str,
        metadata: Dict[str, str],
        tags: List[str],
    ) -> RetentionResult:
        """Retain a verified human decision in the vendor memory bank."""

    def reflect_memory(self, *, bank_id: str, query: str) -> Optional[str]:
        """Synthesize insights over a Hindsight memory bank when supported."""
        return None

    def check_health(self) -> Dict[str, Any]:
        """Return adapter health metadata."""
        return {"status": "healthy", "configured": True, "provider": self.provider_name}


class RealHindsightAdapter(HindsightAdapter):
    """Adapter backed by the official `hindsight-client` SDK."""

    provider_name = "hindsight"

    def __init__(self, base_url: str, api_key: Optional[str], timeout_seconds: float = 10.0) -> None:
        self.base_url = base_url.strip()
        self.api_key = api_key.strip() if api_key else None
        self.timeout_seconds = timeout_seconds

    def _build_client(self) -> Hindsight:
        return Hindsight(
            base_url=self.base_url,
            api_key=self.api_key,
            timeout=self.timeout_seconds,
            max_attempts=2,
        )

    def _close_client(self, client: Any) -> None:
        close_fn = getattr(client, "close", None)
        if callable(close_fn):
            try:
                close_fn()
            except Exception:
                pass

    def recall_memories(self, *, bank_id: str, query: str) -> List[MemoryItem]:
        client = self._build_client()
        try:
            response = client.recall(
                bank_id=bank_id,
                query=query,
                max_tokens=2048,
                budget="mid",
            )
        except Exception as exc:
            if type(exc).__name__ == "NotFoundException" or getattr(exc, "status", None) == 404:
                return []
            logger.warning("Hindsight recall failed for bank %s: %s", bank_id, type(exc).__name__)
            raise ExternalServiceError(
                f"Hindsight memory retrieval failed: {type(exc).__name__}",
                details={"provider": self.provider_name, "bank_id": bank_id},
            ) from exc
        finally:
            self._close_client(client)

        items: List[MemoryItem] = []
        for res in getattr(response, "results", None) or []:
            meta = getattr(res, "metadata", None) or {}
            category = meta.get("memory_category", "previous_vendor_issues")
            items.append(
                MemoryItem(
                    text=getattr(res, "text", ""),
                    category=category,
                    source_provider=self.provider_name,
                    document_id=getattr(res, "document_id", None),
                    metadata=meta,
                )
            )
        return items

    def retain_memory(
        self,
        *,
        bank_id: str,
        content: str,
        document_id: str,
        context: str,
        metadata: Dict[str, str],
        tags: List[str],
    ) -> RetentionResult:
        client = self._build_client()
        try:
            resp = client.retain(
                bank_id=bank_id,
                content=content,
                document_id=document_id,
                context=context,
                metadata=metadata,
                tags=tags,
                update_mode="replace",
            )
            ok = bool(getattr(resp, "success", True))
            return RetentionResult(
                success=ok,
                provider=self.provider_name,
                status="RETAINED" if ok else "FAILED",
                error=None if ok else "Hindsight retain returned success=false",
            )
        except Exception as exc:
            logger.warning("Hindsight retain failed for bank %s: %s", bank_id, type(exc).__name__)
            return RetentionResult(
                success=False,
                provider=self.provider_name,
                status="FAILED",
                error=f"{type(exc).__name__}: {exc}",
            )
        finally:
            self._close_client(client)

    def reflect_memory(self, *, bank_id: str, query: str) -> Optional[str]:
        client = self._build_client()
        try:
            resp = client.reflect(bank_id=bank_id, query=query, budget="low", max_tokens=512)
            text = getattr(resp, "text", None)
            return str(text).strip() if text else None
        except Exception as exc:
            logger.warning("Hindsight reflect skipped for bank %s: %s", bank_id, type(exc).__name__)
            return None
        finally:
            self._close_client(client)

    def check_health(self) -> Dict[str, Any]:
        start = time.perf_counter()
        client = self._build_client()
        try:
            ver = client.get_version()
            return {
                "status": "healthy",
                "configured": True,
                "provider": self.provider_name,
                "baseUrl": self.base_url,
                "version": getattr(ver, "api_version", str(ver)),
                "latencyMs": round((time.perf_counter() - start) * 1000, 2),
            }
        except Exception as exc:
            return {
                "status": "unhealthy",
                "configured": True,
                "provider": self.provider_name,
                "baseUrl": self.base_url,
                "detail": type(exc).__name__,
                "latencyMs": round((time.perf_counter() - start) * 1000, 2),
            }
        finally:
            self._close_client(client)


class DisabledHindsightAdapter(HindsightAdapter):
    """Explicitly reports Hindsight is disabled/unconfigured without fabricating memories."""

    provider_name = "disabled"

    def recall_memories(self, *, bank_id: str, query: str) -> List[MemoryItem]:
        return []

    def retain_memory(
        self,
        *,
        bank_id: str,
        content: str,
        document_id: str,
        context: str,
        metadata: Dict[str, str],
        tags: List[str],
    ) -> RetentionResult:
        return RetentionResult(
            success=False,
            provider=self.provider_name,
            status="SKIPPED",
            error="Hindsight integration is disabled (HINDSIGHT_ENABLED=false).",
        )

    def check_health(self) -> Dict[str, Any]:
        return {"status": "disabled", "configured": False, "provider": self.provider_name}


class MockHindsightAdapter(HindsightAdapter):
    """In-process mock memory store strictly for isolated testing (explicitly labelled mock)."""

    provider_name = "mock_hindsight"

    def __init__(self) -> None:
        self._banks: Dict[str, Dict[str, MemoryItem]] = {}

    def recall_memories(self, *, bank_id: str, query: str) -> List[MemoryItem]:
        bank = self._banks.get(bank_id, {})
        query_tokens = {tok for tok in query.lower().split() if len(tok) > 2}
        if not query_tokens:
            return list(bank.values())
        scored: List[tuple[int, MemoryItem]] = []
        for item in bank.values():
            overlap = sum(1 for tok in query_tokens if tok in item.text.lower())
            if overlap > 0 or not bank:
                scored.append((overlap, item))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [item for _, item in scored] if scored else list(bank.values())

    def retain_memory(
        self,
        *,
        bank_id: str,
        content: str,
        document_id: str,
        context: str,
        metadata: Dict[str, str],
        tags: List[str],
    ) -> RetentionResult:
        bank = self._banks.setdefault(bank_id, {})
        category = metadata.get("memory_category", "historical_approval_decisions")
        # Deduplicate by document_id
        bank[document_id] = MemoryItem(
            text=content,
            category=category,
            source_provider=self.provider_name,
            document_id=document_id,
            metadata=dict(metadata),
        )
        return RetentionResult(
            success=True,
            provider=self.provider_name,
            status="MOCK_RETAINED",
            error=None,
        )

    def reflect_memory(self, *, bank_id: str, query: str) -> Optional[str]:  # noqa: ARG002
        bank = self._banks.get(bank_id, {})
        if not bank:
            return None
        return " | ".join(item.text[:120] for item in list(bank.values())[:3])


def build_hindsight_adapter(settings: Settings) -> HindsightAdapter:
    """Select the real Hindsight SDK adapter when enabled & configured, else disabled."""
    if settings.hindsight_enabled and settings.hindsight_base_url.strip():
        return RealHindsightAdapter(
            base_url=settings.hindsight_base_url,
            api_key=settings.hindsight_api_key,
            timeout_seconds=settings.hindsight_timeout_seconds,
        )
    return DisabledHindsightAdapter()
