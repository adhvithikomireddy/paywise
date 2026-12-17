"""Human feedback learning manager backed by Hindsight persistent memory."""

from __future__ import annotations

from typing import Any, Optional

from agent.hindsight_memory import (
    HindsightMemoryManager,
    build_document_id,
    build_vendor_key,
)
from agent.schemas import (
    HumanFeedbackRequest,
    HumanFeedbackResponse,
    MemoryItem,
    utc_now_iso,
)


class FeedbackManager:
    """Stores verified human AP decisions and updates isolated vendor memories."""

    def __init__(self, memory_manager: Optional[HindsightMemoryManager] = None) -> None:
        self.memory = memory_manager or HindsightMemoryManager()

    def retain_feedback(self, feedback: HumanFeedbackRequest | dict[str, Any]) -> HumanFeedbackResponse:
        """Persist a verified human decision, reasoning, and vendor outcome in Hindsight."""
        req = (
            feedback
            if isinstance(feedback, HumanFeedbackRequest)
            else HumanFeedbackRequest.model_validate(feedback)
        )
        vendor_key = build_vendor_key(req.vendor_name, req.vendor_id)
        recorded_at = utc_now_iso()

        ai_note = (
            f"Previous AI recommendation was {req.ai_recommendation} (risk_score={req.ai_risk_score})."
            if req.ai_recommendation
            else "No prior AI recommendation recorded."
        )
        correction_note = " [CORRECTION TO PREVIOUS DECISION]" if req.correction_to_previous else ""
        discrepancies_note = (
            f" Verified discrepancies: {'; '.join(req.verified_discrepancies)}."
            if req.verified_discrepancies
            else ""
        )
        outcome_note = (
            f" Investigation outcome: {req.investigation_outcome}."
            if req.investigation_outcome
            else ""
        )
        amount_note = (
            f" amount={req.invoice_amount} {req.currency or ''}".strip()
            if req.invoice_amount is not None
            else ""
        )

        experience_content = (
            f"[VERIFIED HUMAN DECISION]{correction_note} vendor={req.vendor_name} (vendor_key={vendor_key}), "
            f"invoice_id={req.invoice_id}, invoice_number={req.invoice_number or 'N/A'}, "
            f"po_number={req.purchase_order_number or 'N/A'}, {amount_note}. "
            f"decision={req.human_decision}. reason={req.decision_reason}.{discrepancies_note}{outcome_note} "
            f"[UNVERIFIED AI CONTEXT: {ai_note}]"
        )

        exp_doc_id = build_document_id("exp", req.tenant_id, vendor_key, req.invoice_id, "human_decision")
        exp_tags = [
            "human_decision",
            f"decision:{req.human_decision.lower()}",
            "source:application",
        ]
        if req.correction_to_previous:
            exp_tags.append("correction")

        exp_meta: dict[str, str] = {
            "human_decision": req.human_decision,
            "invoice_id": req.invoice_id,
            "correction": str(req.correction_to_previous).lower(),
        }
        if req.invoice_amount is not None:
            exp_meta["amount"] = str(req.invoice_amount)
        if req.bank_reference:
            exp_meta["bank_reference"] = req.bank_reference

        exp_result = self.memory.retain_experience_memory(
            vendor_name=req.vendor_name,
            invoice_id=req.invoice_id,
            content=experience_content,
            vendor_id=req.vendor_id,
            tenant_id=req.tenant_id,
            document_id=exp_doc_id,
            record_kind="human_decision",
            tags=exp_tags,
            metadata=exp_meta,
            timestamp=recorded_at,
        )

        doc_ids = [exp_result["document_id"]]

        # Also update the Vendor Memory bank with verified outcomes (discrepancy vs clean transaction).
        if req.verified_discrepancies or req.human_decision in ("REJECT", "HOLD"):
            vendor_doc_id = build_document_id("vendor-outcome", req.tenant_id, vendor_key, req.invoice_id)
            vendor_content = (
                f"[VERIFIED DISCREPANCY / HUMAN {req.human_decision}] vendor={req.vendor_name}, "
                f"invoice_id={req.invoice_id}, invoice_number={req.invoice_number or 'N/A'}, "
                f"po_number={req.purchase_order_number or 'N/A'}. "
                f"reason={req.decision_reason}.{discrepancies_note}{outcome_note}"
            )
            v_result = self.memory.retain_vendor_memory(
                vendor_name=req.vendor_name,
                content=vendor_content,
                vendor_id=req.vendor_id,
                tenant_id=req.tenant_id,
                document_id=vendor_doc_id,
                context="verified_human_discrepancy",
                tags=["verified_discrepancy", f"decision:{req.human_decision.lower()}"],
                metadata=exp_meta,
                timestamp=recorded_at,
                source_dataset="application",
            )
            doc_ids.append(v_result["document_id"])
        elif req.human_decision == "APPROVE":
            vendor_doc_id = build_document_id("vendor-outcome", req.tenant_id, vendor_key, req.invoice_id)
            bank_note = f" bank_reference={req.bank_reference}." if req.bank_reference else ""
            vendor_content = (
                f"[VERIFIED APPROVED TRANSACTION] vendor={req.vendor_name}, "
                f"invoice_id={req.invoice_id}, invoice_number={req.invoice_number or 'N/A'}, "
                f"po_number={req.purchase_order_number or 'N/A'}, {amount_note}.{bank_note} "
                f"reason={req.decision_reason}."
            )
            v_result = self.memory.retain_vendor_memory(
                vendor_name=req.vendor_name,
                content=vendor_content,
                vendor_id=req.vendor_id,
                tenant_id=req.tenant_id,
                document_id=vendor_doc_id,
                context="verified_human_approval",
                tags=["verified_payment", "decision:approve"],
                metadata=exp_meta,
                timestamp=recorded_at,
                source_dataset="application",
            )
            doc_ids.append(v_result["document_id"])

        return HumanFeedbackResponse(
            status="stored",
            invoice_id=req.invoice_id,
            vendor_key=vendor_key,
            document_ids=doc_ids,
            message=f"Verified human decision ({req.human_decision}) stored in Hindsight for vendor '{vendor_key}'.",
        )

    def recall_feedback(
        self,
        vendor_name: str,
        *,
        vendor_id: Optional[str] = None,
        tenant_id: str = "default",
        query: str = "verified human decisions, reasons, rejections, approvals, corrections",
    ) -> list[MemoryItem]:
        """Retrieve verified human feedback for a specific vendor."""
        return self.memory.recall_experience_memory(
            vendor_name=vendor_name,
            query=query,
            vendor_id=vendor_id,
            tenant_id=tenant_id,
            verified_only=True,
        )
