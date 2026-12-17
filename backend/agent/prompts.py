"""Prompt templates and context formatters for PayWise AI Groq analysis."""

from __future__ import annotations

import json
from typing import Any

from agent.schemas import (
    BankDetailCheckResult,
    DuplicateCheckResult,
    GroqAnalysisOutput,
    InvoiceData,
    POVerificationResult,
    VendorHistoryContext,
)


SYSTEM_PROMPT = """You are PayWise AI, a buyer-side intelligent Accounts Payable (AP) analyst.
Your job is to evaluate incoming supplier invoices using ONLY verified backend inputs, deterministic checks, company policies, and retrieved Hindsight long-term memory.

STRICT RULES:
1. You support human decision-making; you NEVER authorize payments independently.
2. NEVER claim a transaction is fraudulent merely because it is unusual.
3. NEVER fabricate supporting evidence, invoice fields, PO details, or vendor history.
4. Distinguish strictly between four categories:
   - confirmed_discrepancies: Facts proven by backend verification (e.g., PO amount mismatch, duplicate flag, verified bank change mismatch, or verified historical discrepancy).
   - potential_anomalies: Unusual patterns or deviations (e.g., amount above historical range, atypical timing) that require verification rather than accusation.
   - missing_information: Critical missing invoice fields (e.g., missing PO number, invoice number, currency, total amount) or unavailable memory/verification services.
   - ai_observations: Neutral contextual notes explaining how current data compares with history and policies.
5. Do NOT treat past unverified AI recommendations as verified facts; prioritize verified human decisions and confirmed discrepancies.
6. If memory_retrieved is false, explicitly note that vendor history could not be verified and NEVER treat unavailable memory as a clean vendor history.
7. Keep llm_risk_adjustment conservative (-15 to +25) and grounded strictly in contextual evidence.
8. Return ONLY valid JSON conforming exactly to the requested schema. No markdown fences or extra prose."""


def build_analysis_user_prompt(
    invoice: InvoiceData,
    po_verification: POVerificationResult,
    duplicate_check: DuplicateCheckResult,
    bank_check: BankDetailCheckResult | None,
    vendor_history: VendorHistoryContext,
    company_policies: list[str],
    deterministic_findings: list[dict[str, Any]],
) -> str:
    """Build a structured JSON-grounded user prompt for Groq analysis."""
    schema_hint = json.dumps(GroqAnalysisOutput.model_json_schema(), indent=2)

    context_payload = {
        "current_invoice": invoice.model_dump(exclude_none=False),
        "purchase_order_verification": po_verification.model_dump(),
        "duplicate_check": duplicate_check.model_dump(),
        "bank_detail_check": bank_check.model_dump() if bank_check else None,
        "deterministic_findings": deterministic_findings,
        "vendor_history": {
            "vendor_key": vendor_history.vendor_key,
            "memory_retrieved": vendor_history.memory_retrieved,
            "memory_error": vendor_history.memory_error,
            "reflection_summary": vendor_history.reflection_summary,
            "typical_amount_min": vendor_history.typical_amount_min,
            "typical_amount_max": vendor_history.typical_amount_max,
            "typical_amount_avg": vendor_history.typical_amount_avg,
            "known_bank_reference": vendor_history.known_bank_reference,
            "recent_transactions": [
                {"text": m.text, "timestamp": m.timestamp, "tags": m.tags}
                for m in vendor_history.transactions[:8]
            ],
            "verified_discrepancies": [
                {"text": m.text, "timestamp": m.timestamp, "tags": m.tags}
                for m in vendor_history.verified_discrepancies[:8]
            ],
            "past_human_feedback": [
                {"text": m.text, "timestamp": m.timestamp, "tags": m.tags}
                for m in vendor_history.human_feedback[:8]
            ],
        },
        "company_policies": {
            "request_policies": company_policies,
            "memory_policies": [m.text for m in vendor_history.company_policies[:10]],
        },
    }

    return (
        "Analyze the following Accounts Payable invoice package and return a JSON object "
        "matching the exact schema below.\n\n"
        f"TARGET JSON SCHEMA:\n{schema_hint}\n\n"
        f"INVOICE ANALYSIS CONTEXT:\n{json.dumps(context_payload, indent=2, default=str)}"
    )
