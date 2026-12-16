import React, { useState } from 'react';
import {
  BrainCircuit,
  AlertOctagon,
  FileEdit,
  BookOpen,
  History,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { classNames, formatDate } from '../../utils/formatters';

function MemorySection({ title, icon: Icon, count, defaultOpen = true, accentClass, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-md border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50"
      >
        <div className="flex items-center gap-2">
          <Icon className={classNames('h-3.5 w-3.5 shrink-0', accentClass)} />
          <span className="text-xs font-semibold text-slate-900">{title}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
            {count}
          </span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          )}
        </div>
      </button>
      {open && <div className="space-y-2 border-t border-slate-100 p-3">{children}</div>}
    </div>
  );
}

function renderFlexibleItem(item, idx) {
  if (typeof item === 'string') {
    return (
      <div
        key={idx}
        className="rounded border border-slate-100 bg-slate-50/70 p-2.5 text-xs text-slate-700"
      >
        {item}
      </div>
    );
  }
  const title = item.title || item.code || item.invoiceNumber || `Memory #${idx + 1}`;
  const body = item.summary || item.note || item.description || item.text || JSON.stringify(item);
  return (
    <div
      key={item.id || idx}
      className="rounded border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-slate-900">{title}</span>
        {item.date && (
          <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-400 tabular-nums">
            {formatDate(item.date)}
          </span>
        )}
      </div>
      <p className="mt-1 text-slate-600">{body}</p>
      {item.outcome && (
        <p className="mt-1.5 text-[11px] font-medium text-slate-700">Outcome: {item.outcome}</p>
      )}
      {item.correctedAmount && (
        <span className="mt-1.5 inline-block rounded bg-amber-100/70 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
          {item.correctedAmount}
        </span>
      )}
    </div>
  );
}

