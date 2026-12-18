import React from 'react';
import { classNames } from '../../utils/formatters';

export function Stat({
  label,
  value,
  delta,
  deltaTone = 'neutral',
  dominant = false,
  className = '',
}) {
  const deltaClass = {
    approve: 'text-status-approve',
    review: 'text-status-review',
    hold: 'text-status-hold',
    neutral: 'text-ink-subtle',
  }[deltaTone] || 'text-ink-subtle';

  return (
    <div className={classNames('py-3 sm:px-5 sm:first:pl-0 sm:last:pr-0', className)}>
      <p className="text-[12px] font-medium text-ink-muted">{label}</p>
      <p
        className={classNames(
          'mt-1.5 font-display font-medium tracking-tight text-ink tabular-nums',
          dominant ? 'text-3xl sm:text-[34px] leading-none' : 'text-2xl leading-tight'
        )}
      >
        {value}
      </p>
      {delta && (
        <p className={classNames('mt-1.5 text-[12px] tabular-nums', deltaClass)}>
          {delta}
        </p>
      )}
    </div>
  );
}

export function StatStrip({ children, className = '' }) {
  return (
    <div
      className={classNames(
        'grid grid-cols-1 divide-y divide-rule border-y border-rule py-2 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x',
        className
      )}
    >
      {children}
    </div>
  );
}
