import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { StatusStamp } from './StatusStamp';

export function DataSourceBadge() {
  const { dataMode } = useAppState();

  if (dataMode === 'live') {
    return (
      <StatusStamp
        status="ACTIVE"
        tone="approve"
        label="Live FastAPI"
        variant="bar"
      />
    );
  }

  return (
    <StatusStamp
      status="NEEDS_REVIEW"
      tone="neutral"
      label="Demo Data"
      variant="bar"
    />
  );
}

export function DemoStrip() {
  const { dataMode, setDataMode } = useAppState();
  const [dismissed, setDismissed] = useState(false);

  if (dataMode === 'live' || dismissed) return null;

  return (
    <div className="border-b border-rule bg-paper-warm/90 px-4 py-1.5 text-xs text-ink-muted sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
        <p className="truncate">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink">
            Demo mode
          </span>
          <span className="mx-2 text-rule-strong">—</span>
          <span>
            Showing sample AP invoices, simulated Groq verdicts, and illustrative Hindsight notes.
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setDataMode('live')}
            className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
          >
            Switch to live API
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-sm p-0.5 text-ink-subtle transition-colors hover:bg-paper hover:text-ink"
            aria-label="Dismiss demo notice"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DemoDisclaimer() {
  // Replaced by the single dismissible DemoStrip under the top bar in AppShell.
  return null;
}
