import React from 'react';
import { classNames } from '../../utils/formatters';

const TONES = {
  card: 'bg-paper-card border border-rule',
  warm: 'bg-paper-warm/70 border border-rule',
  paper: 'bg-paper border border-rule',
  accent: 'bg-accent-soft/60 border border-accent-border',
};

export function Surface({
  as: Component = 'div',
  tone = 'card',
  padding = 'p-5',
  className = '',
  children,
  ...props
}) {
  return (
    <Component
      className={classNames(
        'rounded-md',
        TONES[tone] || TONES.card,
        padding,
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
