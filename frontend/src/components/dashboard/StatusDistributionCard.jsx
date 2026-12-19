import React from 'react';
import { SectionHeading } from '../common/SectionHeading';

const STATUS_BUCKETS = [
  { key: 'APPROVED', label: 'Approved / Paid', stroke: 'bg-status-approve' },
  { key: 'MATCHED', label: 'Matched (Clean PO)', stroke: 'bg-status-approve/70' },
  { key: 'APPROVE', label: 'AI Recommend Approve', stroke: 'bg-accent/70' },
  { key: 'NEEDS_REVIEW', label: 'Needs Review', stroke: 'bg-status-review' },
  { key: 'NEEDS_MORE_INFORMATION', label: 'Needs More Info', stroke: 'bg-status-review/70' },
  { key: 'HOLD', label: 'On Hold', stroke: 'bg-status-hold' },
  { key: 'REJECTED', label: 'Rejected', stroke: 'bg-status-neutral' },
];

export function StatusDistributionCard({ invoices }) {
  const total = invoices.length || 1;

  const counts = STATUS_BUCKETS.map((bucket) => {
    const count = invoices.filter((i) => i.status === bucket.key).length;
    const pct = Math.round((count / total) * 100);
    return { ...bucket, count, pct };
  });

  return (
    <section aria-label="Invoice status breakdown">
      <SectionHeading
        title="Queue breakdown"
        subtitle={`${invoices.length} invoices currently tracked`}
      />

      {/* Thin hairline-style stacked bar */}
      <div className="mt-4 flex h-2 w-full overflow-hidden bg-paper-warm">
        {counts.map((b) =>
          b.count > 0 ? (
            <div
              key={b.key}
              style={{ width: `${(b.count / total) * 100}%` }}
              className={`${b.stroke} transition-all duration-200`}
              title={`${b.label}: ${b.count}`}
            />
          ) : null
        )}
      </div>

      {/* Direct labeled ledger rows */}
      <div className="mt-4 divide-y divide-rule border-t border-rule">
        {counts.map((b) => (
          <div
            key={b.key}
            className="flex items-center justify-between py-2.5 text-[13px]"
          >
            <div className="flex items-center gap-2.5 text-ink">
              <span className={`h-2 w-2 shrink-0 ${b.stroke}`} />
              <span>{b.label}</span>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span className="font-semibold text-ink">{b.count}</span>
              <span className="w-9 text-right text-ink-subtle">{b.pct}%</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
