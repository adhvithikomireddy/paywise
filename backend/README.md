# PayWise AI — Intelligent Accounts Payable Exception Management Backend

## 1. Project Overview

PayWise AI is an AI-assisted Accounts Payable (AP) invoice ingestion, Purchase Order (PO) matching, risk scoring, and human-in-the-loop exception resolution backend. It pairs deterministic financial controls (PDF validation, structured extraction, PO matching, duplicate checks, and weighted risk scoring) with Groq LLM reasoning and Hindsight vendor-isolated long-term memory.

AI recommendations are strictly advisory. Final approval, rejection, or clarification decisions are made by human finance reviewers and durably persisted in SQLite.

---

## 2. Architecture

The backend enforces strict separation of concerns across four layers:

1. **API Layer (`app/routers/`)**: FastAPI routers implementing all 8 required frontend endpoints plus `/health`, CORS middleware, and camelCase response serialization (`app/utils/response_formatter.py`).
2. **Deterministic Validation & Domain Services (`app/services/`)**:
   - `pdf_extractor.py` & `ocr_service.py`: PyMuPDF digital text extraction, scanned-PDF detection, and a pluggable OCR interface.
   - `po_matching_service.py` & `duplicate_detection_service.py`: Deterministic PO, line-item, banking, currency, vendor, and duplicate verification independent of any AI provider.
   - `risk_engine.py`: Deterministic 0–100 risk scoring based on discrepancy severity and verified SQLite vendor history.
   - `exception_service.py` & `resolution_service.py`: Deduplicated exception tracking and transaction-safe human resolution persistence with a Hindsight retry outbox.
3. **External Integration Adapters (`app/integrations/`)**:
   - `groq_client.py`: Groq Python SDK wrapper enforcing JSON output, timeouts, and retries.
   - `hindsight_client.py`: `hindsight-client` SDK wrapper (`retain` / `recall`) with strict per-vendor `bank_id` isolation and explicit disabled/mock adapters.
4. **Persistence Layer (`app/models/`, `alembic/`)**: SQLAlchemy 2.x ORM models backed by SQLite (WAL mode + foreign keys enabled) and managed via Alembic migrations.

---

## 3. Technologies

- **Web Framework**: FastAPI, Uvicorn, Pydantic v2, Pydantic Settings
- **Database & Migrations**: SQLAlchemy ORM, SQLite, Alembic
- **Document Processing**: PyMuPDF (`pymupdf`), Pillow, modular OCR interface (`OCRProvider`)
- **AI Reasoning**: Groq Python SDK (`groq`) with structured JSON validation
- **Long-Term Memory**: Hindsight Python SDK (`hindsight-client`)
- **Testing & Tooling**: pytest, httpx, python-dotenv, python-multipart, Docker

---

## 4. Project Structure

```text
backend/
├── alembic/                  # Alembic migration environment & versions
├── app/
│   ├── integrations/         # Groq & Hindsight client adapters
│   ├── models/               # SQLAlchemy ORM models (7 core entities)
│   ├── routers/              # FastAPI API routers
│   ├── schemas/              # Pydantic request/response schemas
│   ├── services/             # PDF, OCR, PO matching, risk, AI, memory, resolution logic
│   ├── uploads/              # Secure PDF upload storage
│   ├── utils/                # Validation, logging, errors, camelCase serializer
│   ├── config.py             # Typed Pydantic Settings
│   ├── database.py           # SQLAlchemy engine & session dependency
│   ├── dependencies.py       # Shared dependencies
│   └── main.py               # FastAPI app, CORS, lifecycle, error handlers
├── scripts/
│   └── seed_database.py      # Demo database seeder + sample PDF generator
├── tests/                    # Automated unit, integration, and workflow tests
├── .env.example              # Environment variable template
├── .gitignore
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── alembic.ini
├── pytest.ini
├── requirements.txt
└── README.md
```

---

## 5. Installation

```bash
cd backend
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# Linux / macOS
# source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt
```

---

## 6. Environment Variables

