# PayWise AI — Frontend Integration Guide

This guide documents the implemented **PayWise AI** frontend in `d:\paywise` so backend and AI/Hindsight teammates can connect their Python FastAPI, SQLite, Groq, and Hindsight services cleanly without breaking the existing UI or Demo Mode.

---

## 1. Project Overview

**PayWise AI** is an Accounts Payable (AP) management and exception-review workspace for finance teams. It supports uploading supplier PDF invoices, reviewing extracted invoice data against Purchase Orders, inspecting AI risk recommendations informed by Hindsight long-term memory, and recording verified human reviewer decisions.

### Architecture & Module Responsibilities

| Layer | Technologies | Responsibilities |
| :--- | :--- | :--- |
| **Frontend** (complete) | React `18.3.1`, Vite `7.3.8`, JavaScript (JSX), Tailwind CSS `3.4.17`, `react-router-dom` `7.1.1`, `lucide-react` | App shell, navigation, tables/filters, PDF upload UI, extraction preview, AI Review & Hindsight Memory workspace, human resolution modal, Demo Mode, and FastAPI HTTP integration layer. |
| **Backend** (teammates) | Python FastAPI, SQLite | PDF invoice parsing/extraction, invoice & PO storage, exception tracking, vendor history queries, REST API endpoints, and CORS configuration for the frontend origin. |
| **AI & Memory** (teammates) | Groq, Hindsight | Evaluating invoice/PO discrepancies (`APPROVE`, `HOLD`, `NEEDS_REVIEW`), recalling prior vendor issues/corrections/policies/decisions from Hindsight, and retaining verified reviewer resolutions. |

> **Important:** The frontend contains **no** backend logic, **no** PDF OCR/parsing logic, and **no** second AI agent. All live intelligence happens behind the FastAPI API.

---

## 2. Project Folder Structure

```text
d:\paywise\
├── .env.example                      # Example VITE_API_BASE_URL configuration
├── index.html                        # Loads Inter & JetBrains Mono fonts and mounts #root
├── package.json                      # Vite + React + Tailwind + Router + Lucide scripts/deps
├── tailwind.config.js                # Custom colors (navy, canvas, emeraldAccent) & shadows
├── postcss.config.js
├── vite.config.js
└── src/
    ├── main.jsx                      # React root mount
    ├── App.jsx                       # BrowserRouter routes wrapped in AppStateProvider & AppShell
    ├── index.css                     # Tailwind directives + tabular-nums utility
    ├── utils/
    │   └── formatters.js             # formatCurrency, formatCompactCurrency, formatDate, formatDateTime, classNames
    ├── context/
    │   └── AppStateContext.jsx       # Global state: dataMode ('demo' | 'live'), apiBaseUrl, demo invoices/reviews/vendors, session resolutionLogs, toast notifications
    ├── services/                     # <--- PRIMARY BACKEND INTEGRATION LAYER
    │   ├── apiClient.js              # Base URL resolution (VITE_API_BASE_URL + localStorage), API_ENDPOINTS, fetch wrapper apiRequest()
    │   └── paywiseApi.js             # Domain API functions, normalizeAgentResponse(), and Demo Mode fallbacks
    ├── data/                         # Illustrative Demo Mode datasets ONLY (do not treat as live backend data)
    │   ├── invoices.js               # DEMO_INVOICES
    │   ├── reviews.js                # DEMO_REVIEWS (Groq + Hindsight demo shapes)
    │   ├── vendors.js                # DEMO_VENDORS (includes CloudMatrix historical hold)
    │   ├── memoryInsights.js         # DEMO_MEMORY_INSIGHTS
    │   └── dashboard.js              # DEMO_ACTIVITY_SERIES, DEMO_RECENT_AI_ACTIVITY, DEMO_NOTIFICATIONS
    ├── components/
    │   ├── common/
    │   │   ├── DemoBanner.jsx        # DataSourceBadge & DemoDisclaimer
    │   │   ├── EmptyState.jsx
    │   │   ├── KpiCard.jsx
    │   │   ├── Modal.jsx             # React portal modal (createPortal to document.body, Esc support)
    │   │   └── StatusBadge.jsx       # StatusBadge & RiskBadge
    │   ├── dashboard/
    │   │   ├── AttentionRequiredList.jsx
    │   │   ├── InvoiceActivityChart.jsx
    │   │   ├── RecentAiActivity.jsx
    │   │   └── StatusDistributionCard.jsx
    │   ├── layout/
    │   │   ├── AppShell.jsx          # Sticky sidebar + TopBar + main container + toast portal
    │   │   ├── PageHeader.jsx
    │   │   ├── Sidebar.jsx           # Primary/System nav + Demo Data / Live API switcher
    │   │   └── TopBar.jsx            # Ctrl+K search, notifications popover, user profile menu
    │   ├── review/
    │   │   ├── HindsightMemoryPanel.jsx  # Memory influence banner + memory_used + 4 categorized sections
    │   │   ├── PoComparisonTable.jsx     # Discrepancies summary + 5-column Invoice vs. PO table
    │   │   ├── RecommendationCard.jsx    # AI recommendation, risk score/level, explanation, reasons
    │   │   └── ReviewerDecisionModal.jsx # Human review modal prepared for POST /api/exceptions/{id}/resolve
    │   └── upload/
    │       ├── ExtractionPreviewCard.jsx # Preview of extracted fields & line items
    │       └── PdfDropzone.jsx           # Drag-and-drop, file picker, and CloudMatrix demo trigger
    └── pages/
        ├── OverviewPage.jsx          # /
        ├── InvoicesPage.jsx          # /invoices
        ├── UploadInvoicePage.jsx     # /upload
        ├── AiReviewPage.jsx          # /review and /review/:invoiceId
        ├── ExceptionsPage.jsx        # /exceptions
        ├── VendorsPage.jsx           # /vendors
        ├── MemoryInsightsPage.jsx    # /memory-insights
        ├── SettingsPage.jsx          # /settings
        └── HelpPage.jsx              # /help
```

