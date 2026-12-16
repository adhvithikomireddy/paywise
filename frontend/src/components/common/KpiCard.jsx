import React from 'react';
import { classNames } from '../../utils/formatters';

export function KpiCard({ title, value, subtitle, icon: Icon, tone = 'default', trend }) {
  const iconTone = {
    default: 'bg-slate-100 text-slate-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    blue: 'bg-blue-50 text-blue-700',
  }[tone];

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={classNames('flex h-9 w-9 items-center justify-center rounded-md', iconTone)}>
            <Icon className="h-4 w-4" strokeWidth={2} />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <span className="text-slate-500">{subtitle}</span>
          {trend && (
            <span
              className={classNames(
                'font-medium tabular-nums',
                trend.positive ? 'text-emerald-700' : 'text-amber-700'
              )}
            >
              {trend.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
