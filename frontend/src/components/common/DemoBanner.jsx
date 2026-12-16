import React from 'react';
import { Database, Server } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

export function DataSourceBadge() {
  const { dataMode } = useAppState();

  if (dataMode === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
        <Server className="h-3.5 w-3.5" />
        Live FastAPI Backend
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
      <Database className="h-3.5 w-3.5" />
      Illustrative Demo Data
    </span>
  );
}

export function DemoDisclaimer({ compact = false, text }) {
  const { dataMode } = useAppState();
  if (dataMode === 'live') return null;

  return (
    <div
      className={
        compact
          ? 'rounded-md border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-xs text-blue-900'
          : 'flex items-start gap-2.5 rounded-lg border border-blue-200/80 bg-blue-50/70 px-4 py-3 text-xs text-blue-900'
      }
    >
      <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" />
      <span>
        {text ||
          'Demo Mode active: Displaying illustrative AP invoices, simulated Groq recommendations, and sample Hindsight memories. Live extraction, Groq analysis, and Hindsight retention run through the Python FastAPI backend in Live Mode.'}
      </span>
    </div>
  );
}