---

## 3. API Integration Contract

All endpoints are centralized in `API_ENDPOINTS` inside [src/services/apiClient.js](src/services/apiClient.js) and invoked from [src/services/paywiseApi.js](src/services/paywiseApi.js).

### Confirmed Endpoints Summary

| Method | Endpoint | Purpose | Frontend Function | Status |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/invoices/upload` | Upload supplier invoice PDF for backend extraction | `uploadInvoicePdf(file, mode)` | Request (`FormData` `file`) implemented; response fields need confirmation |
| `GET` | `/api/invoices` | List invoices in AP ledger | `fetchInvoices(mode)` | Accepts array, `{ items }`, or `{ invoices }`; item fields need confirmation |
| `GET` | `/api/invoices/{id}` | Fetch single invoice & extracted line items | `fetchInvoiceById(id, mode)` | Item fields need confirmation |
| `GET` | `/api/exceptions` | List invoices flagged for manual review | `fetchExceptions(mode)` | Accepts array, `{ items }`, or `{ exceptions }`; item fields need confirmation |
| `GET` | `/api/exceptions/{id}` | Fetch single exception record | `fetchExceptionById(exceptionId, mode)` | Item fields need confirmation |
| `POST` | `/api/agent/analyze` | Run Groq + Hindsight invoice analysis | `analyzeInvoiceWithAgent(payload, mode)` | **Response schema confirmed**; request payload needs confirmation |
| `POST` | `/api/exceptions/{id}/resolve` | Submit human reviewer resolution for Hindsight retention | `resolveException(exceptionId, resolutionPayload, mode)` | Conceptual fields confirmed; exact JSON keys/enum values need confirmation |
| `GET` | `/api/vendors/{id}/history` | Fetch vendor invoice history & prior issues | `fetchVendorHistory(vendorId, mode)` | Response schema needs confirmation |

---

### Detailed Endpoint Specifications

#### 1. `POST /api/invoices/upload`
- **Frontend caller:** `uploadInvoicePdf(file, 'live')` in `src/services/paywiseApi.js`, called by `UploadInvoicePage.jsx`.
- **Actual request sent by frontend:** `multipart/form-data` (`FormData`) with field `file` containing the PDF `File` object (`Content-Type` header is intentionally omitted so the browser sets the multipart boundary).
- **Expected response (awaiting backend confirmation):** An extracted invoice object (ideally including `id`, `invoiceNumber`, `vendorName`, `invoiceDate`, `dueDate`, `amount`, `subtotal`, `tax`, `currency`, `poNumber`, `poAmount`, `status`, `riskScore`, `riskLevel`, `lineItems`, etc.).

#### 2. `GET /api/invoices`
- **Frontend caller:** `fetchInvoices('live')` in `src/services/paywiseApi.js`, called by `InvoicesPage.jsx`, `AiReviewPage.jsx`, and `SettingsPage.jsx` (connection test).
- **Request:** No body.
- **Expected response (awaiting backend confirmation):** Either a JSON array `[...]` or an object `{ items: [...] }` / `{ invoices: [...] }`.
- **UI fields currently read on each invoice object:** `id`, `exceptionId` (or `exception_id`), `invoiceNumber`, `vendorId`, `vendorName`, `vendorCode`, `department`, `costCenter`, `invoiceDate`, `dueDate`, `amount`, `subtotal`, `tax`, `currency`, `poNumber`, `poAmount`, `status`, `riskLevel`, `riskScore`, `paymentTerms`, `bankLast4`, `expectedBankLast4`, `submittedBy`, `extractedAt`, `exceptionCategory`, `exceptionSeverity`, `exceptionSummary`, `lineItems`.

#### 3. `GET /api/invoices/{id}`
- **Frontend caller:** `fetchInvoiceById(id, 'live')` in `src/services/paywiseApi.js`, called by `AiReviewPage.jsx`.
- **Request:** Path parameter `id` (URL-encoded).
- **Expected response (awaiting backend confirmation):** Single invoice object with extracted details and `lineItems` array (`id`, `description`, `invoiceQty`, `invoiceUnitPrice`, `invoiceTotal`, `poQty`, `poUnitPrice`, `poTotal`, `variance`, `matchStatus`). If the backend embeds AI fields (`recommendation` or `ai`) directly on this response, `AiReviewPage.jsx` automatically normalizes them via `normalizeAgentResponse()`.

#### 4. `GET /api/exceptions`
- **Frontend caller:** `fetchExceptions('live')` in `src/services/paywiseApi.js`, called by `ExceptionsPage.jsx`.
- **Request:** No body.
- **Expected response (awaiting backend confirmation):** Either a JSON array `[...]` or `{ items: [...] }` / `{ exceptions: [...] }`.
- **UI fields currently read:** `id`, `exceptionId`, `invoiceNumber`, `vendorName`, `status`, `riskLevel`, `riskScore`, `exceptionSeverity`, `exceptionCategory`, `exceptionSummary`, `poNumber`, `dueDate`, `department`, `amount`, `currency`.

#### 5. `GET /api/exceptions/{id}`
- **Frontend caller:** `fetchExceptionById(exceptionId, 'live')` in `src/services/paywiseApi.js`, called by `AiReviewPage.jsx` when `exceptionId` or `exception_id` is present on the live invoice.
- **Request:** Path parameter `id` (URL-encoded).
- **Expected response (awaiting backend confirmation):** Exception detail object (`summary` or `description` is read as a fallback for `exceptionSummary`).

#### 6. `POST /api/agent/analyze`
- **Frontend caller:** `analyzeInvoiceWithAgent(payload, 'live')` in `src/services/paywiseApi.js`, called by `AiReviewPage.jsx`.
- **Actual request currently sent by frontend (awaiting backend confirmation):**
  ```json
  {
    "invoice_id": "<activeInvoice.id>"
  }
  ```
- **Confirmed AI response structure:**
  ```json
  {
    "recommendation": "NEEDS_REVIEW",
    "risk_score": 75,
    "risk_level": "HIGH",
    "explanation": "Invoice amount differs from the purchase order.",
    "reasons": [
      "Purchase order mismatch",
      "Previous payment dispute with vendor"
    ],
    "memory_used": [
      "Previous dispute with this vendor",
      "Company policy requires manual review"
    ]
  }
  ```
  - Supported `recommendation` values: `"APPROVE"`, `"HOLD"`, `"NEEDS_REVIEW"`.
- **Optional Hindsight memory fields also supported by `normalizeAgentResponse()`:**
  - `memory_influenced` (boolean; if omitted, derived as `true` when `memory_used` or `relevant_memories` is non-empty).
  - `influence_summary` (string).
  - `relevant_memories`: either a flat array (strings or objects) **or** an object with categorized arrays:
    - `previous_vendor_issues`
    - `previous_invoice_corrections`
    - `company_payment_policies`
    - `historical_approval_decisions`
  - *(Note: Exact sub-object keys inside `relevant_memories` should be confirmed with the AI/Hindsight teammate.)*

#### 7. `POST /api/exceptions/{id}/resolve`
- **Frontend caller:** `resolveException(exceptionId, resolutionPayload, 'live')` in `src/services/paywiseApi.js`, triggered via `submitReviewerResolution()` in `AppStateContext.jsx` when submitting `ReviewerDecisionModal.jsx`.
- **Path parameter:** `{id}` uses `invoice.exceptionId || invoice.id`.
- **Actual request payload currently sent by frontend (exact key names & enums awaiting backend confirmation):**
  ```json
  {
    "decision": "approved",
    "resolution_notes": "Verified Tier 2 fuel rate with Logistics Lead.",
    "actual_cause": "PO Price or Quantity Variance",
    "verification_status": "Verified by Finance"
  }
  ```
  - Current `decision` values sent by `ReviewerDecisionModal.jsx`: `"approved"`, `"rejected"`, `"needs_more_information"`.
  - **Pending backend confirmation:** Confirm exact JSON field names (`decision` vs `reviewer_decision`, etc.), exact `decision` enum strings, and the expected response payload.

#### 8. `GET /api/vendors/{id}/history`
- **Frontend caller:** `fetchVendorHistory(vendorId, 'live')` in `src/services/paywiseApi.js`, called by `VendorsPage.jsx`.
- **Request:** Path parameter `id` (URL-encoded).
- **Expected response (awaiting backend confirmation):** Vendor history object merged onto the selected vendor profile (`history` array, `memoryIssues` array, and vendor metrics).
- **Note:** There is no `GET /api/vendors` list endpoint in the confirmed contract; `VendorsPage.jsx` currently lists vendors from `DEMO_VENDORS` and fetches `/api/vendors/{id}/history` when `dataMode === 'live'`.

---

## 4. Environment Variables

Only one environment variable is used by the frontend:

| Variable | Default Fallback | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Base URL for the Python FastAPI backend |

### Example `.env` (see `.env.example`)
```env
VITE_API_BASE_URL=http://localhost:8000
```

### Where It Is Accessed
- [src/services/apiClient.js](src/services/apiClient.js):
  ```js
  const DEFAULT_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
  ```
- Users can also override the base URL at runtime on `/settings`, which persists to `localStorage` under the key `paywise_api_base_url`.
- **No additional environment variables or API keys are required on the frontend.** Groq and Hindsight keys must remain strictly on the Python backend.

---

## 5. Running the Frontend

### Prerequisites
- Node.js (tested on `v24.12.0`) and npm (`11.6.2`).

### Steps
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment (optional if backend runs on `http://localhost:8000`):**
   Copy `.env.example` to `.env` and update `VITE_API_BASE_URL` if your FastAPI server runs on a different host/port.
