import React from 'react';
import { classNames } from '../../utils/formatters';

export function SectionHeading({
  title,
  subtitle,
  action,
  serif = true,
  className = '',
}) {
  return (
    <div
      className={classNames(
        'flex flex-wrap items-baseline justify-between gap-3',
        className
      )}
    >
      <div>
        <h2
          className={classNames(
            serif
              ? 'font-display text-lg font-medium tracking-tight text-ink'
              : 'text-sm font-semibold text-ink'
          )}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}
