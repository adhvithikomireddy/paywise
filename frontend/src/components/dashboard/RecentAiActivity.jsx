import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDateTime, classNames } from '../../utils/formatters';
import { SectionHeading } from '../common/SectionHeading';

export function RecentAiActivity({ activities }) {
  const navigate = useNavigate();

  return (
    <section aria-label="Recent AI and memory timeline">
      <SectionHeading
        title="Hindsight & evaluation log"
        subtitle="Recent Groq assessments and verified sign-offs"
        action={
          <button
            type="button"
            onClick={() => navigate('/memory-insights')}
            className="text-[13px] font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
          >
            Memory insights
          </button>
        }
      />

      <ol className="mt-4 divide-y divide-rule border-t border-rule">
        {activities.length === 0 ? (
          <li className="py-6 text-center text-[13px] text-ink-muted">
            No live evaluation or resolution events recorded in this session yet.
          </li>
        ) : (
          activities.slice(0, 5).map((act) => {
            const barClass =
              act.type === 'critical'
                ? 'border-l-status-hold'
                : act.type === 'warning'
                ? 'border-l-status-review'
                : act.type === 'success'
                ? 'border-l-status-approve'
                : 'border-l-accent';

            return (
              <li
                key={act.id}
                onClick={() => act.invoiceId && navigate(`/review/${act.invoiceId}`)}
                className={classNames(
                  'cursor-pointer py-3 transition-colors duration-150 hover:bg-paper-warm/70 sm:px-2 sm:-mx-2'
                )}
              >
                <div className={classNames('border-l-2 pl-3', barClass)}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">
                      {act.action}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                      {formatDateTime(act.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11.5px] text-ink-muted">
                    {act.invoiceNumber} · {act.vendor}
                  </p>
                  <p className="mt-1 text-[12.5px] text-ink-muted">{act.detail}</p>
                </div>
              </li>
            );
          })
        )}
      </ol>
    </section>
  );
}
