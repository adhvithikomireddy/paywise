import React, { useState } from 'react';
import { DEMO_ACTIVITY_SERIES } from '../../data/dashboard';
import { formatCompactCurrency } from '../../utils/formatters';

export function InvoiceActivityChart() {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxCount = Math.max(...DEMO_ACTIVITY_SERIES.map((d) => d.approved + d.flagged), 1);

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Invoice Processing Activity</h2>
          <p className="text-xs text-slate-500">
            Monthly invoice throughput &amp; flagged exception volume (Illustrative)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
            Cleared / Approved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            Flagged
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-6 items-end gap-3 border-b border-slate-100 pb-3 pt-4 sm:gap-5">
        {DEMO_ACTIVITY_SERIES.map((item, idx) => {
          const total = item.approved + item.flagged;
          const totalHeightPct = Math.round((total / maxCount) * 100);
          const flaggedPctOfBar = Math.round((item.flagged / total) * 100);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.period}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative flex flex-col items-center"
            >
              {isHovered && (
                <div className="absolute -top-12 z-10 whitespace-nowrap rounded-md border border-slate-200 bg-navy-900 px-2.5 py-1.5 text-[11px] text-white shadow-elevated">
                  <div className="font-semibold">{item.period} 2026</div>
                  <div className="tabular-nums text-slate-300">
                    {item.approved} cleared · {item.flagged} flagged ·{' '}
                    {formatCompactCurrency(item.totalPayables)}
                  </div>
                </div>
              )}

              <div className="flex h-44 w-full max-w-[44px] items-end justify-center">
                <div
                  style={{ height: `${Math.max(totalHeightPct, 12)}%` }}
                  className="flex w-full flex-col overflow-hidden rounded-t-md border border-slate-200/60 transition-opacity group-hover:opacity-90"
                >
                  <div
                    style={{ height: `${flaggedPctOfBar}%` }}
                    className="w-full bg-amber-500"
                  />
                  <div className="w-full flex-1 bg-emerald-600" />
                </div>
              </div>
              <span className="mt-2.5 text-xs font-medium text-slate-600">{item.period}</span>
              <span className="text-[11px] text-slate-400 tabular-nums">{total} inv</span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>6-month average exception rate: 16.0%</span>
        <span className="tabular-nums font-medium text-slate-700">
          Dec Payables Volume: {formatCompactCurrency(179350)}
        </span>
      </div>
    </div>
  );
}
