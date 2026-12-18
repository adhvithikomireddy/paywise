import React from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionHeading } from '../components/common/SectionHeading';
import { StatusBadge } from '../components/common/StatusBadge';
import { DataTable } from '../components/common/DataTable';

const ENDPOINTS = [
  { id: '1', method: 'POST', path: '/api/invoices/upload', purpose: 'Upload supplier invoice PDF for backend extraction' },
  { id: '2', method: 'GET', path: '/api/invoices', purpose: 'Retrieve all invoices in the AP ledger' },
  { id: '3', method: 'GET', path: '/api/invoices/{id}', purpose: 'Fetch detailed invoice & extracted line items' },
  { id: '4', method: 'GET', path: '/api/exceptions', purpose: 'List invoices flagged for manual review' },
  { id: '5', method: 'GET', path: '/api/exceptions/{id}', purpose: 'Fetch single exception details' },
  { id: '6', method: 'POST', path: '/api/agent/analyze', purpose: 'Run Groq evaluation with Hindsight memory recall' },
  { id: '7', method: 'POST', path: '/api/exceptions/{id}/resolve', purpose: 'Submit verified human decision & retain feedback in Hindsight' },
  { id: '8', method: 'GET', path: '/api/vendors/{id}/history', purpose: 'Retrieve vendor invoice history and past issues' },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Upload & Extraction',
    detail:
      'Finance uploads supplier PDFs under Upload Invoice. FastAPI extracts vendor metadata, line items, PO reference, and remittance ACH digits.',
  },
  {
    num: '02',
    title: 'Hindsight Memory Recall',
    detail:
      'Before scoring, the backend queries isolated vendor banks and shared company AP policies for past disputes, corrections, and sign-offs.',
  },
  {
    num: '03',
    title: 'Groq Structured Analysis',
    detail:
      'Groq reconciles the invoice against the Purchase Order and recalled Hindsight context to propose APPROVE, HOLD, or NEEDS_REVIEW.',
  },
  {
    num: '04',
    title: 'Human Sign-off & Retention',
    detail:
      'A finance reviewer records the final decision (Approve, Reject, or Escalate). The verdict commits to SQL first, then retains to Hindsight.',
  },
];

export function HelpPage() {
  const endpointColumns = [
    {
      key: 'method',
      label: 'Method',
      render: (ep) => (
        <span
          className={
            ep.method === 'POST'
              ? 'font-mono text-xs font-semibold text-status-review'
              : 'font-mono text-xs font-semibold text-accent'
          }
        >
          {ep.method}
        </span>
      ),
    },
    {
      key: 'path',
      label: 'Endpoint',
      render: (ep) => (
        <span className="font-mono text-xs font-medium text-ink">{ep.path}</span>
      ),
    },
    {
      key: 'purpose',
      label: 'Purpose',
      render: (ep) => <span className="text-ink-muted">{ep.purpose}</span>,
    },
  ];

  return (
    <div className="max-w-3xl space-y-10">
      <PageHeader
        title="Help & Reference"
        subtitle="How the AP exception workflow operates, verdict definitions, keyboard shortcuts, and FastAPI endpoints."
      />

      {/* 1. Workflow */}
      <section aria-label="How PayWise AI works" className="border-t border-rule pt-6">
        <SectionHeading title="How PayWise AI works" />
        <ol className="mt-4 divide-y divide-rule border-y border-rule">
          {WORKFLOW_STEPS.map((step) => (
            <li key={step.num} className="flex items-baseline gap-4 py-3.5">
              <span className="font-mono text-xs font-medium text-accent">{step.num}</span>
              <div>
                <p className="text-[13.5px] font-semibold text-ink">{step.title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 2. Verdict Definitions */}
      <section aria-label="Recommendation definitions" className="border-t border-rule pt-6">
        <SectionHeading title="Verdict definitions" />
        <div className="mt-4 divide-y divide-rule border-y border-rule text-[13px]">
          <div className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-5">
            <div className="w-32 shrink-0">
              <StatusBadge status="APPROVE" />
            </div>
            <p className="text-ink-muted">
              Clean 3-way match with PO and no adverse Hindsight history or policy violations.
            </p>
          </div>
          <div className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-5">
            <div className="w-32 shrink-0">
              <StatusBadge status="NEEDS_REVIEW" />
            </div>
            <p className="text-ink-muted">
              Variance, surcharge, or historical vendor issue detected; human confirmation required before release.
            </p>
          </div>
          <div className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:gap-5">
            <div className="w-32 shrink-0">
              <StatusBadge status="HOLD" />
            </div>
            <p className="text-ink-muted">
              Critical control flag such as an unverified bank change, duplicate submission, or missing PO above policy threshold.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Keyboard Shortcuts */}
      <section aria-label="Keyboard shortcuts" className="border-t border-rule pt-6">
        <SectionHeading title="Keyboard shortcuts" />
        <div className="mt-4 divide-y divide-rule border-y border-rule text-[13px]">
          <div className="flex items-center justify-between py-3">
            <span className="text-ink-muted">Open command palette &amp; global search</span>
            <kbd className="rounded-sm border border-rule-strong bg-paper-card px-2 py-0.5 font-mono text-[11px] text-ink">
              Ctrl + K
            </kbd>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-ink-muted">Close command palette or active modal</span>
            <kbd className="rounded-sm border border-rule-strong bg-paper-card px-2 py-0.5 font-mono text-[11px] text-ink">
              Esc
            </kbd>
          </div>
        </div>
      </section>

      {/* 4. Backend API Contract */}
      <section aria-label="Backend API contract" className="border-t border-rule pt-6">
        <SectionHeading
          title="FastAPI endpoint contract"
          subtitle="Mapped by src/services/paywiseApi.js"
          className="mb-3"
        />
        <DataTable columns={endpointColumns} rows={ENDPOINTS} />
      </section>
    </div>
  );
}