3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (default: `http://localhost:5173/`).
4. **Create a production build:**
   ```bash
   npm run build
   ```
   Outputs static assets into `dist/`. You can preview the production bundle locally with `npm run preview`.

---

## 6. Demo Mode vs. Live API Mode

The application starts in **Demo Mode** (`dataMode === 'demo'` in [src/context/AppStateContext.jsx](src/context/AppStateContext.jsx)).

### Demo Mode
- **Where illustrative data lives:** All demo data is isolated in `src/data/` (`invoices.js`, `reviews.js`, `vendors.js`, `memoryInsights.js`, `dashboard.js`) plus `getCloudMatrixDemoReview()` and the demo upload preview inside `src/services/paywiseApi.js`.
- **Honest labeling:** Every page renders `DataSourceBadge` (`Illustrative Demo Data`) and `DemoDisclaimer`. Demo Mode **never** calls Groq, **never** calls Hindsight, and **never** claims that simulated actions were persisted to Hindsight.
- **CloudMatrix Demo Scenario:**
  - `DEMO_VENDORS` and `DEMO_MEMORY_INSIGHTS` include **CloudMatrix** (`VND-132`) with a prior Nov 2026 invoice (`INV-2026-8615`) held for an unsupported `$2,400.00` additional support charge.
  - On `/upload`, clicking **`Load Sample CloudMatrix Invoice (Demo)`** (or dropping/browsing any PDF in Demo Mode) simulates extraction of **`INV-2026-8892`** (`$20,850.00` vs. `PO-2026-4510` `$18,000.00`, unmatched `$2,850.00` Priority Support Surcharge).
  - Clicking **Analyze in AI Review** opens `/review/<id>` showing `HOLD` (Risk `84 / 100`, `HIGH`), the PO discrepancy, and the recalled `INV-2026-8615` CloudMatrix memory.
  - Submitting a decision in `ReviewerDecisionModal` updates **local React state only** (`invoices`, `resolutionLogs`, `aiActivity`, dashboard KPIs, and the session log on `/memory-insights`) and explicitly tags it as `Local Demo State Only (Not persisted to Hindsight)`.

