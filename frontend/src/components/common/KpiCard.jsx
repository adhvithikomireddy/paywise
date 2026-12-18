import React from 'react';
import { Stat } from './Stat';

export function KpiCard({ title, value, subtitle, trend }) {
  const deltaTone = trend
    ? trend.positive
      ? 'approve'
      : 'review'
    : 'neutral';

  return (
    <Stat
      label={title}
      value={value}
      delta={trend ? `${trend.label}${subtitle ? ` · ${subtitle}` : ''}` : subtitle}
      deltaTone={deltaTone}
    />
  );
}
