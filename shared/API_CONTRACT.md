# PayWise AI — Shared API Contract

## Alignment Before Integration

Before any integration work begins, all **three team members** must review and agree on the API formats, endpoints, request/response schemas, and error structures documented in this file:

1. **AI Agent and Memory**
2. **Frontend**
3. **Backend and Integration**

Agreeing on a single source of truth up front prevents breaking changes, mismatched field names, and integration bottlenecks across the stack.

## Guidelines

- **Shared Schemas First:** Lock down JSON field names, data types, date formats (ISO 8601 `YYYY-MM-DD`), and currency codes (ISO 4217, e.g., `USD`) before writing integration code.
- **Reference Sample:** Use [`sample_invoice.json`](./sample_invoice.json) as the baseline invoice payload structure.
- **Change Control:** Any modification to an endpoint path, request body, response payload, or status code must be communicated to and approved by all three team members and reflected here immediately.

## Core Endpoints

| Area | Endpoint | Method | Owner(s) | Status |
| :--- | :--- | :--- | :--- | :--- |
| Health Check | `/health`, `/health/details` | `GET` | Backend ↔ AI Agent | Active |
| Invoice Ingestion | `/api/invoices/upload` | `POST` | Frontend ↔ Backend | Active |
| Invoice List / Detail | `/api/invoices`, `/api/invoices/{id}` | `GET` | Frontend ↔ Backend | Active |
| Exception List / Detail | `/api/exceptions`, `/api/exceptions/{id}` | `GET` | Frontend ↔ Backend | Active |
| AI Exception Analysis | `/api/agent/analyze` | `POST` | Frontend ↔ Backend ↔ AI Agent | Active |
| Memory Outbox Retry | `/api/agent/retry-memories` | `POST` | Backend ↔ AI Agent | Active |
| Reviewer Resolution | `/api/exceptions/{id}/resolve` | `POST` | Frontend ↔ Backend ↔ AI Agent | Active |
| Vendor History | `/api/vendors/{id}/history` | `GET` | Frontend ↔ Backend ↔ AI Agent | Active |
