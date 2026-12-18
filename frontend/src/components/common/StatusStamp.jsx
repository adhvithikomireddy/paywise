import React from 'react';
import { classNames } from '../../utils/formatters';

const TONE_CLASSES = {
  approve: 'border-status-approve-border bg-status-approve-bg text-status-approve',
  review: 'border-status-review-border bg-status-review-bg text-status-review',
  hold: 'border-status-hold-border bg-status-hold-bg text-status-hold',
  neutral: 'border-status-neutral-border bg-status-neutral-bg text-status-neutral',
};

const BAR_CLASSES = {
  approve: 'border-l-status-approve text-status-approve',
  review: 'border-l-status-review text-status-review',
  hold: 'border-l-status-hold text-status-hold',
  neutral: 'border-l-status-neutral text-status-neutral',
};

const STATUS_TONE_MAP = {
  APPROVE: 'approve',
  APPROVED: 'approve',
  VERIFIED: 'approve',
  MATCHED: 'approve',
  ACTIVE: 'approve',
  NEEDS_REVIEW: 'review',
  WATCHLIST: 'review',
  VARIANCE: 'review',
  LOW: 'approve',
  MEDIUM: 'review',
  HIGH: 'hold',
  CRITICAL: 'hold',
  HOLD: 'hold',
  HOLD_ALERT: 'hold',
  UNMATCHED: 'hold',
  REJECTED: 'neutral',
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
  MATCHED: 'Matched',
  VARIANCE: 'Variance',
  UNMATCHED: 'Unmatched',
};

export function StatusStamp({
  status,
  label: customLabel,
  tone: customTone,
  variant = 'stamp',
  className = '',
}) {
  const normalized = (status || 'NEEDS_REVIEW').toUpperCase();
  const tone = customTone || STATUS_TONE_MAP[normalized] || 'neutral';
  const label = customLabel || STATUS_LABELS[normalized] || normalized.replace(/_/g, ' ');

  if (variant === 'bar') {
    return (
      <span
        className={classNames(
          'inline-flex items-center whitespace-nowrap border-l-2 pl-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em]',
          BAR_CLASSES[tone] || BAR_CLASSES.neutral,
          className
        )}
      >
        {label}
      </span>
    );
  }

  return (
    <span
      className={classNames(
        'inline-flex items-center whitespace-nowrap rounded-none border px-1.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.07em]',
        TONE_CLASSES[tone] || TONE_CLASSES.neutral,
        className
      )}
    >
      {label}
    </span>
  );
}