### Live API Mode
- **How it connects:** Calls `apiRequest()` in `src/services/apiClient.js` against `VITE_API_BASE_URL` (or the URL saved in `/settings`).
- **Strict separation:** In Live Mode, `InvoicesPage`, `ExceptionsPage`, and `AiReviewPage` do not fall back to `DEMO_INVOICES` if the backend fails; they display an explicit error state with a retry button and a button to switch back to Demo Mode.
- **How to switch modes:**
  - Use the **Data Environment** toggle (`Demo Data` / `Live API`) at the bottom of the left sidebar (`Sidebar.jsx`), **or**
  - Select **Demo Mode** / **Live FastAPI Mode** on `/settings` (`SettingsPage.jsx`), where you can also click **Test GET /api/invoices** to verify connectivity.

---

## 7. Backend Integration Instructions

All backend mapping and HTTP wiring should happen inside **[src/services/paywiseApi.js](src/services/paywiseApi.js)** (and [src/services/apiClient.js](src/services/apiClient.js) if auth headers or credentials are needed later).

### 1. Where to Connect & Normalize Payloads
- Keep `if (mode === 'demo')` branches in `paywiseApi.js` intact so Demo Mode never breaks.
- Add response/request mapping helpers inside `paywiseApi.js` for the `mode === 'live'` branches:
  - **`normalizeInvoice(raw)`**: If FastAPI returns snake_case keys (e.g. `invoice_number`, `vendor_name`, `invoice_date`, `due_date`, `po_number`, `po_amount`, `risk_score`, `risk_level`, `line_items`, `exception_id`), map them to the camelCase properties read by UI components (`invoiceNumber`, `vendorName`, `invoiceDate`, `dueDate`, `poNumber`, `poAmount`, `riskScore`, `riskLevel`, `lineItems`, `exceptionId`) inside `fetchInvoices`, `fetchInvoiceById`, `uploadInvoicePdf`, and `fetchExceptions`.
  - **`normalizeAgentResponse(raw)`** (already implemented in `paywiseApi.js`): Handles both flat FastAPI AI responses and nested `{ ai, memory }` objects, validates `APPROVE` / `HOLD` / `NEEDS_REVIEW`, and maps `memory_used` and `relevant_memories`.
  - **`resolveException(exceptionId, resolutionPayload, 'live')`**: If FastAPI expects different field names or enum casing (e.g., `APPROVE` instead of `"approved"`), transform `resolutionPayload` right inside `resolveException()` before `JSON.stringify(...)` so `ReviewerDecisionModal.jsx` UI logic stays clean.
