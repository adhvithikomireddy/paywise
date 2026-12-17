"""Hindsight long-term memory orchestration service with strict vendor isolation."""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from app.config import Settings
from app.integrations.hindsight_client import (
    HindsightAdapter,
    MemoryItem,
    RetentionResult,
    build_hindsight_adapter,
)
from app.models.exception import InvoiceException
from app.models.invoice import Invoice
from app.models.resolution import Resolution
from app.utils.exceptions import ExternalServiceError
from app.utils.logger import get_logger

logger = get_logger(__name__)

COMPANY_POLICY_BANK_ID = "paywise-company-policies"

DEFAULT_COMPANY_POLICIES = [
    (
        "policy-ap-401",
        "Company Policy AP-401: Invoices >= $10,000 USD without a matched 3-way PO require manual finance controller approval.",
    ),
    (
        "policy-ap-402",
        "Company Policy AP-402: Uncontracted surcharges or PO variances exceeding configured tolerances require HOLD until procurement confirmation or credit memo.",
    ),
    (
        "policy-ap-403",
        "Company Policy AP-403: Any change in vendor bank account details must be placed on HOLD pending out-of-band vendor verification.",
    ),
]


@dataclass
class RetrievedMemoryBundle:
    """Structured vendor memories grouped into the 4 required AP categories."""

    previous_vendor_issues: List[str] = field(default_factory=list)
    previous_invoice_corrections: List[str] = field(default_factory=list)
    company_payment_policies: List[str] = field(default_factory=list)
    historical_approval_decisions: List[str] = field(default_factory=list)
    summary_items: List[str] = field(default_factory=list)
    provider: str = "disabled"
    retrieval_success: bool = True
    error: Optional[str] = None
    reflection_summary: Optional[str] = None

    @property
    def has_memories(self) -> bool:
        return bool(self.summary_items)

    def to_relevant_memories_dict(self) -> Dict[str, List[str]]:
        return {
            "previous_vendor_issues": self.previous_vendor_issues,
            "previous_invoice_corrections": self.previous_invoice_corrections,
            "company_payment_policies": self.company_payment_policies,
            "historical_approval_decisions": self.historical_approval_decisions,
        }


def build_vendor_bank_id(vendor_id: Optional[str], vendor_name: Optional[str] = None) -> str:
    """Generate a deterministic vendor-isolated Hindsight bank ID."""
    if vendor_id:
        return f"paywise-vendor-{vendor_id.strip()}"
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in (vendor_name or "unknown")).strip("-")
    return f"paywise-vendor-name-{slug or 'unknown'}"


def _categorize_memory(item: MemoryItem) -> str:
    cat = (item.category or "").strip()
    valid = {
        "previous_vendor_issues",
        "previous_invoice_corrections",
        "company_payment_policies",
        "historical_approval_decisions",
    }
    if cat in valid:
        return cat
    lower = item.text.lower()
    if "policy" in lower or "threshold" in lower:
        return "company_payment_policies"
    if "correction" in lower or "needs_more_information" in lower or "clarification" in lower:
        return "previous_invoice_corrections"
    if "approved" in lower:
        return "historical_approval_decisions"
    return "previous_vendor_issues"


