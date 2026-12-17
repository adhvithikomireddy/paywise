"""Persistent Hindsight long-term memory integration for PayWise AI."""

from __future__ import annotations

import hashlib
import logging
import re
import time
from typing import Any, Optional

from hindsight_client import Hindsight

from agent.config import AgentSettings, get_settings, redact_secrets
from agent.schemas import (
    ComponentHealth,
    MemoryItem,
    VendorHistoryContext,
)


logger = logging.getLogger("paywise.hindsight")


class HindsightMemoryError(Exception):
    """Base error raised by the Hindsight memory integration."""


class HindsightConfigurationError(HindsightMemoryError):
    """Raised when Hindsight connection settings are missing or invalid."""


class HindsightUnavailableError(HindsightMemoryError):
    """Raised when Hindsight service is unreachable or fails."""


def normalize_slug(value: Optional[str], fallback: str = "unknown") -> str:
    """Create a deterministic, URL-safe identifier slug for bank/tag isolation."""
    if not value or not value.strip():
        return fallback
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return cleaned or fallback


def build_vendor_key(vendor_name: Optional[str], vendor_id: Optional[str] = None) -> str:
    """Resolve a canonical vendor key while keeping vendor isolation consistent."""
    if vendor_id and vendor_id.strip():
        return normalize_slug(vendor_id)
    return normalize_slug(vendor_name, fallback="unknown-vendor")


def build_document_id(prefix: str, *parts: Optional[str]) -> str:
    """Generate a deterministic idempotent document_id for Hindsight retain."""
    joined = "|".join((p or "").strip().lower() for p in parts)
    digest = hashlib.sha256(f"{prefix}:{joined}".encode("utf-8")).hexdigest()[:24]
    return f"{prefix}-{digest}"


def vendor_bank_id(tenant_id: str, vendor_key: str) -> str:
    """Isolated Hindsight bank ID for a single vendor's facts and transactions."""
    return f"paywise-{normalize_slug(tenant_id, 'default')}-vendor-{normalize_slug(vendor_key)}"


def experience_bank_id(tenant_id: str, vendor_key: str) -> str:
    """Isolated Hindsight bank ID for invoice analyses and human feedback per vendor."""
    return f"paywise-{normalize_slug(tenant_id, 'default')}-exp-{normalize_slug(vendor_key)}"


def policy_bank_id(tenant_id: str) -> str:
    """Tenant-scoped Hindsight bank ID for company AP policies."""
    return f"paywise-{normalize_slug(tenant_id, 'default')}-policies"


def _extract_numeric_amounts(text: str) -> list[float]:
    matches = re.findall(r"(?:amount|total|net_worth|value)\s*[:=]\s*([0-9]+(?:\.[0-9]+)?)", text, flags=re.I)
    amounts: list[float] = []
    for m in matches:
        try:
            amounts.append(float(m))
        except ValueError:
            continue
    return amounts


def _extract_bank_reference(text: str) -> Optional[str]:
    match = re.search(r"bank_ref(?:erence)?\s*[:=]\s*([A-Za-z0-9\-_*]+)", text, flags=re.I)
    if match:
        return match.group(1).strip()
    return None


