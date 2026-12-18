import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { classNames, formatDate } from '../../utils/formatters';

function MarginNoteGroup({ title, count, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-rule pt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-1 text-left transition-colors hover:text-ink"
      >
        <span className="text-[12.5px] font-semibold text-ink">{title}</span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ink-subtle">
          <span>{count}</span>
          {open ? (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </span>
      </button>
      {open && <div className="mt-2.5 space-y-3">{children}</div>}
    </div>
  );
}

function MarginNoteItem({ item, idx }) {
  if (typeof item === 'string') {
    return (
      <blockquote
        key={idx}
        className="border-l-2 border-l-rule-strong pl-3 font-display text-[13.5px] italic leading-relaxed text-ink"
      >
        &ldquo;{item}&rdquo;
      </blockquote>
    );
  }

  const title = item.title || item.code || item.invoiceNumber || `Case #${idx + 1}`;
  const body = item.summary || item.note || item.description || item.text || '';
  const metaParts = [
    item.reviewer,
    item.date ? formatDate(item.date) : null,
    item.decision,
  ].filter(Boolean);

  return (
    <article
      key={item.id || idx}
      className="border-l-2 border-l-rule-strong pl-3 text-[12.5px]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium text-ink">{title}</span>
        {item.confidence !== undefined && (
          <span className="font-mono text-[10.5px] tabular-nums text-ink-subtle">
            {Math.round(Number(item.confidence) * 100)}% match
          </span>
        )}
      </div>

      {body && (
        <blockquote className="mt-1 font-display text-[13.5px] italic leading-relaxed text-ink-muted">
          &ldquo;{body}&rdquo;
        </blockquote>
      )}

      {(item.outcome || item.correctedAmount || metaParts.length > 0) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-subtle">
          {metaParts.length > 0 && (
            <span className="font-mono text-[11px]">{metaParts.join(' · ')}</span>
          )}
          {item.outcome && (
            <span className="text-ink">
              Outcome: <span className="font-medium">{item.outcome}</span>
            </span>
          )}
          {item.correctedAmount && (
            <span className="font-mono font-medium text-status-review">
              {item.correctedAmount}
            </span>
          )}
        </div>
      )}
    </article>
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
  const categorizedTotal =
    issues.length + corrections.length + policies.length + decisions.length;
  const totalRecalled = categorizedTotal || uncategorized.length || memoryUsed.length;

  return (
    <aside
      aria-label="Case file and margin notes"
      className="rounded-md border border-rule bg-paper-warm/75 p-5"
    >
      {/* Margin Notes Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.07em] text-ink-subtle">
            Hindsight Case File
          </span>
          <h2 className="mt-0.5 font-display text-xl font-medium tracking-tight text-ink">
            Margin notes
          </h2>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
          {totalRecalled} record{totalRecalled === 1 ? '' : 's'} · {isDemo ? 'Demo' : 'Live'}
        </span>
      </div>

      {/* Influence Lead Note */}
      <div
        className={classNames(
          'mt-3 border-l-2 pl-3 text-[13px] leading-relaxed',
          influenced ? 'border-l-accent text-ink' : 'border-l-rule-strong text-ink-muted'
        )}
      >
        <p className="font-medium text-ink">
          {influenced ? 'Prior vendor outcomes elevated this review' : 'No adverse history recalled'}
        </p>
        <p className="mt-0.5 font-display text-[13.5px] italic text-ink-muted">
          {memory?.influence_summary ||
            'Hindsight checked historical vendor issues, corrections, and payment policies.'}
        </p>
      </div>

      {/* Note Groups */}
      <div className="mt-4 space-y-3">
        {uncategorized.length > 0 && (
          <MarginNoteGroup title="Recalled Memory Records" count={uncategorized.length}>
            {uncategorized.map((item, idx) => (
              <MarginNoteItem key={item.id || idx} item={item} idx={idx} />
            ))}
          </MarginNoteGroup>
        )}

        <MarginNoteGroup title="Prior Vendor Issues" count={issues.length}>
          {issues.length === 0 ? (
            <p className="text-xs text-ink-subtle">No prior disputes on record for this vendor.</p>
          ) : (
            issues.map((item, idx) => (
              <MarginNoteItem key={item.id || idx} item={item} idx={idx} />
            ))
          )}
        </MarginNoteGroup>

        <MarginNoteGroup title="Past Reviewer Decisions" count={decisions.length}>
          {decisions.length === 0 ? (
            <p className="text-xs text-ink-subtle">No prior reviewer sign-offs recorded.</p>
          ) : (
            decisions.map((dec, idx) => (
              <MarginNoteItem key={dec.id || idx} item={dec} idx={idx} />
            ))
          )}
        </MarginNoteGroup>

        <MarginNoteGroup title="Invoice Corrections" count={corrections.length} defaultOpen={corrections.length > 0}>
          {corrections.length === 0 ? (
            <p className="text-xs text-ink-subtle">No historical corrections on file.</p>
          ) : (
            corrections.map((item, idx) => (
              <MarginNoteItem key={item.id || idx} item={item} idx={idx} />
            ))
          )}
        </MarginNoteGroup>

        <MarginNoteGroup title="AP Policy Rules" count={policies.length} defaultOpen={policies.length > 0}>
          {policies.length === 0 ? (
            <p className="text-xs text-ink-subtle">Standard Net AP terms apply.</p>
          ) : (
            policies.map((pol, idx) =>
              typeof pol === 'string' ? (
                <MarginNoteItem key={idx} item={pol} idx={idx} />
              ) : (
                <div
                  key={pol.id || idx}
                  className="border-l-2 border-l-rule-strong pl-3 text-[12.5px]"
                >
                  <div className="flex items-baseline gap-2">
                    {pol.code && (
                      <span className="font-mono text-[11px] font-semibold text-accent">
                        {pol.code}
                      </span>
                    )}
                    <span className="font-medium text-ink">{pol.title || 'Payment Policy'}</span>
                  </div>
                  <p className="mt-0.5 text-ink-muted">{pol.summary || pol.rule || ''}</p>
                </div>
              )
            )
          )}
        </MarginNoteGroup>
      </div>
    </aside>
  );
}
