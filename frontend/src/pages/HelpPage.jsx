import React from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { StatusBadge } from '../components/common/StatusBadge';

const ENDPOINTS = [
  { method: 'POST', path: '/api/invoices/upload', purpose: 'Upload supplier invoice PDF for backend extraction' },
  { method: 'GET', path: '/api/invoices', purpose: 'Retrieve all invoices in the AP ledger' },
  { method: 'GET', path: '/api/invoices/{id}', purpose: 'Fetch detailed invoice & extracted line items' },
  { method: 'GET', path: '/api/exceptions', purpose: 'List invoices flagged for manual review' },
  { method: 'GET', path: '/api/exceptions/{id}', purpose: 'Fetch single exception details' },
  { method: 'POST', path: '/api/agent/analyze', purpose: 'Run Groq evaluation with Hindsight memory recall' },
  { method: 'POST', path: '/api/exceptions/{id}/resolve', purpose: 'Submit verified human decision & retain feedback in Hindsight' },
  { method: 'GET', path: '/api/vendors/{id}/history', purpose: 'Retrieve vendor invoice history and past issues' },
];

export function HelpPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & Architecture Reference"
        subtitle="PayWise AI Accounts Payable workflow, recommendation definitions, and confirmed FastAPI contract."
        showDataBadge={false}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Workflow Guide */}
        <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">How PayWise AI Works</h2>
          <ol className="mt-4 space-y-3 text-xs text-slate-600">
            <li>
              <strong className="text-slate-900">1. Upload &amp; Backend Extraction:</strong> Finance uploads supplier PDFs via <code className="font-mono">Upload Invoice</code>. FastAPI extracts vendor, line items, PO reference, and remittance bank details.
            </li>
            <li>
              <strong className="text-slate-900">2. Hindsight Memory Recall:</strong> Before evaluating, the backend retrieves past vendor issues, previous invoice corrections, company payment policies, and historical approval decisions.
            </li>
            <li>
              <strong className="text-slate-900">3. Groq AI Analysis:</strong> Groq compares the invoice against the Purchase Order and recalled Hindsight context to output <code className="font-mono">APPROVE</code>, <code className="font-mono">HOLD</code>, or <code className="font-mono">NEEDS_REVIEW</code> with a risk score and explanation.
            </li>
            <li>
              <strong className="text-slate-900">4. Human-in-the-Loop Resolution:</strong> A finance reviewer makes the final decision (Approve, Reject, or Request More Information), capturing actual cause and verification status.
            </li>
            <li>
              <strong className="text-slate-900">5. Hindsight Retention:</strong> Verified reviewer feedback is stored back into Hindsight so future invoices from that vendor benefit from past experience.
            </li>
          </ol>
        </div>

        {/* Recommendations & Shortcuts */}
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900">Recommendation Definitions</h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <StatusBadge status="APPROVE" className="shrink-0" />
                <p className="text-slate-600">
                  Clean 3-way match with PO and no adverse Hindsight history or policy violations.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <StatusBadge status="NEEDS_REVIEW" className="shrink-0" />
                <p className="text-slate-600">
                  Variance, surcharge, or historical vendor issue detected; human confirmation required before payment.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <StatusBadge status="HOLD" className="shrink-0" />
                <p className="text-slate-600">
                  Critical control flag (e.g., unverified bank change, duplicate submission, missing PO &gt; policy threshold).
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900">Keyboard Shortcuts</h2>
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Focus Global Search</span>
                <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px]">
                  Ctrl + K
                </kbd>
              </div>
              <div className="flex items-center justify-between">
                <span>Close Active Dialog</span>
                <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px]">
                  Esc
                </kbd>
              </div>
            </div>
          </div>
        </div>

        {/* Confirmed API Contract Table */}
        <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-card lg:col-span-2">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Confirmed Backend API Contract (Python FastAPI)
            </h2>
            <p className="text-xs text-slate-500">
              Frontend service layer in <code className="font-mono">src/services/paywiseApi.js</code> maps strictly to these endpoints.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Endpoint</th>
                  <th className="px-5 py-2.5">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ENDPOINTS.map((ep) => (
                  <tr key={ep.path}>
                    <td className="px-5 py-3">
                      <span
                        className={
                          ep.method === 'POST'
                            ? 'rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700'
                            : 'rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700'
                        }
                      >
                        {ep.method}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">{ep.path}</td>
                    <td className="px-5 py-3 text-slate-600">{ep.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
