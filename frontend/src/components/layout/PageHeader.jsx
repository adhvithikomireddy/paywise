import React from 'react';
import { DataSourceBadge } from '../common/DemoBanner';

export function PageHeader({ title, subtitle, actions, showDataBadge = false }) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-[34px] sm:leading-[1.15]">
            {title}
          </h1>
          {showDataBadge && <DataSourceBadge />}
        </div>
        {subtitle && (
          <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </header>
  );
}
