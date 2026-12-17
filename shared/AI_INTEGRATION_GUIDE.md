# PayWise AI — AI Agent Integration Guide (Member 1 ↔ Member 3 & Member 2)

This guide defines how **Member 3's FastAPI backend** calls **Member 1's AI Agent (`backend/agent/`)**, aligned with [`API_CONTRACT.md`](./API_CONTRACT.md) and [`sample_invoice.json`](./sample_invoice.json).

> **Note:** `shared/API_CONTRACT.md` still has endpoints marked `Pending agreement` because `frontend/` and `backend/` have not yet been pushed to this repository. Coordinate any field name adjustments with all three members before changing `API_CONTRACT.md`.

---

## 1. Public Function Signatures (`backend/agent/__init__.py`)

```python
from backend.agent import (
    analyze_invoice,
    recall_vendor_memory,
    retain_vendor_memory,
    retain_feedback,
    recall_feedback,
    check_system_health,
)
```

- `analyze_invoice(payload: InvoiceAnalysisRequest | dict) -> InvoiceAnalysisResponse`
- `recall_vendor_memory(vendor_name: str, query: str = ..., *, vendor_id: str | None = None, tenant_id: str = "default") -> list[MemoryItem]`
- `retain_vendor_memory(vendor_name: str, content: str, *, vendor_id: str | None = None, tenant_id: str = "default", document_id: str | None = None, tags: list[str] | None = None, metadata: dict[str, str] | None = None, timestamp: str | None = None, source_dataset: str = "application") -> dict`
- `retain_feedback(feedback: HumanFeedbackRequest | dict) -> HumanFeedbackResponse`
- `recall_feedback(vendor_name: str, *, vendor_id: str | None = None, tenant_id: str = "default", query: str = ...) -> list[MemoryItem]`
- `check_system_health(db_health_fn: Callable[[], ComponentHealth] | None = None) -> HealthStatusResponse`

---

## 2. Input JSON for `analyze_invoice()`

```json
{
  "invoice_id": "inv-2026-0842",
  "tenant_id": "default",
  "request_id": "optional-idempotency-key",
  "invoice": {
    "vendor_name": "Acme Cloud Infrastructure Inc.",
    "invoice_number": "INV-2026-0842",
    "invoice_date": "2026-12-01",
    "due_date": "2026-12-31",
    "subtotal": 4250.00,
    "tax": 340.00,
    "total_amount": 4590.00,
    "currency": "USD",
    "purchase_order_number": "PO-2026-1094"
  },
  "po_verification": {
    "po_found": true,
    "po_number": "PO-2026-1094",
    "po_amount": 4590.00,
    "po_currency": "USD",
    "po_vendor_name": "Acme Cloud Infrastructure Inc.",
    "goods_received": true,
    "matching_type": "3-way",
    "status": "MATCHED",
    "discrepancies": []
  },
  "duplicate_check": {
    "is_duplicate": false,
    "duplicate_confidence": 0.0,
    "matching_invoice_ids": [],
    "match_reason": null
  },
  "bank_detail_check": {
    "bank_details_changed": false,
    "previous_bank_reference": null,
    "current_bank_reference": null,
    "verified_change": null
  },
  "company_policies": [
    "Invoices >= 10000 USD require manual CFO sign-off."
  ]
}
```

---

## 3. Output JSON from `analyze_invoice()` (`InvoiceAnalysisResponse`)

```json
{
  "recommendation": "NEEDS_REVIEW",
  "risk_score": 85,
  "risk_level": "HIGH",
  "explanation": "Invoice amount differs from the verified purchase order amount.",
  "risk_factors": [
    {
      "factor": "Purchase order mismatch",
      "severity": "HIGH",
      "evidence": "Invoice amount: 50000.0, PO amount: 42000.0",
      "source": "verified_backend_data",
      "category": "confirmed_discrepancy"
    }
  ],
  "supporting_evidence": [
    {
      "claim": "Invoice total differs from verified purchase order amount",
      "evidence": "Invoice amount: 50000.0, PO amount: 42000.0",
      "source": "verified_backend_data"
    }
  ],
  "vendor_history_summary": "Previous verified discrepancies were found.",
  "memory_retrieved": true,
  "requires_human_review": true,
  "degraded_mode": false,
  "service_warnings": []
}
```

---

## 4. Feedback Submission Format (`retain_feedback()`)

Call when a human reviewer submits a final decision via `POST /api/invoices/{id}/decision`:

```json
{
  "invoice_id": "inv-2026-0842",
  "invoice_number": "INV-2026-0842",
  "vendor_name": "Acme Cloud Infrastructure Inc.",
  "tenant_id": "default",
  "human_decision": "REJECT",
  "decision_reason": "Billed amount exceeded PO-2026-1094 without approved change order.",
  "reviewer_id": "ap-manager-1",
  "ai_recommendation": "NEEDS_REVIEW",
  "ai_risk_score": 85,
  "verified_discrepancies": ["PO amount mismatch"],
  "correction_to_previous": false,
  "invoice_amount": 50000.00,
  "currency": "USD",
  "purchase_order_number": "PO-2026-1094"
}
```

---

## 5. Error Handling & Degraded Mode

- `analyze_invoice()` validates inputs with Pydantic (`ValidationError` on invalid input schema).
- If **Hindsight** is down or unconfigured, `memory_retrieved` is `false`, `degraded_mode` is `true`, and the agent **never** assumes a clean vendor history (`recommendation` will never be `APPROVE`).
- If **Groq** times out, hits rate limits, or returns invalid JSON, `degraded_mode` is `true`, `service_warnings` explains the outage, and `recommendation` safely falls back to deterministic rules (`HOLD` for confirmed discrepancies, `NEEDS_REVIEW` otherwise).

---

## 6. Dependencies & Environment Variables

Install into the shared backend environment:

```bash
pip install -r backend/requirements.txt
```

See [`backend/.env.example`](../backend/.env.example) for required variables (`GROQ_API_KEY`, `GROQ_MODEL`, `HINDSIGHT_API_KEY`, `HINDSIGHT_BASE_URL`, `DATABASE_URL`).

---

## 7. Real-World Dataset Ingestion (BPI Challenge 2019 & DocILE)

1. Download BPI Challenge 2019 (`.csv` or `.xes`) from `https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853` into `sample_invoices/`.
2. Run idempotent ingestion into Hindsight:
   ```bash
   python -m backend.data.hindsight_ingestion sample_invoices/BPI_Challenge_2019.csv --max-records 5000
   ```
3. For DocILE invoice extraction testing, download authorized annotations from `https://docile.rossum.ai/` and normalize via `backend.data.load_docile_annotations()` + `normalize_docile_document()`.
