# Why I Stopped Trusting Stateless Invoice Agents With Hindsight

Last month, I watched an invoice verification pipeline approve a $250 "priority rush surcharge" from a vendor whose previous three invoices had all been rejected for the exact same uncontracted fee. Every single check in that pipeline looked clean on paper: the LLM read the PDF, compared the numbers against the purchase order, noted a small variance, and treated the vendor like a blank slate—because every API call started from zero.

That is the silent failure mode of stateless Accounts Payable automation. You do not need smarter prompting to catch repeat vendor behavior; you need persistent, isolated, human-verified memory. In **PayWise AI**, I solved this by separating deterministic financial controls from LLM reasoning and wiring [Hindsight](https://github.com/vectorize-io/hindsight) as the long-term memory layer between incoming invoices, human reviewers, and future risk evaluations.

## What PayWise AI Actually Does

PayWise AI is a buyer-side Accounts Payable exception system split across three layers:

1. **Deterministic Ingestion & Controls (`backend/app/services/`):** Extracts fields from supplier PDFs with PyMuPDF/OCR, matches line items against purchase orders (`po_matching_service.py`), checks for duplicate invoice numbers and changed bank digits (`duplicate_detection_service.py`), and computes a baseline 0–100 risk score (`risk_engine.py`).
2. **Memory & Reasoning (`backend/app/services/hindsight_service.py`, `backend/agent/`):** Recalls isolated vendor history and company payment policies from Hindsight, passes structured facts (never raw instructions) to Groq (`llama-3.3-70b-versatile`) for structured JSON analysis, and strictly validates every output with Pydantic.
3. **Human-in-the-Loop Persistence (`backend/app/services/resolution_service.py`):** Finance reviewers inspect discrepancies in the React UI and submit final decisions (`approved`, `rejected`, `needs_more_information`), which commit to the relational database first and then persist to Hindsight so the next invoice learns from verified outcomes.

AI recommendations in PayWise AI are strictly advisory. The system never triggers payments autonomously, and if Groq or Hindsight goes down, it refuses to pretend everything is fine.

## The Core Design Decision: Isolate Memory and Never Trust Unverified AI Output

The biggest mistake I see in memory-augmented agents is dumping everything—raw chats, unverified LLM guesses, and multiple tenants or vendors—into a single vector store. In Accounts Payable, two things break immediately if you do that:

- **Cross-vendor leakage:** Vendor A's billing dispute must never surface while evaluating Vendor B's invoice.
- **Self-reinforcing hallucination:** If an LLM guesses an invoice looks suspicious once and you store that unverified guess as fact, future runs treat the model's own speculation as historical truth.

To prevent both, I enforced strict per-vendor bank isolation in `backend/app/services/hindsight_service.py` and kept shared company AP policies in a separate bank (`paywise-company-policies`):

```python
COMPANY_POLICY_BANK_ID = "paywise-company-policies"

def build_vendor_bank_id(vendor_id: Optional[str], vendor_name: Optional[str] = None) -> str:
    """Generate a deterministic vendor-isolated Hindsight bank ID."""
    if vendor_id:
        return f"paywise-vendor-{vendor_id.strip()}"
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in (vendor_name or "unknown")).strip("-")
    return f"paywise-vendor-name-{slug or 'unknown'}"
```

When a human reviewer resolves an exception, `retain_verified_resolution()` checks that `verification_status` is actually present before writing to Hindsight, attaches structured `metadata` (`memory_category`, `decision`, `actual_cause`), and uses a deterministic `document_id` (`paywise-resolution-{resolution.id}`) with `update_mode="replace"` so retries or corrections never create duplicate memories:

```python
return self.adapter.retain_memory(
    bank_id=bank_id,
    content=content,
    document_id=f"paywise-resolution-{resolution.id}",
    context=f"AP exception resolution for {invoice.vendor_name}",
    metadata=metadata,
    tags=tags,
)
```

In the standalone agent module (`backend/agent/hindsight_memory.py`), I went even further and separated Vendor Memory, Experience Memory, and Policy Memory into distinct banks (`paywise-{tenant}-vendor-{vendor}`, `paywise-{tenant}-exp-{vendor}`, `paywise-{tenant}-policies`), tagging unverified AI traces `ai_prediction` and filtering `recall_experience_memory(..., verified_only=True)` so only human-verified outcomes influence future decisions. Check the [Hindsight documentation](https://hindsight.vectorize.io/) for details on how `retain`, `recall`, and `reflect` operate across isolated banks.

## Database First, Memory Outbox Second

External memory APIs can time out or hit rate limits. Early on, I had to decide what happens if a finance reviewer clicks **Reject** on a fraudulent-looking bank change, SQLite commits, and the Hindsight `retain` call fails mid-request.

Rolling back the human's decision would lose audit data. Silently ignoring the failure would create drift between SQLite and Hindsight. Instead, `backend/app/services/resolution_service.py` commits the human resolution to the relational database first, then attempts Hindsight retention, records `hindsight_status` (`RETAINED`, `FAILED`, or `SKIPPED`), and supports idempotent retries via `retry_pending_retentions()` (exposed at `POST /api/agent/retry-memories`):

```python
# Commit SQLite decision first so human decision is never lost if Hindsight fails
db.commit()
db.refresh(resolution)

retention = hs.retain_verified_resolution(
    resolution=resolution,
    exception=exc,
    invoice=invoice,
)
resolution.hindsight_retained = retention.success
resolution.hindsight_status = retention.status
resolution.hindsight_error = retention.error
db.commit()
```

The same defensive posture applies during `POST /api/agent/analyze` in `backend/app/services/groq_service.py`:

- If Groq times out or returns invalid JSON, `GroqAgentService` falls back to `_build_deterministic_fallback()` and sets `is_fallback=True`.
- Crucially, fallback **never** returns `APPROVE` when Groq is unavailable—it elevates clean-looking invoices to `NEEDS_REVIEW` and warns when Hindsight retrieval failed (`not memories.retrieval_success`), so an outage is never misread as a clean vendor history.
- Before returning, the service enforces a hard check: `memory_influenced` can only be `True` if Hindsight actually returned memories (`memory_bundle.has_memories`) and the validated output cited them.

## Grounding Vendor Memory in Real Purchase-to-Pay Data

I also wanted vendor history to work with real-world Purchase-to-Pay logs rather than only synthetic samples. In `backend/data/`, I built a streaming loader and normalizer for the **BPI Challenge 2019** dataset (`.csv` and `.xes`) plus a normalizer for **DocILE** invoice annotations.

The BPI Challenge 2019 pipeline (`backend/data/hindsight_ingestion.py`) taught me an important lesson about domain accuracy: in ERP logs, `Record Invoice Receipt` and `Clear Invoice` are distinct lifecycle events, and not every purchase order item has an invoice at all. The normalizer groups traces by PO item, preserves timestamps, records only observed counts and net worth metrics without fabricating missing fields, and writes idempotent vendor summaries into Hindsight (`--target-mode both --seed-policies`) tracked by a local manifest and deterministic `document_id` hashes.

## Before and After: One Concrete Workflow

Here is what changes in practice when an invoice arrives for the same vendor twice (verified in `backend/tests/test_workflow.py`):

1. **First invoice (`INV-E2E-001` from Global Cloud Corp):** PO `PO-E2E-2026` authorizes `$2,000.00` for Enterprise Licenses, but the PDF includes a `$250.00` "Rush Processing Surcharge" (`$2,250.00` total). Hindsight returns zero prior memories (`memory_influenced=False`). Deterministic rules flag `UNSUPPORTED_CHARGE` and Groq recommends `NEEDS_REVIEW` (risk score 55).
2. **Human feedback:** The AP reviewer rejects the surcharge (`actual_cause="Unauthorized Additional Fee"`, `verification_status="Verified by Finance"`). PayWise commits the rejection to the database and calls Hindsight `retain()` under `paywise-vendor-vnd-e2e-1`.
3. **Second invoice (`INV-E2E-002`, ten days later):** Global Cloud Corp submits another invoice with a `$150.00` "Rush Processing Surcharge". This time, `HindsightService.retrieve_vendor_memories()` recalls the prior verified rejection plus Company Policy AP-402 (`paywise-company-policies`), synthesizes context via `reflect()`, and feeds it to Groq. The risk score jumps from 55 to 78 (`HIGH`), `memory_influenced=True`, and the UI highlights the exact prior rejection reason alongside the line-item diff.

Understanding how [agent memory](https://vectorize.io/what-is-agent-memory) turns one-off exception notes into structured, queryable context changed how I think about every workflow agent I build.

## Lessons Learned

1. **Separate deterministic controls from LLM reasoning:** Let SQL/Python math catch PO variances, duplicate numbers, and bank account changes reliably; use Groq to synthesize context and explain trade-offs in structured JSON.
2. **Physical bank isolation beats metadata filtering:** Giving each vendor its own Hindsight `bank_id` makes cross-vendor memory leakage structurally impossible.
3. **Never confuse missing memory with clean history:** If `HindsightService` is disabled or unreachable, degrade visibly to `NEEDS_REVIEW` and flag the gap in `/health/details`.
4. **Make memory retention idempotent from day one:** Deterministic `document_id` keys plus a database-backed outbox retry endpoint (`POST /api/agent/retry-memories`) prevent both silent memory loss and duplicate entries.

If you are building stateful workflows where human decisions should compound over time, explore [Hindsight on GitHub](https://github.com/vectorize-io/hindsight) and see how clean `retain`, `recall`, and `reflect` become when paired with deterministic backend controls.
