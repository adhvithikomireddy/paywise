import React from 'react';
import { classNames } from '../../utils/formatters';

export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={classNames('animate-pulse rounded-sm bg-paper-warm', className)}
    />
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 py-2" aria-label="Loading records">
      <div className="flex items-center justify-between border-b border-rule-strong pb-2.5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-3.5 w-24" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex h-11 items-center justify-between border-b border-rule py-2"
        >
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      ))}
    </div>
  );
}
