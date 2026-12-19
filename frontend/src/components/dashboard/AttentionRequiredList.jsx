import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RiskBadge, StatusBadge } from '../common/StatusBadge';
import { SectionHeading } from '../common/SectionHeading';
import { formatCurrency } from '../../utils/formatters';

export function AttentionRequiredList({ invoices }) {
  const navigate = useNavigate();

  // Sorted by amount at risk descending as specified in the Ledger design
  const flagged = invoices
    .filter((i) => ['HOLD', 'NEEDS_REVIEW', 'NEEDS_MORE_INFORMATION'].includes(i.status))
    .sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
    .slice(0, 5);

  return (
    <section aria-label="Needs your attention">
      <SectionHeading
        title="Needs your attention"
        subtitle="Open holds and review items ranked by dollar exposure"
        action={
          <button
            type="button"
            onClick={() => navigate('/exceptions')}
            className="text-[13px] font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
          >
            All exceptions
          </button>
        }
      />

      <div className="mt-4 divide-y divide-rule border-y border-rule">
        {flagged.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-ink-muted">
            No flagged invoices are awaiting manual review.
          </div>
        ) : (
          flagged.map((inv) => (
            <div
              key={inv.id}
              onClick={() => navigate(`/review/${inv.id}`)}
              className="group flex cursor-pointer flex-col justify-between gap-3 py-3.5 transition-colors duration-150 hover:bg-paper-warm/70 sm:flex-row sm:items-center sm:px-2 sm:-mx-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[13px] font-semibold tabular-nums text-ink">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-[13px] text-ink-muted">{inv.vendorName}</span>
                  <StatusBadge status={inv.status} />
                  <RiskBadge level={inv.riskLevel} score={inv.riskScore} />
                </div>
                <p className="mt-1 truncate text-[12.5px] text-ink-muted">
                  {inv.exceptionSummary || inv.exceptionCategory}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-4">
                <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                  {formatCurrency(inv.amount)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent opacity-80 transition-opacity group-hover:opacity-100">
                  Review
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