class HindsightService:
    """Coordinates vendor-isolated memory recall, company policies, and verified decision retention."""

    def __init__(self, settings: Settings, adapter: Optional[HindsightAdapter] = None) -> None:
        self.settings = settings
        self.adapter = adapter or build_hindsight_adapter(settings)

    def retrieve_vendor_memories(
        self,
        *,
        vendor_id: Optional[str],
        vendor_name: str,
        context_query: str,
    ) -> RetrievedMemoryBundle:
        """Retrieve relevant historical memories strictly isolated to the given vendor."""
        if not vendor_id and not vendor_name:
            return RetrievedMemoryBundle(provider=self.adapter.provider_name, retrieval_success=True)

        bank_id = build_vendor_bank_id(vendor_id, vendor_name)
        try:
            items = list(self.adapter.recall_memories(bank_id=bank_id, query=context_query))
        except ExternalServiceError as exc:
            return RetrievedMemoryBundle(
                provider=self.adapter.provider_name,
                retrieval_success=False,
                error=exc.message,
            )

        # Also query shared company policy bank safely (never mixing vendor-specific data).
        if self.adapter.provider_name != "disabled":
            try:
                policy_items = self.adapter.recall_memories(
                    bank_id=COMPANY_POLICY_BANK_ID,
                    query="approval thresholds, PO variance rules, bank detail change policy",
                )
                for p in policy_items:
                    p.category = "company_payment_policies"
                items.extend(policy_items)
            except ExternalServiceError:
                logger.debug("Company policy bank recall skipped or unavailable.")

        bundle = RetrievedMemoryBundle(provider=self.adapter.provider_name, retrieval_success=True)
        seen_texts: set[str] = set()
        for item in items:
            text = (item.text or "").strip()
            if not text or text in seen_texts:
                continue
            seen_texts.add(text)
            category = _categorize_memory(item)
            getattr(bundle, category).append(text)
            bundle.summary_items.append(text)

        if bundle.has_memories:
            bundle.reflection_summary = self.adapter.reflect_memory(
                bank_id=bank_id,
                query=f"Summarize key AP risk patterns and verified decisions for {vendor_name}.",
            )

        return bundle

    def retain_company_policy(self, *, policy_id: str, content: str) -> RetentionResult:
        """Retain an official company AP policy into the shared policy bank."""
        return self.adapter.retain_memory(
            bank_id=COMPANY_POLICY_BANK_ID,
            content=content,
            document_id=f"paywise-policy-{policy_id}",
            context="Company Accounts Payable policy",
            metadata={"memory_category": "company_payment_policies", "policy_id": policy_id},
            tags=["paywise", "policy"],
        )

    def seed_default_company_policies(self) -> List[RetentionResult]:
        """Seed baseline AP policy rules into Hindsight idempotently."""
        return [
            self.retain_company_policy(policy_id=pid, content=text)
            for pid, text in DEFAULT_COMPANY_POLICIES
        ]

    def retain_verified_resolution(
        self,
        *,
        resolution: Resolution,
        exception: InvoiceException,
        invoice: Invoice,
    ) -> RetentionResult:
        """Retain a verified human reviewer resolution in the vendor's Hindsight bank."""
        if not resolution.verification_status or not resolution.verification_status.strip():
            return RetentionResult(
                success=False,
                provider=self.adapter.provider_name,
                status="SKIPPED",
                error="Resolution is not verified; skipping Hindsight retention.",
            )

        bank_id = build_vendor_bank_id(invoice.vendor_id, invoice.vendor_name)
        category = (
            "historical_approval_decisions"
            if resolution.decision == "approved"
            else "previous_invoice_corrections"
            if resolution.decision == "needs_more_information"
            else "previous_vendor_issues"
        )

        content = (
            f"Verified AP resolution for vendor {invoice.vendor_name} "
            f"(Invoice {invoice.invoice_number}, PO {invoice.po_number or 'N/A'}, "
            f"Amount {invoice.currency} {invoice.total_amount:,.2f}): "
            f"Exception {exception.exception_category} ({exception.exception_severity}) was "
            f"resolved with decision '{resolution.decision}'. "
            f"Actual cause: {resolution.actual_cause}. "
            f"Reviewer notes: {resolution.resolution_notes}. "
            f"Verification: {resolution.verification_status}."
        )

        metadata = {
            "vendor_id": str(invoice.vendor_id or ""),
            "vendor_name": invoice.vendor_name,
            "invoice_id": invoice.id,
            "invoice_number": invoice.invoice_number,
            "exception_id": exception.id,
            "exception_category": exception.exception_category,
            "decision": resolution.decision,
            "actual_cause": resolution.actual_cause,
            "verification_status": resolution.verification_status,
            "memory_category": category,
        }
        tags = [
            "paywise",
            f"vendor:{invoice.vendor_id or 'unlinked'}",
            f"decision:{resolution.decision}",
            f"category:{exception.exception_category}",
        ]

        return self.adapter.retain_memory(
            bank_id=bank_id,
            content=content,
            document_id=f"paywise-resolution-{resolution.id}",
            context=f"AP exception resolution for {invoice.vendor_name}",
            metadata=metadata,
            tags=tags,
        )
