import React from 'react';
import { classNames } from '../../utils/formatters';

const STATUS_STYLES = {
  APPROVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-blue-50 text-blue-700 border-blue-200',
  NEEDS_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  WATCHLIST: 'bg-amber-50 text-amber-800 border-amber-200',
  HOLD: 'bg-red-50 text-red-700 border-red-200',
  HOLD_ALERT: 'bg-red-50 text-red-700 border-red-200',
  REJECTED: 'bg-slate-100 text-slate-700 border-slate-300',
};

const STATUS_LABELS = {
  APPROVE: 'Approve Rec.',
  APPROVED: 'Approved',
  NEEDS_REVIEW: 'Needs Review',
  HOLD: 'Hold',
  REJECTED: 'Rejected',
  VERIFIED: 'Verified',
  ACTIVE: 'Active',
  WATCHLIST: 'Watchlist',
  HOLD_ALERT: 'Hold Alert',
};

const RISK_STYLES = {
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  HIGH: 'bg-orange-50 text-orange-800 border-orange-200',
  CRITICAL: 'bg-red-50 text-red-700 border-red-200',
};

export function StatusBadge({ status, className = '' }) {
  const normalized = (status || 'NEEDS_REVIEW').toUpperCase();
  const style = STATUS_STYLES[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = STATUS_LABELS[normalized] || normalized.replace(/_/g, ' ');

  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium tracking-tight',
        style,
        className
      )}
    >
      <span
        className={classNames(
          'h-1.5 w-1.5 rounded-full',
          normalized === 'APPROVE' || normalized === 'APPROVED' || normalized === 'VERIFIED'
            ? 'bg-emerald-600'
            : normalized === 'NEEDS_REVIEW' || normalized === 'WATCHLIST'
            ? 'bg-amber-500'
            : normalized === 'HOLD' || normalized === 'HOLD_ALERT'
            ? 'bg-red-600'
            : normalized === 'ACTIVE'
            ? 'bg-blue-600'
            : 'bg-slate-500'
        )}
      />
      {label}
    </span>
  );
}

export function RiskBadge({ level, score, className = '' }) {
  const normalized = (level || 'LOW').toUpperCase();
  const style = RISK_STYLES[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums',
        style,
        className
      )}
    >
      <span>{normalized}</span>
      {score !== undefined && score !== null && (
        <span className="opacity-75">· {score}</span>
      )}
    </span>
  );
}
