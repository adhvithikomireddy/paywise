import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { RiskBadge, StatusBadge } from '../common/StatusBadge';
import { formatCurrency } from '../../utils/formatters';

export function AttentionRequiredList({ invoices }) {
  const navigate = useNavigate();
  const flagged = invoices
    .filter((i) => ['HOLD', 'NEEDS_REVIEW'].includes(i.status))
    .sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0))
    .slice(0, 4);

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">AI Attention Required</h2>
            <p className="text-xs text-slate-500">Invoices flagged by Groq + Hindsight checks</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/exceptions')}
          className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
        >
          View all exceptions
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {flagged.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No flagged invoices currently require manual review.
          </div>
        ) : (
          flagged.map((inv) => (
            <div
              key={inv.id}
              className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 tabular-nums">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-xs text-slate-500">· {inv.vendorName}</span>
                  <StatusBadge status={inv.status} />
                  <RiskBadge level={inv.riskLevel} score={inv.riskScore} />
                </div>
                <p className="mt-1 truncate text-xs text-slate-600">
                  {inv.exceptionSummary || inv.exceptionCategory}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(inv.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/review/${inv.id}`)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:border-emerald-600 hover:text-emerald-700"
                >
                  Review
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
