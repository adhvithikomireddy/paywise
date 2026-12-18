import React from 'react';
import { StatusStamp } from './StatusStamp';
import { classNames } from '../../utils/formatters';

export function StatusBadge({ status, className = '', variant = 'stamp' }) {
  return <StatusStamp status={status} variant={variant} className={className} />;
}

export function RiskBadge({ level, score, className = '' }) {
  const normalized = (level || 'LOW').toUpperCase();
  const label =
    score !== undefined && score !== null ? `${normalized} ${score}` : normalized;

  return (
    <StatusStamp
      status={normalized}
      label={label}
      variant="bar"
      className={classNames('tabular-nums', className)}
    />
  );
}
