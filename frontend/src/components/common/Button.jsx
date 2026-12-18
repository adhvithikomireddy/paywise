import React from 'react';
import { classNames } from '../../utils/formatters';

const VARIANTS = {
  primary:
    'bg-accent text-paper-card border border-accent hover:bg-accent-hover disabled:opacity-50',
  secondary:
    'bg-paper-card text-ink border border-rule-strong hover:bg-paper-warm disabled:opacity-50',
  ghost:
    'bg-transparent text-ink-muted border border-transparent hover:bg-paper-warm hover:text-ink disabled:opacity-50',
  danger:
    'bg-paper-card text-status-hold border border-status-hold-border hover:bg-status-hold-bg disabled:opacity-50',
  review:
    'bg-status-review-bg text-status-review border border-status-review-border hover:bg-paper-warm disabled:opacity-50',
};

const SIZES = {
  sm: 'px-2.5 py-1 text-xs gap-1.5',
  md: 'px-3.5 py-1.5 text-[13px] gap-1.5',
  lg: 'px-4 py-2 text-sm gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={classNames(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed',
        VARIANTS[variant] || VARIANTS.secondary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