class HindsightMemoryManager:
    """Manages isolated Vendor, Policy, and Experience memories using Hindsight."""

    def __init__(
        self,
        settings: Optional[AgentSettings] = None,
        client: Optional[Any] = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._client = client
        self._initialized_banks: set[str] = set()

    def _is_cloud_url(self, base_url: str) -> bool:
        return "api.hindsight.ai" in base_url.lower()

    def is_configured(self) -> bool:
        if self._client is not None:
            return True
        if not self.settings.hindsight_base_url:
            return False
        if self._is_cloud_url(self.settings.hindsight_base_url) and not self.settings.hindsight_api_key:
            return False
        return True

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self.settings.hindsight_base_url:
            raise HindsightConfigurationError("HINDSIGHT_BASE_URL is not configured.")
        if self._is_cloud_url(self.settings.hindsight_base_url) and not self.settings.hindsight_api_key:
            raise HindsightConfigurationError(
                "HINDSIGHT_API_KEY is required when connecting to Hindsight Cloud (https://api.hindsight.ai)."
            )
        self._client = Hindsight(
            base_url=self.settings.hindsight_base_url,
            api_key=self.settings.hindsight_api_key,
            timeout=self.settings.hindsight_timeout_seconds,
            max_attempts=self.settings.hindsight_max_attempts,
        )
        return self._client

    def _ensure_bank(self, bank_id: str, mission: str) -> None:
        if bank_id in self._initialized_banks:
            return
        client = self._get_client()
        try:
            client.create_bank(bank_id=bank_id, name=bank_id, mission=mission)
        except Exception as exc:
            # Bank creation may already exist or not be permitted for scoped tokens; log and continue to retain/recall.
            logger.debug("create_bank note for %s: %s", bank_id, redact_secrets(str(exc)))
        self._initialized_banks.add(bank_id)

    def retain_vendor_memory(
        self,
        vendor_name: str,
        content: str,
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        document_id: Optional[str] = None,
        context: str = "vendor_history",
        tags: Optional[list[str]] = None,
        metadata: Optional[dict[str, str]] = None,
        timestamp: Optional[str] = None,
        source_dataset: str = "application",
    ) -> dict[str, Any]:
        """Retain a vendor-specific transaction, verified discrepancy, or profile update."""
        client = self._get_client()
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        bank = vendor_bank_id(tenant_id, vendor_key)
        self._ensure_bank(
            bank,
            mission=(
                f"Store isolated Accounts Payable history, verified discrepancies, and verified "
                f"payment behavior exclusively for vendor '{vendor_key}' in tenant '{tenant_id}'."
            ),
        )

        doc_id = document_id or build_document_id("vendor", tenant_id, vendor_key, source_dataset, content)
        merged_tags = sorted(set((tags or []) + [f"vendor:{vendor_key}", f"tenant:{tenant_id}", f"source:{source_dataset}"]))
        merged_meta = {"vendor_key": vendor_key, "tenant_id": tenant_id, "source_dataset": source_dataset}
        if metadata:
            merged_meta.update({str(k): str(v) for k, v in metadata.items()})

        try:
            resp = client.retain(
                bank_id=bank,
                content=content,
                document_id=doc_id,
                context=context,
                tags=merged_tags,
                metadata=merged_meta,
                timestamp=timestamp,
                update_mode="replace",
            )
            return {
                "success": bool(getattr(resp, "success", True)),
                "bank_id": bank,
                "document_id": doc_id,
                "vendor_key": vendor_key,
            }
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to retain vendor memory in Hindsight: {redact_secrets(str(exc))}"
            ) from exc

    def retain_policy_memory(
        self,
        policy_id: str,
        content: str,
        *,
        tenant_id: str = "default",
        tags: Optional[list[str]] = None,
        metadata: Optional[dict[str, str]] = None,
    ) -> dict[str, Any]:
        """Retain company Accounts Payable policy rules into the tenant policy bank."""
        client = self._get_client()
        bank = policy_bank_id(tenant_id)
        self._ensure_bank(
            bank,
            mission=f"Store official buyer-side Accounts Payable approval and verification policies for tenant '{tenant_id}'.",
        )
        doc_id = build_document_id("policy", tenant_id, policy_id)
        merged_tags = sorted(set((tags or []) + ["policy", f"tenant:{tenant_id}"]))
        merged_meta = {"policy_id": policy_id, "tenant_id": tenant_id}
        if metadata:
            merged_meta.update({str(k): str(v) for k, v in metadata.items()})

        try:
            resp = client.retain(
                bank_id=bank,
                content=content,
                document_id=doc_id,
                context="company_policy",
                tags=merged_tags,
                metadata=merged_meta,
                update_mode="replace",
            )
            return {"success": bool(getattr(resp, "success", True)), "bank_id": bank, "document_id": doc_id}
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to retain policy memory in Hindsight: {redact_secrets(str(exc))}"
            ) from exc

    def retain_experience_memory(
        self,
        vendor_name: str,
        invoice_id: str,
        content: str,
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        document_id: Optional[str] = None,
        record_kind: str = "human_decision",
        tags: Optional[list[str]] = None,
        metadata: Optional[dict[str, str]] = None,
        timestamp: Optional[str] = None,
    ) -> dict[str, Any]:
        """Retain invoice analysis or verified human decision in the vendor's experience bank."""
        client = self._get_client()
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        bank = experience_bank_id(tenant_id, vendor_key)
        self._ensure_bank(
            bank,
            mission=(
                f"Store invoice investigation outcomes and verified human decisions for vendor '{vendor_key}'. "
                f"Distinguish verified human decisions from unverified AI predictions."
            ),
        )
        doc_id = document_id or build_document_id("exp", tenant_id, vendor_key, invoice_id, record_kind)
        merged_tags = sorted(
            set(
                (tags or [])
                + [
                    "experience",
                    f"kind:{record_kind}",
                    f"vendor:{vendor_key}",
                    f"tenant:{tenant_id}",
                    f"invoice:{invoice_id}",
                ]
            )
        )
        merged_meta = {
            "vendor_key": vendor_key,
            "tenant_id": tenant_id,
            "invoice_id": invoice_id,
            "record_kind": record_kind,
        }
        if metadata:
            merged_meta.update({str(k): str(v) for k, v in metadata.items()})

        try:
            resp = client.retain(
                bank_id=bank,
                content=content,
                document_id=doc_id,
                context=f"invoice_experience:{record_kind}",
                tags=merged_tags,
                metadata=merged_meta,
                timestamp=timestamp,
                update_mode="replace",
            )
            return {
                "success": bool(getattr(resp, "success", True)),
                "bank_id": bank,
                "document_id": doc_id,
                "vendor_key": vendor_key,
            }
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to retain experience memory in Hindsight: {redact_secrets(str(exc))}"
            ) from exc

    def _recall_items(
        self,
        bank_id: str,
        query: str,
        source_bank: str,
        tags: Optional[list[str]] = None,
        tags_match: str = "any",
        budget: str = "mid",
    ) -> list[MemoryItem]:
        client = self._get_client()
        try:
            resp = client.recall(
                bank_id=bank_id,
                query=query,
                tags=tags,
                tags_match=tags_match,
                budget=budget,
                max_tokens=2048,
            )
        except Exception as exc:
            if type(exc).__name__ == "NotFoundException" or getattr(exc, "status", None) == 404:
                return []
            raise
        results = getattr(resp, "results", None) or []
        items: list[MemoryItem] = []
        for item in results:
            text = getattr(item, "text", None)
            if not text:
                continue
            items.append(
                MemoryItem(
                    text=str(text),
                    memory_type=str(getattr(item, "type", "unknown") or "unknown"),
                    source_bank=source_bank,
                    tags=list(getattr(item, "tags", None) or []),
                    timestamp=getattr(item, "occurred_start", None) or getattr(item, "mentioned_at", None),
                    metadata=dict(getattr(item, "metadata", None) or {}),
                )
            )
        return items

    def recall_vendor_memory(
        self,
        vendor_name: str,
        query: str = "historical transactions, verified discrepancies, payment behavior, bank details",
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        tags: Optional[list[str]] = None,
    ) -> list[MemoryItem]:
        """Retrieve isolated memories strictly for one vendor."""
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        bank = vendor_bank_id(tenant_id, vendor_key)
        effective_tags = tags if tags is not None else [f"vendor:{vendor_key}"]
        try:
            return self._recall_items(bank, query=query, source_bank="vendor", tags=effective_tags)
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to recall vendor memory: {redact_secrets(str(exc))}"
            ) from exc

    def recall_company_policies(
        self,
        query: str = "approval thresholds, invoice verification, bank change policy, payment rules",
        *,
        tenant_id: str = "default",
    ) -> list[MemoryItem]:
        """Retrieve company AP policies for the tenant."""
        bank = policy_bank_id(tenant_id)
        try:
            return self._recall_items(bank, query=query, source_bank="policy", tags=["policy"])
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to recall company policies: {redact_secrets(str(exc))}"
            ) from exc

    def recall_experience_memory(
        self,
        vendor_name: str,
        query: str = "verified human decisions, rejections, approvals, discrepancies, corrections",
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        verified_only: bool = True,
    ) -> list[MemoryItem]:
        """Retrieve past invoice experiences for a vendor (defaulting to verified human decisions)."""
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        bank = experience_bank_id(tenant_id, vendor_key)
        tags = ["kind:human_decision", f"vendor:{vendor_key}"] if verified_only else [f"vendor:{vendor_key}"]
        tags_match = "all" if verified_only else "any"
        try:
            return self._recall_items(
                bank,
                query=query,
                source_bank="experience",
                tags=tags,
                tags_match=tags_match,
            )
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to recall experience memory: {redact_secrets(str(exc))}"
            ) from exc

    def reflect_vendor_history(
        self,
        vendor_name: str,
        query: str,
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
    ) -> Optional[str]:
        """Run Hindsight reflect() over a vendor's isolated memory bank."""
        client = self._get_client()
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        bank = vendor_bank_id(tenant_id, vendor_key)
        try:
            resp = client.reflect(
                bank_id=bank,
                query=query,
                budget="low",
                tags=[f"vendor:{vendor_key}"],
                max_tokens=512,
            )
            text = getattr(resp, "text", None)
            return str(text).strip() if text else None
        except Exception as exc:
            raise HindsightUnavailableError(
                f"Failed to reflect on vendor history: {redact_secrets(str(exc))}"
            ) from exc

    def retrieve_vendor_context(
        self,
        vendor_name: Optional[str],
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        invoice_number: Optional[str] = None,
        total_amount: Optional[float] = None,
    ) -> VendorHistoryContext:
        """Fetch vendor transactions, discrepancies, human feedback, policies, and reflection safely."""
        vendor_key = build_vendor_key(vendor_name, vendor_id)
        if not self.is_configured():
            return VendorHistoryContext(
                vendor_key=vendor_key,
                tenant_id=tenant_id,
                memory_retrieved=False,
                memory_error="Hindsight is not configured (missing HINDSIGHT_BASE_URL or HINDSIGHT_API_KEY).",
            )

        if not vendor_name and not vendor_id:
            return VendorHistoryContext(
                vendor_key=vendor_key,
                tenant_id=tenant_id,
                memory_retrieved=False,
                memory_error="Vendor identifier is missing; cannot isolate vendor memory.",
            )

        try:
            tx_items = self.recall_vendor_memory(
                vendor_name or vendor_key,
                query=(
                    f"historical transactions, invoice amounts, bank details, and patterns for "
                    f"{vendor_name or vendor_key} (invoice {invoice_number or 'unknown'}, amount {total_amount})"
                ),
                vendor_id=vendor_id,
                tenant_id=tenant_id,
            )
            disc_items = self.recall_vendor_memory(
                vendor_name or vendor_key,
                query="verified discrepancies, suspicious activities, bank detail changes, rejections",
                vendor_id=vendor_id,
                tenant_id=tenant_id,
                tags=["verified_discrepancy"],
            )
            feedback_items = self.recall_experience_memory(
                vendor_name or vendor_key,
                query="verified human decisions, reasons, corrections, investigation outcomes",
                vendor_id=vendor_id,
                tenant_id=tenant_id,
                verified_only=True,
            )
            policy_items = self.recall_company_policies(
                query="approval thresholds, PO verification rules, bank detail change policy",
                tenant_id=tenant_id,
            )

            reflection_text: Optional[str] = None
            if tx_items or disc_items:
                try:
                    reflection_text = self.reflect_vendor_history(
                        vendor_name or vendor_key,
                        query=(
                            "Summarize verified invoice behavior, typical amounts, confirmed discrepancies, "
                            "and confirmed bank details for this vendor."
                        ),
                        vendor_id=vendor_id,
                        tenant_id=tenant_id,
                    )
                except HindsightUnavailableError as exc:
                    logger.warning("Hindsight reflect skipped: %s", exc)

            # Extract grounded numeric baselines and known bank reference from recalled text/metadata.
            all_amounts: list[float] = []
            known_bank_ref: Optional[str] = None
            for item in tx_items + feedback_items:
                if "amount" in item.metadata:
                    try:
                        all_amounts.append(float(item.metadata["amount"]))
                    except (TypeError, ValueError):
                        pass
                all_amounts.extend(_extract_numeric_amounts(item.text))
                if not known_bank_ref:
                    known_bank_ref = item.metadata.get("bank_reference") or _extract_bank_reference(item.text)

            return VendorHistoryContext(
                vendor_key=vendor_key,
                tenant_id=tenant_id,
                memory_retrieved=True,
                transactions=tx_items,
                verified_discrepancies=disc_items,
                human_feedback=feedback_items,
                company_policies=policy_items,
                reflection_summary=reflection_text,
                typical_amount_min=min(all_amounts) if all_amounts else None,
                typical_amount_max=max(all_amounts) if all_amounts else None,
                typical_amount_avg=round(sum(all_amounts) / len(all_amounts), 2) if all_amounts else None,
                known_bank_reference=known_bank_ref,
            )
        except HindsightMemoryError as exc:
            logger.warning("Hindsight unavailable during retrieval: %s", exc)
            return VendorHistoryContext(
                vendor_key=vendor_key,
                tenant_id=tenant_id,
                memory_retrieved=False,
                memory_error=str(exc),
            )
        except Exception as exc:
            logger.warning("Unexpected Hindsight error: %s", redact_secrets(str(exc)))
            return VendorHistoryContext(
                vendor_key=vendor_key,
                tenant_id=tenant_id,
                memory_retrieved=False,
                memory_error=f"Unexpected Hindsight failure: {redact_secrets(str(exc))}",
            )

    def close(self) -> None:
        """Close the underlying Hindsight HTTP session cleanly."""
        if self._client is not None:
            close_fn = getattr(self._client, "close", None)
            if callable(close_fn):
                try:
                    close_fn()
                except Exception:
                    pass
            self._client = None

    def check_health(self) -> ComponentHealth:
        """Check Hindsight configuration and connectivity via get_version()."""
        if not self.is_configured():
            return ComponentHealth(
                status="not_configured",
                configured=False,
                detail="HINDSIGHT_BASE_URL or HINDSIGHT_API_KEY is not set.",
            )

        start = time.perf_counter()
        try:
            client = self._get_client()
            version_info = client.get_version()
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            version_str = getattr(version_info, "api_version", None) or str(version_info)
            return ComponentHealth(
                status="healthy",
                configured=True,
                detail=f"Connected to Hindsight ({self.settings.hindsight_base_url}, version={version_str}).",
                latency_ms=latency_ms,
            )
        except Exception as exc:
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            return ComponentHealth(
                status="unhealthy",
                configured=True,
                detail=f"Hindsight health check failed: {redact_secrets(str(exc))}",
                latency_ms=latency_ms,
            )
