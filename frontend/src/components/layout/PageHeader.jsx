import React from 'react';
import { DataSourceBadge } from '../common/DemoBanner';

export function PageHeader({ title, subtitle, actions, showDataBadge = true }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {showDataBadge && <DataSourceBadge />}
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