- **CORS:** Ensure the FastAPI backend enables CORS (`CORSMiddleware`) for `http://localhost:5173` (and your production frontend origin) allowing `GET`, `POST`, and `Content-Type` headers.

### 2. How AI Recommendations, Hindsight Memories & Resolutions Flow
1. `UploadInvoicePage` calls `uploadInvoicePdf(file, dataMode)` → navigates to `/review/${result.id}`.
2. `AiReviewPage` loads the invoice via `fetchInvoiceById` and triggers/displays `analyzeInvoiceWithAgent({ invoice_id }, dataMode)`.
3. `RecommendationCard` renders `ai.recommendation`, `ai.risk_score`, `ai.risk_level`, `ai.explanation`, `ai.reasons`, and `ai.memory_used`.
4. `HindsightMemoryPanel` renders `memory.memory_influenced`, `memory.influence_summary`, `memory.memory_used`, and `memory.relevant_memories` (both categorized sections and flat arrays).
5. `ReviewerDecisionModal` calls `submitReviewerResolution()` in `AppStateContext`, which posts to `POST /api/exceptions/{id}/resolve` in Live Mode and updates local UI status.

---

## 8. Files That Must Not Be Overwritten

Teammates integrating the backend should **modify only the `mode === 'live'` integration/mapping logic in `src/services/`** (and `.env`). Do **not** recreate, overwrite, or strip out:

