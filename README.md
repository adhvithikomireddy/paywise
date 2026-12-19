# PayWise AI

**PayWise AI** is a buyer-side Accounts Payable (AP) exception management system that pairs deterministic financial controls (PDF extraction, Purchase Order matching, duplicate detection, and rule-based risk scoring) with **Groq** structured reasoning and **[Hindsight](https://github.com/vectorize-io/hindsight)** vendor-isolated long-term memory.

AI recommendations are strictly advisory. Every approval, rejection, or clarification decision is made by a human reviewer, persisted durably in SQLite/PostgreSQL, and retained in Hindsight so future invoices from the same vendor benefit from verified past outcomes.

## Architecture

```mermaid
flowchart TD
    UI["React + Vite Frontend (frontend/)"] --> API["FastAPI Backend (backend/app/)"]
    API --> Extract["PyMuPDF / OCR Extraction + PO & Duplicate Checks"]
    Extract --> Risk["Deterministic Risk Engine (0-100)"]
    Risk --> Memory["Hindsight Long-Term Memory (retain / recall / reflect)"]
    Memory --> Groq["Groq LLM Structured JSON Analysis"]
    Groq --> Review["Human Reviewer Decision (APPROVE / REJECT / NEEDS_MORE_INFO)"]
    Review --> DB["SQLAlchemy DB (SQLite / PostgreSQL)"]
    DB --> Outbox["Verified Resolution Outbox -> Hindsight Vendor & Policy Banks"]
```

### Why Persistent Agent Memory Matters (Before vs. After)

- **Without Hindsight:** An invoice arriving with a $250 uncontracted rush surcharge looks like an isolated one-off variance (`NEEDS_REVIEW`, moderate score). Every reviewer re-investigates the vendor from scratch.
- **With Hindsight:** Each vendor has an isolated memory bank (`paywise-vendor-{vendor_id}`) plus a shared policy bank (`paywise-company-policies`). When the vendor repeats an uncontracted surcharge or billing discrepancy, Hindsight recalls the prior verified human rejection and elevates the risk assessment with traceable evidence—never treating unverified AI guesses as verified facts.

Learn more about the memory layer in the [Hindsight Documentation](https://hindsight.vectorize.io/) and [Vectorize Agent Memory Overview](https://vectorize.io/what-is-agent-memory).

## Repository Structure

```text
paywise/
├── frontend/                  # React + Vite + Tailwind CSS buyer UI (Vercel-ready)
├── backend/
│   ├── app/                   # FastAPI routers, SQLAlchemy models, Alembic, PO & risk services
│   ├── agent/                 # Standalone modular AI agent package (Groq + Hindsight + Feedback)
│   ├── data/                  # BPI Challenge 2019 & DocILE dataset loaders and ingestion
│   ├── scripts/               # Database seeder and sample PDF generator
│   ├── tests/                 # 77 passing, 2 skipped backend + AI/memory/dataset tests
│   ├── Dockerfile             # Production container image
│   └── DEPLOYMENT.md          # Local, Render, and Vercel setup guide
├── shared/
│   ├── API_CONTRACT.md        # Shared endpoint contract
│   ├── AI_INTEGRATION_GUIDE.md
│   └── sample_invoice.json    # Baseline invoice JSON schema
├── article.md                 # Engineering deep dive on PayWise AI + Hindsight
├── CONTENT_PACK.md            # Titles, LinkedIn post, video script, and thumbnail prompt
└── render.yaml                # Render deployment blueprint
```

## Team Ownership

1. **AI Agent & Memory (`backend/agent/`, `backend/data/`, Hindsight & Groq integration):**
   - Groq structured JSON analysis with Pydantic validation and honest deterministic fallback.
   - Hindsight vendor-isolated memory banks, company policy bank, `reflect()` synthesis, and verified human feedback learning.
   - Real-world BPI Challenge 2019 P2P ingestion and DocILE invoice normalization.
2. **Frontend (`frontend/`):**
   - Invoice upload, PO line-item comparison table, AI recommendation card, Hindsight memory panel, reviewer decision modal, and Demo/Live mode switcher.
3. **Backend & Persistence (`backend/app/`):**
   - FastAPI endpoints, SQLite/PostgreSQL persistence, Alembic migrations, PDF extraction, PO matching, duplicate checks, and exception workflows.

## Quickstart

### 1. Backend
```bash
cd backend
cp .env.example .env   # Add GROQ_API_KEY and Hindsight credentials
pip install -r requirements-dev.txt  # includes runtime requirements.txt + pytest + ruff
alembic upgrade head
python -m scripts.seed_database --force
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env   # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev
```

### 3. Automated Tests & Real Dataset Ingestion
```bash
cd backend
pytest -v

# Optional: ingest BPI Challenge 2019 historical P2P logs into Hindsight
python -m data.hindsight_ingestion ../sample_invoices/BPI_Challenge_2019.csv --max-records 5000 --target-mode both --seed-policies
```

See [backend/DEPLOYMENT.md](./backend/DEPLOYMENT.md) for Render + Vercel production deployment instructions.

## Licensing Notes

- **PyMuPDF (`pymupdf`)**: Used for digital PDF text extraction in `backend/app/services/pdf_extractor.py`. PyMuPDF is licensed under **AGPL-3.0**; commercial closed-source deployments must either comply with AGPL-3.0 or obtain a commercial license from Artifex.
