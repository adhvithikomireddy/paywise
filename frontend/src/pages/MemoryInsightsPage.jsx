import React, { useState } from 'react';
import { DEMO_MEMORY_INSIGHTS } from '../data/memoryInsights';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Stat, StatStrip } from '../components/common/Stat';
import { DataTable } from '../components/common/DataTable';
import { RiskBadge, StatusBadge } from '../components/common/StatusBadge';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

const TABS = [
  { id: 'influence', label: 'Before & After Cases' },
  { id: 'issues', label: 'Vendor Issues' },
  { id: 'corrections', label: 'Invoice Corrections' },
  { id: 'resolutions', label: 'Verified Resolutions' },
  { id: 'policies', label: 'AP Policies' },
];

export function MemoryInsightsPage() {
  const { resolutionLogs, dataMode } = useAppState();
  const [activeTab, setActiveTab] = useState('influence');
  const stats = DEMO_MEMORY_INSIGHTS.summaryStats;

  const correctionColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      render: (c) => (
        <span className="font-mono font-medium tabular-nums text-ink">
          {c.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'vendor',
      label: 'Vendor',
      render: (c) => <span className="text-ink">{c.vendor}</span>,
    },
    {
      key: 'originalAmount',
      label: 'Original',
      align: 'right',
      render: (c) => (
        <span className="font-mono tabular-nums text-ink-subtle line-through">
          {formatCurrency(c.originalAmount)}
        </span>
      ),
    },
    {
      key: 'correctedAmount',
      label: 'Corrected',
      align: 'right',
      render: (c) => (
        <span className="font-mono font-semibold tabular-nums text-status-approve">
          {formatCurrency(c.correctedAmount)}
        </span>
      ),
    },
    {
      key: 'actualCause',
      label: 'Actual Cause',
      render: (c) => <span className="font-medium text-ink">{c.actualCause}</span>,
    },
    {
      key: 'correctionNote',
      label: 'Resolution Note',
      render: (c) => <span className="text-ink-muted">{c.correctionNote}</span>,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Hindsight Memory"
        subtitle="How verified human decisions accumulate across vendor memory banks and alter subsequent risk scores."
      />

      {dataMode === 'live' && (
        <div className="border-l-2 border-l-status-review bg-status-review-bg/50 px-4 py-3 text-[13px] text-ink">
          <span className="font-semibold text-status-review">Illustrative examples shown: </span>
          <span className="text-ink-muted">
            The backend does not expose a global memory-insights feed yet. Live vendor-specific
            memories are loaded on the Vendors and AI Review pages; session resolutions are counted below.
          </span>
        </div>
      )}

      {/* Ledger Summary Strip */}
      <StatStrip className="lg:grid-cols-5">
        <Stat
          dominant
          label="Memory-influenced rate"
          value={stats.memoryInfluencedRate}
          delta="Of reviewed exceptions"
          deltaTone="approve"
        />
        <Stat label="Total memories" value={stats.totalMemories} />
        <Stat label="Vendor issues" value={stats.vendorIssuesRecorded} />
        <Stat
          label="Verified resolutions"
          value={stats.verifiedResolutions + resolutionLogs.length}
        />
        <Stat label="Active AP policies" value={stats.activePolicies} />
      </StatStrip>

      {/* Editorial Tab Strip */}
      <div className="flex flex-wrap gap-5 border-b border-rule">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={classNames(
                '-mb-px border-b-2 pb-2.5 text-[13px] transition-colors duration-150',
                active
                  ? 'border-accent font-semibold text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Before & After Editorial Feed */}
      {activeTab === 'influence' && (
        <div className="divide-y divide-rule border-b border-rule">
          {DEMO_MEMORY_INSIGHTS.influenceExamples.map((ex) => (
            <article key={ex.id} className="py-6 first:pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-medium tracking-tight text-ink">
                  {ex.vendor} —{' '}
                  <span className="font-mono text-base text-ink-muted">
                    {ex.invoiceNumber}
                  </span>
                </h2>
                <span className="font-mono text-xs font-medium text-accent">
                  {ex.outcomeImpact}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="border-l-2 border-l-rule-strong pl-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">
                    Without Hindsight (Stateless)
                  </p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-muted">
                    {ex.withoutMemory}
                  </p>
                </div>

                <div className="border-l-2 border-l-accent pl-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-accent">
                    With Hindsight Recall
                  </p>
                  <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed text-ink">
                    {ex.withMemory}
                  </p>
                </div>
              </div>

              <p className="mt-4 font-display text-[14px] italic text-ink-muted">
                Source memory: &ldquo;{ex.recalledMemory}&rdquo;
              </p>
            </article>
          ))}
        </div>
      )}

      {/* 2. Vendor Issues Editorial Feed */}
      {activeTab === 'issues' && (
        <div className="divide-y divide-rule border-b border-rule">
          {DEMO_MEMORY_INSIGHTS.vendorIssues.map((iss) => (
            <article key={iss.id} className="py-5 first:pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2 className="font-display text-lg font-medium text-ink">
                    {iss.vendor}
                  </h2>
                  <span className="text-[13px] text-ink-muted">{iss.category}</span>
                </div>
                <RiskBadge level={iss.severity} />
              </div>
              <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-ink">
                {iss.summary}
              </p>
              <p className="mt-2 font-mono text-[11.5px] text-ink-subtle">
                Source invoices: {iss.impactedInvoices.join(', ')} · {iss.verifiedBy} ·{' '}
                {formatDate(iss.recordedAt)}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* 3. Previous Corrections Ledger Table */}
      {activeTab === 'corrections' && (
        <DataTable
          columns={correctionColumns}
          rows={DEMO_MEMORY_INSIGHTS.previousCorrections}
        />
      )}

      {/* 4. Verified Resolutions Feed */}
      {activeTab === 'resolutions' && (
        <div className="space-y-6">
          {resolutionLogs.length > 0 && (
            <div className="border-l-2 border-l-accent bg-paper-warm/70 px-4 py-3.5">
              <h3 className="text-[13px] font-semibold text-ink">
                Session reviewer sign-offs ({resolutionLogs.length})
              </h3>
              <div className="mt-2 divide-y divide-rule">
                {resolutionLogs.map((log) => (
                  <div key={log.id} className="py-2 text-[12.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-medium text-ink">
                        {log.invoiceNumber} · {log.vendorName}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {log.decision} · {log.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-muted">
                      <strong className="text-ink">Cause:</strong> {log.actual_cause} —{' '}
                      {log.resolution_notes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="divide-y divide-rule border-b border-rule">
            {DEMO_MEMORY_INSIGHTS.verifiedResolutions.map((res) => (
              <article key={res.id} className="py-5 first:pt-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[13px] font-semibold text-ink tabular-nums">
                      {res.invoiceNumber}
                    </span>
                    <span className="text-[13.5px] font-medium text-ink">{res.vendor}</span>
                    <StatusBadge
                      status={
                        res.decision.toLowerCase().includes('reject')
                          ? 'HOLD'
                          : res.decision.toLowerCase().includes('correction') ||
                            res.decision.toLowerCase().includes('held')
                          ? 'NEEDS_REVIEW'
                          : 'APPROVED'
                      }
                      label={res.decision}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-ink-subtle">
                    {res.verificationStatus} · {formatDate(res.resolvedAt)}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-ink-muted">
                  <strong className="font-medium text-ink">Actual cause:</strong>{' '}
                  {res.actualCause}
                </p>
                <blockquote className="mt-2 border-l-2 border-l-rule-strong pl-3 font-display text-[14px] italic text-ink">
                  &ldquo;{res.retainedLesson}&rdquo;
                </blockquote>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* 5. AP Policies Editorial Feed */}
      {activeTab === 'policies' && (
        <div className="divide-y divide-rule border-b border-rule">
          {DEMO_MEMORY_INSIGHTS.companyPolicies.map((pol) => (
            <article key={pol.id} className="py-5 first:pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-mono text-xs font-semibold text-accent">
                    {pol.code}
                  </span>
                  <h2 className="font-display text-lg font-medium text-ink">
                    {pol.title}
                  </h2>
                </div>
                <span className="font-mono text-xs text-ink-muted">{pol.threshold}</span>
              </div>
              <p className="mt-1.5 max-w-3xl text-[13.5px] leading-relaxed text-ink-muted">
                {pol.rule}
              </p>
              <p className="mt-2 font-mono text-[11px] text-ink-subtle">
                Owner: {pol.owner}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