- **Routing & Global Shell:** `src/App.jsx`, `src/context/AppStateContext.jsx`, `src/components/layout/AppShell.jsx`, `Sidebar.jsx`, `TopBar.jsx`
- **All 9 Pages & Visual Design:** `src/pages/OverviewPage.jsx`, `InvoicesPage.jsx`, `UploadInvoicePage.jsx`, `AiReviewPage.jsx`, `ExceptionsPage.jsx`, `VendorsPage.jsx`, `MemoryInsightsPage.jsx`, `SettingsPage.jsx`, `HelpPage.jsx`
- **AI Review & Hindsight Components:** `src/components/review/RecommendationCard.jsx`, `PoComparisonTable.jsx`, `HindsightMemoryPanel.jsx`, `ReviewerDecisionModal.jsx`
- **Upload Components:** `src/components/upload/PdfDropzone.jsx`, `ExtractionPreviewCard.jsx`
- **Demo Mode Datasets & Fallbacks:** `src/data/*.js` and the Demo Mode branches in `src/services/paywiseApi.js`

---

## 9. Integration Checklist

Before demoing with the live backend, verify every item below:

- [ ] **Backend connectivity:** Set `VITE_API_BASE_URL` in `.env`, switch to **Live API** in `/settings`, and click **Test `GET /api/invoices`** (confirm `200 OK` and no CORS errors).
- [ ] **Invoice upload & extraction:** Upload a real PDF on `/upload` (`POST /api/invoices/upload`), confirm extracted fields & line items render in `ExtractionPreviewCard`, and click **Analyze in AI Review**.
- [ ] **Invoice listing & details:** Open `/invoices` (`GET /api/invoices`) and `/review/{id}` (`GET /api/invoices/{id}`), confirming amounts, dates, PO numbers, and line items populate accurately.
- [ ] **Exceptions queue:** Open `/exceptions` (`GET /api/exceptions`) and confirm severity/status/vendor filters work on live records.
- [ ] **AI analysis:** Click **Run Agent Analysis** (`POST /api/agent/analyze`) and verify `APPROVE`, `HOLD`, and `NEEDS_REVIEW` responses render `risk_score`, `risk_level`, `explanation`, `reasons`, and `memory_used`.
- [ ] **Hindsight memory retrieval:** Confirm `HindsightMemoryPanel` displays `memory_used`, any `relevant_memories` categories/items, and accurate `Influenced: Yes / No` status.
- [ ] **Reviewer resolution submission:** Submit Approve / Reject / Request More Information via `ReviewerDecisionModal` (`POST /api/exceptions/{id}/resolve`), verify `200 OK` from FastAPI, and confirm subsequent analysis of a new invoice recalls the stored memory.
- [ ] **Vendor history:** Check `GET /api/vendors/{id}/history` on `/vendors` when selecting a vendor whose `id` exists in the backend database.
- [ ] **Demo Mode preserved:** Switch back to **Demo Data** and confirm the full 10-step CloudMatrix walkthrough still works offline with zero console errors.
- [ ] **Clean build:** Run `npm run build` and verify zero build errors.

---

## 10. Team Handover Summary

- **Already Complete (Frontend):** Full 9-page enterprise UI, Tailwind design system, interactive tables/filters/charts, PDF upload & extraction preview UI, flagship AI Review + Hindsight Memory workspace, Human Review Resolution modal, Demo Mode with the end-to-end CloudMatrix demo scenario, and the `src/services/` API client configured for all 8 confirmed FastAPI endpoints.
- **Remaining for Backend & AI/Hindsight Teammates:**
  - **Backend Teammate (FastAPI + SQLite):** Implement the 8 confirmed endpoints, PDF extraction, CORS for `http://localhost:5173`, and confirm exact JSON field names for invoices, exceptions, vendor history, `POST /api/agent/analyze` request body, and `POST /api/exceptions/{id}/resolve` request/response payloads (then add any snake_case ↔ camelCase mapping in `src/services/paywiseApi.js`).
  - **AI / Hindsight Teammate (Groq + Hindsight):** Return the confirmed AI response JSON (`recommendation`, `risk_score`, `risk_level`, `explanation`, `reasons`, `memory_used`) plus optional `relevant_memories` / `memory_influenced`, and persist verified resolutions from `POST /api/exceptions/{id}/resolve` into Hindsight so future invoices recall them.