Copy `.env.example` to `.env` and configure values as needed (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./paywise.db` | SQLAlchemy database connection URL |
| `GROQ_API_KEY` | *(empty)* | Groq API key; if unset, `/api/agent/analyze` uses an explicitly labelled deterministic fallback |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq chat model ID |
| `GROQ_TIMEOUT_SECONDS` | `20` | Groq API request timeout |
| `GROQ_MAX_RETRIES` | `2` | Controlled Groq SDK retry count |
| `HINDSIGHT_API_KEY` | *(empty)* | Hindsight API key (optional for self-hosted local Hindsight) |
| `HINDSIGHT_BASE_URL` | *(empty)* | Hindsight server URL (e.g., `http://localhost:8888`) |
| `HINDSIGHT_ENABLED` | `false` | Enables real Hindsight SDK calls when `true` and `HINDSIGHT_BASE_URL` is set |
| `OCR_PROVIDER` | `none` | `none`, `tesseract`, or `mock` |
| `TESSERACT_CMD` | *(empty)* | Optional explicit path to `tesseract` binary |
| `MAX_UPLOAD_SIZE_MB` | `10` | Maximum uploaded PDF size in MB |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed CORS origins |

---

## 7. Database Setup

Run Alembic migrations to initialize the SQLite schema:

```bash
cd backend
alembic upgrade head
```

---

## 8. Database Seeding

Populate sample vendors, Purchase Orders, demo invoices, exceptions, and historical resolutions (plus sample PDFs in `scripts/sample_pdfs/`):

```bash
cd backend
python scripts/seed_database.py
```

All seeded invoices are flagged `is_demo=True`, and the script refuses to run when `APP_ENV=production` unless `--force` is passed.

---

## 9. Running the Backend

```bash
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Health check: `http://localhost:8000/health`
- Interactive Swagger docs: `http://localhost:8000/docs`

---

## 10. API Documentation

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health status |
| `POST` | `/api/invoices/upload` | Upload PDF (`file` multipart), validate, extract, match PO, score risk |
| `GET` | `/api/invoices` | List invoices (`status`, `vendor_id`, `risk_level` filters) |
| `GET` | `/api/invoices/{id}` | Full invoice detail with line items, PO comparison, exceptions, latest AI analysis |
| `GET` | `/api/exceptions` | List exceptions (`status`, `severity`, `category` filters) |
| `GET` | `/api/exceptions/{id}` | Exception detail with invoice, vendor, PO discrepancy, and resolutions |
| `POST` | `/api/agent/analyze` | Analyze invoice via deterministic rules + Hindsight + Groq |
| `POST` | `/api/exceptions/{id}/resolve` | Record reviewer decision (`approved`, `rejected`, `needs_more_information`) and retain in Hindsight |
| `GET` | `/api/vendors/{id}/history` | Vendor details, prior invoices, exceptions, resolutions, recurring issues, and memories |

All invoice, exception, line-item, resolution, and vendor fields are serialized to frontend-compatible camelCase JSON, while `/api/agent/analyze` matches the confirmed AI schema (`recommendation`, `risk_score`, `risk_level`, `explanation`, `reasons`, `memory_used`, `memory_influenced`, `influence_summary`, `relevant_memories`).

---

## 11. Groq Configuration

Set `GROQ_API_KEY` and `GROQ_MODEL` in `.env`. Without credentials, `POST /api/agent/analyze` does not fail or fabricate an AI response; it returns an explicitly marked deterministic fallback (`provider="deterministic_fallback"`, `is_fallback=true`).

---

## 12. Hindsight Configuration

PayWise integrates `hindsight-client` (`Hindsight.retain` and `Hindsight.recall`) with strict per-vendor isolation using `bank_id = "paywise-vendor-{vendor_id}"`.

- Set `HINDSIGHT_ENABLED=true`, `HINDSIGHT_BASE_URL=...`, and `HINDSIGHT_API_KEY=...` to enable live Hindsight calls.
- When `HINDSIGHT_ENABLED=false` (default when credentials are absent), retrieval returns empty memories cleanly and resolutions record `hindsightStatus="SKIPPED"`.
- If Hindsight fails during resolution, SQLite commits the human decision first and marks `hindsightStatus="FAILED"` so `retry_pending_retentions()` can retry later without data loss.

---

## 13. OCR Configuration

Digitally generated PDFs are parsed directly with PyMuPDF. If a scanned (image-only) PDF is detected:
- With `OCR_PROVIDER=none`, the backend returns a clear HTTP 422 message explaining OCR configuration is required.
- Install Tesseract OCR on the host and set `OCR_PROVIDER=tesseract` (and `TESSERACT_CMD` if not on `PATH`) to enable OCR extraction.

---

## 14. Running Tests

```bash
cd backend
pytest -v
```

Automated tests use isolated temporary SQLite databases and mock external providers (`GroqClientAdapter`, `MockHindsightAdapter`, `MockOCRProvider`) so the suite runs deterministically offline.

---

## 15. Docker Deployment

```bash
cd backend
cp .env.example .env
docker compose up --build -d
```

Named volumes (`paywise_db_data`, `paywise_uploads`) persist the SQLite database and uploaded PDFs across container restarts. Docker is optional for local development.

---

## 16. Frontend Connection

Ensure the React frontend (`VITE_API_BASE_URL=http://localhost:8000`) runs on `http://localhost:5173` (or update `CORS_ORIGINS` in `.env`).

---

## 17. Known Limitations & Production Notes

- **Credentials & Local Services**: Live Groq LLM reasoning, live Hindsight memory server persistence, and host Tesseract OCR require external credentials/binaries (`GROQ_API_KEY`, Hindsight server URL/API key, `tesseract` CLI). Without them, deterministic PO matching, risk scoring, SQLite persistence, and explicitly labelled deterministic fallback remain fully operational.
- **Frontend Verification**: The frontend directory (`d:\paywise`) was not present on this workspace machine during backend creation, so integration compatibility was verified against the API contract and schemas defined in the specification.
- **Production Security**: This hackathon backend intentionally runs without user authentication/RBAC for local single-team demo ease. For production deployment, place behind an authenticated API gateway (OAuth2/OIDC JWT), enforce role-based access control for reviewer approvals, migrate SQLite to PostgreSQL, and restrict CORS origins and file storage permissions.
