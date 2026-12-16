import React, { useState } from 'react';
import {
  BrainCircuit,
  AlertOctagon,
  FileEdit,
  CheckCircle2,
  BookOpen,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { DEMO_MEMORY_INSIGHTS } from '../data/memoryInsights';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { RiskBadge } from '../components/common/StatusBadge';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

const TABS = [
  { id: 'influence', label: 'How Memory Influenced Decisions', icon: Sparkles },
  { id: 'issues', label: 'Historical Vendor Issues', icon: AlertOctagon },
  { id: 'corrections', label: 'Previous Corrections', icon: FileEdit },
  { id: 'resolutions', label: 'Verified Resolutions', icon: CheckCircle2 },
  { id: 'policies', label: 'Company Policies', icon: BookOpen },
];

export function MemoryInsightsPage() {
  const { resolutionLogs, dataMode } = useAppState();
  const [activeTab, setActiveTab] = useState('influence');
  const stats = DEMO_MEMORY_INSIGHTS.summaryStats;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hindsight Memory Insights"
        subtitle="See how long-term memory retains verified reviewer feedback and shapes future Groq invoice recommendations."
      />

      <DemoDisclaimer
        text={
          dataMode === 'demo'
            ? 'Illustrative Hindsight Observability View: The memories, policy rules, and before/after examples below demonstrate the learning loop using sample data. Live memory queries run on the Python FastAPI backend.'
            : 'Live Mode active: Policy and historical case studies below remain illustrative reference patterns alongside any live exception resolutions submitted in this session.'
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Memories (Demo)
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
            {stats.totalMemories}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Vendor Issues
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
            {stats.vendorIssuesRecorded}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Verified Resolutions
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
            {stats.verifiedResolutions + resolutionLogs.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Active AP Policies
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 tabular-nums">
            {stats.activePolicies}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 shadow-card col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-800">
            Memory-Influenced Rate
          </p>
          <p className="mt-1.5 text-xl font-semibold text-emerald-900 tabular-nums">
            {stats.memoryInfluencedRate}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={classNames(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'influence' && (
        <div className="space-y-4">
          {DEMO_MEMORY_INSIGHTS.influenceExamples.map((ex) => (
            <div
              key={ex.id}
              className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <BrainCircuit className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-semibold text-slate-900 tabular-nums">
                    {ex.invoiceNumber}
                  </span>
                  <span className="text-xs text-slate-500">· {ex.vendor}</span>
                </div>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                  Illustrative Memory Influence Case
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-11 lg:items-center">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 lg:col-span-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Without Hindsight (Stateless Check)
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-800">{ex.withoutMemory}</p>
                </div>

                <div className="flex justify-center lg:col-span-1">
                  <ArrowRight className="h-4 w-4 text-emerald-600" />
                </div>

                <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3.5 lg:col-span-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                    With Hindsight Memory Context
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-emerald-950">{ex.withMemory}</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                <div className="rounded border border-blue-100 bg-blue-50/40 p-3">
                  <p className="font-semibold text-blue-950">Recalled Memory</p>
                  <p className="mt-1 text-blue-900">{ex.recalledMemory}</p>
                </div>
                <div className="rounded border border-slate-200/80 bg-slate-50/70 p-3">
                  <p className="font-semibold text-slate-900">Business Impact</p>
                  <p className="mt-1 text-slate-600">{ex.outcomeImpact}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'issues' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {DEMO_MEMORY_INSIGHTS.vendorIssues.map((iss) => (
            <div
              key={iss.id}
              className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-slate-900">{iss.vendor}</span>
                  <p className="text-[11px] text-slate-500">{iss.category}</p>
                </div>
                <RiskBadge level={iss.severity} />
              </div>
              <p className="mt-3 text-xs text-slate-700">{iss.summary}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span>Invoices: {iss.impactedInvoices.join(', ')}</span>
                <span>
                  {iss.verifiedBy} · {formatDate(iss.recordedAt)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'corrections' && (
        <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3 text-right">Original</th>
                  <th className="px-4 py-3 text-right">Corrected</th>
                  <th className="px-4 py-3">Actual Cause</th>
                  <th className="px-5 py-3">Resolution Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DEMO_MEMORY_INSIGHTS.previousCorrections.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">
                      {c.invoiceNumber}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{c.vendor}</td>
                    <td className="px-4 py-3.5 text-right text-slate-500 line-through tabular-nums">
                      {formatCurrency(c.originalAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-emerald-700 tabular-nums">
                      {formatCurrency(c.correctedAmount)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">{c.actualCause}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.correctionNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'resolutions' && (
        <div className="space-y-4">
          {resolutionLogs.length > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
              <h3 className="text-xs font-semibold text-blue-950">
                Session Reviewer Decisions (Local UI State)
              </h3>
              <p className="mt-0.5 text-[11px] text-blue-800">
                Recorded during this browser session. In Live Mode, these are sent to{' '}
                <code className="font-mono">POST /api/exceptions/{'{id}'}/resolve</code>.
              </p>
              <div className="mt-3 space-y-2">
                {resolutionLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded border border-blue-200 bg-white p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {log.invoiceNumber} · {log.vendorName}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {log.decision} · {log.verification_status}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">
                      <strong>Cause:</strong> {log.actual_cause} — {log.resolution_notes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {DEMO_MEMORY_INSIGHTS.verifiedResolutions.map((res) => (
              <div
                key={res.id}
                className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {res.invoiceNumber}
                    </span>
                    <span className="text-slate-500">· {res.vendor}</span>
                    <span
                      className={classNames(
                        'whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium',
                        res.decision.toLowerCase().includes('reject')
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : res.decision.toLowerCase().includes('correction')
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      )}
                    >
                      {res.decision}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {res.verificationStatus} · {formatDate(res.resolvedAt)}
                  </span>
                </div>
                <p className="mt-2 text-slate-700">
                  <strong>Actual Cause:</strong> {res.actualCause}
                </p>
                <p className="mt-1.5 rounded border border-slate-100 bg-slate-50 px-3 py-2 text-slate-700">
                  <strong>Retained Lesson (Illustrative):</strong> {res.retainedLesson}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'policies' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {DEMO_MEMORY_INSIGHTS.companyPolicies.map((pol) => (
            <div
              key={pol.id}
              className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-900">
                    {pol.code}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">{pol.title}</h3>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {pol.threshold}
                </span>
              </div>
              <p className="mt-2.5 leading-relaxed text-slate-600">{pol.rule}</p>
              <p className="mt-3 text-[11px] text-slate-400">Policy Owner: {pol.owner}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
