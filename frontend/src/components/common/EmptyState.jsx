import React from 'react';
import { classNames } from '../../utils/formatters';

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={classNames(
        'flex flex-col items-center justify-center border-y border-rule py-12 text-center',
        className
      )}
    >
      {Icon && (
        <Icon className="mb-3 h-5 w-5 text-ink-subtle" strokeWidth={1.5} />
      )}
      <h3 className="font-display text-base font-medium text-ink">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-[13px] text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
