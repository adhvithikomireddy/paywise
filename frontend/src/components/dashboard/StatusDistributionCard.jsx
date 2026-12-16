import React from 'react';

const STATUS_BUCKETS = [
  { key: 'APPROVED', label: 'Approved / Paid', color: 'bg-emerald-600', dot: 'bg-emerald-600' },
  { key: 'APPROVE', label: 'AI Recommend Approve', color: 'bg-emerald-400', dot: 'bg-emerald-400' },
  { key: 'NEEDS_REVIEW', label: 'Needs Review', color: 'bg-amber-500', dot: 'bg-amber-500' },
  { key: 'HOLD', label: 'On Hold', color: 'bg-red-600', dot: 'bg-red-600' },
  { key: 'REJECTED', label: 'Rejected', color: 'bg-slate-400', dot: 'bg-slate-400' },
];

export function StatusDistributionCard({ invoices }) {
  const total = invoices.length || 1;

  const counts = STATUS_BUCKETS.map((bucket) => {
    const count = invoices.filter((i) => i.status === bucket.key).length;
    const pct = Math.round((count / total) * 100);
    return { ...bucket, count, pct };
  });

  return (
    <div className="flex flex-col justify-between rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Invoice Status Distribution</h2>
        <p className="text-xs text-slate-500">Current AP queue breakdown across {invoices.length} invoices</p>

        {/* Horizontal stacked bar */}
        <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
          {counts.map((b) =>
            b.count > 0 ? (
              <div
                key={b.key}
                style={{ width: `${(b.count / total) * 100}%` }}
                className={`${b.color} transition-all`}
                title={`${b.label}: ${b.count}`}
              />
            ) : null
          )}
        </div>

        {/* Breakdown rows */}
        <div className="mt-5 space-y-3">
          {counts.map((b) => (
            <div key={b.key} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <span className={`h-2.5 w-2.5 rounded-sm ${b.dot}`} />
                <span className="font-medium">{b.label}</span>
              </div>
              <div className="flex items-center gap-3 tabular-nums">
                <span className="font-semibold text-slate-900">{b.count}</span>
                <span className="w-9 text-right text-slate-400">{b.pct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
        Hindsight-assisted review prevents duplicate payouts and uncontracted surcharges before disbursement.
      </div>
    </div>
  );
}