export function HindsightMemoryPanel({ memory, isDemo }) {
  const relevant = memory?.relevant_memories || {};
  const issues = relevant.previous_vendor_issues || [];
  const corrections = relevant.previous_invoice_corrections || [];
  const policies = relevant.company_payment_policies || [];
  const decisions = relevant.historical_approval_decisions || [];
  const memoryUsed = memory?.memory_used || [];
  const uncategorized = memory?.uncategorized_relevant_memories || [];

  const influenced = Boolean(memory?.memory_influenced);
  const categorizedTotal = issues.length + corrections.length + policies.length + decisions.length;
  const totalRecalled = categorizedTotal || uncategorized.length || memoryUsed.length;

  return (
    <aside
      aria-label="Hindsight Memory"
      className="rounded-lg border border-slate-200/90 bg-white shadow-card"
    >
      {/* Panel Header */}
      <div className="rounded-t-lg border-b border-slate-200 bg-navy-900 px-4 py-3.5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold">Hindsight Memory</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className={classNames(
                'whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                influenced
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-500/40 bg-slate-700/60 text-slate-200'
              )}
            >
              {influenced ? 'Influenced: Yes' : 'Influenced: No'}
            </span>
            <span
              className={classNames(
                'whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                isDemo
                  ? 'border-blue-400/30 bg-blue-500/20 text-blue-200'
                  : 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200'
              )}
            >
              {isDemo ? 'Demo Data' : 'Live'}
            </span>
          </div>
        </div>
        <p className="mt-1 text-xs text-slate-300">
          {totalRecalled} historical record{totalRecalled === 1 ? '' : 's'} recalled across vendor history &amp; policies.
        </p>
      </div>

      <div className="space-y-3.5 p-4">
        {/* Memory Influence Explanation */}
        <div
          className={classNames(
            'rounded-md border p-3 text-xs',
            influenced
              ? 'border-blue-200 bg-blue-50/80 text-blue-950'
              : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
          )}
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2
              className={classNames(
                'h-4 w-4 shrink-0',
                influenced ? 'text-blue-700' : 'text-emerald-700'
              )}
            />
            <span>
              {influenced
                ? 'Memory Influenced Recommendation'
                : 'No Adverse Memory Influence'}
            </span>
          </div>
          <p className="mt-1.5 leading-relaxed opacity-90">
            {memory?.influence_summary ||
              'Hindsight checked historical vendor issues, corrections, and payment policies.'}
          </p>
        </div>

        {/* Memories Used (directly supports backend `memory_used` array) */}
        {memoryUsed.length > 0 && (
          <MemorySection
            title="Memories Used by Agent"
            icon={Layers}
            count={memoryUsed.length}
            accentClass="text-blue-600"
            defaultOpen={true}
          >
            {memoryUsed.map((mem, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded border border-blue-100 bg-blue-50/40 p-2.5 text-xs text-blue-950"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <span>{typeof mem === 'string' ? mem : mem.summary || JSON.stringify(mem)}</span>
              </div>
            ))}
          </MemorySection>
        )}

        {/* Uncategorized `relevant_memories` array fallback for Live Mode */}
        {uncategorized.length > 0 && (
          <MemorySection
            title="Relevant Hindsight Memories"
            icon={BrainCircuit}
            count={uncategorized.length}
            accentClass="text-emerald-600"
            defaultOpen={true}
          >
            {uncategorized.map((item, idx) => renderFlexibleItem(item, idx))}
          </MemorySection>
        )}

        {/* 1. Previous Vendor Issues */}
        <MemorySection
          title="Previous Vendor Issues"
          icon={AlertOctagon}
          count={issues.length}
          accentClass="text-red-600"
          defaultOpen={true}
        >
          {issues.length === 0 ? (
            <p className="text-xs text-slate-500">No prior issues recorded for this vendor.</p>
          ) : (
            issues.map((item, idx) => renderFlexibleItem(item, idx))
          )}
        </MemorySection>

        {/* 2. Previous Invoice Corrections */}
        <MemorySection
          title="Previous Invoice Corrections"
          icon={FileEdit}
          count={corrections.length}
          accentClass="text-amber-600"
          defaultOpen={true}
        >
          {corrections.length === 0 ? (
            <p className="text-xs text-slate-500">No historical invoice corrections on file.</p>
          ) : (
            corrections.map((item, idx) => renderFlexibleItem(item, idx))
          )}
        </MemorySection>

        {/* 3. Company Payment Policies */}
        <MemorySection
          title="Company Payment Policies"
          icon={BookOpen}
          count={policies.length}
          accentClass="text-blue-600"
          defaultOpen={true}
        >
          {policies.length === 0 ? (
            <p className="text-xs text-slate-500">Standard Net AP rules apply.</p>
          ) : (
            policies.map((pol, idx) =>
              typeof pol === 'string' ? (
                renderFlexibleItem(pol, idx)
              ) : (
                <div
                  key={pol.id || idx}
                  className="rounded border border-blue-100 bg-blue-50/40 p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {pol.code && (
                      <span className="whitespace-nowrap rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-800">
                        {pol.code}
                      </span>
                    )}
                    <span className="font-semibold text-slate-900">
                      {pol.title || 'Payment Policy'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{pol.summary || pol.rule || ''}</p>
                </div>
              )
            )
          )}
        </MemorySection>

        {/* 4. Historical Approval Decisions */}
        <MemorySection
          title="Historical Approval Decisions"
          icon={History}
          count={decisions.length}
          accentClass="text-emerald-600"
          defaultOpen={true}
        >
          {decisions.length === 0 ? (
            <p className="text-xs text-slate-500">No prior reviewer decisions recorded.</p>
          ) : (
            decisions.map((dec, idx) =>
              typeof dec === 'string' ? (
                renderFlexibleItem(dec, idx)
              ) : (
                <div
                  key={dec.id || idx}
                  className="rounded border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {dec.invoiceNumber || dec.title || `Decision #${idx + 1}`}
                    </span>
                    {dec.decision && (
                      <span className="whitespace-nowrap rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800">
                        {dec.decision}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-slate-600">{dec.note || dec.summary || ''}</p>
                  {(dec.reviewer || dec.date) && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {dec.reviewer || 'Reviewer'}
                      {dec.date ? ` · ${formatDate(dec.date)}` : ''}
                    </p>
                  )}
                </div>
              )
            )
          )}
        </MemorySection>
      </div>
    </aside>
  );
}
