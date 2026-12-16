import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BrainCircuit } from 'lucide-react';
import { formatDateTime, classNames } from '../../utils/formatters';

export function RecentAiActivity({ activities }) {
  const navigate = useNavigate();

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-blue-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent AI &amp; Memory Activity</h2>
            <p className="text-xs text-slate-500">Groq evaluations &amp; Hindsight recalls</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/memory-insights')}
          className="text-xs font-medium text-blue-700 hover:text-blue-800"
        >
          Memory insights
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {activities.slice(0, 5).map((act) => (
          <div
            key={act.id}
            onClick={() => act.invoiceId && navigate(`/review/${act.invoiceId}`)}
            className="cursor-pointer px-5 py-3.5 transition-colors hover:bg-slate-50/70"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={classNames(
                    'h-2 w-2 rounded-full',
                    act.type === 'critical'
                      ? 'bg-red-600'
                      : act.type === 'warning'
                      ? 'bg-amber-500'
                      : act.type === 'success'
                      ? 'bg-emerald-600'
                      : 'bg-blue-600'
                  )}
                />
                <span className="text-xs font-semibold text-slate-900">{act.action}</span>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {formatDateTime(act.timestamp)}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-700">
              {act.invoiceNumber} · {act.vendor}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{act.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
