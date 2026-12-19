import React from 'react';
import { RefreshCw } from 'lucide-react';
import { classNames } from '../../utils/formatters';
import { Surface } from '../common/Surface';
import { Button } from '../common/Button';
import { StatusStamp } from '../common/StatusStamp';

const REC_META = {
  APPROVE: {
    verdict: 'Approve payment',
    stamp: 'APPROVE',
    tone: 'approve',
    barColor: 'bg-status-approve',
  },
  NEEDS_REVIEW: {
    verdict: 'Hold for review',
    stamp: 'NEEDS_REVIEW',
    tone: 'review',
    barColor: 'bg-status-review',
  },
  HOLD: {
    verdict: 'Hold payment',
    stamp: 'HOLD',
    tone: 'hold',
    barColor: 'bg-status-hold',
  },
};

export function RecommendationCard({ ai, memory, isDemo, onReanalyze, analyzing }) {
  if (!ai) {
    return (
      <Surface tone="card" padding="p-6">
        <p className="font-display text-lg font-medium text-ink">No verdict computed yet</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Run the agent to cross-check this invoice against its purchase order and Hindsight memory.
        </p>
        {onReanalyze && (
          <div className="mt-4">
            <Button variant="primary" size="sm" onClick={onReanalyze} disabled={analyzing}>
              <RefreshCw className={classNames('h-3.5 w-3.5', analyzing && 'animate-spin')} strokeWidth={1.5} />
              {analyzing ? 'Evaluating...' : 'Run Agent Analysis'}
            </Button>
          </div>
        )}
      </Surface>
    );
  }

  const recKey = (ai.recommendation || 'NEEDS_REVIEW').toUpperCase();
  const meta = REC_META[recKey] || REC_META.NEEDS_REVIEW;
  const riskScore = Math.min(100, Math.max(0, Number(ai.risk_score) || 0));
  const memoryInfluenced = Boolean(memory?.memory_influenced);

  const barToneClass =
    riskScore >= 70
      ? 'bg-status-hold'
      : riskScore >= 40
      ? 'bg-status-review'
      : 'bg-status-approve';

  const confidenceText = ai.confidence
    ? `${Math.round(Number(ai.confidence) * 100)}% confidence`
    : ai.is_fallback
    ? 'Deterministic fallback'
    : memoryInfluenced
    ? 'High confidence · PO + Hindsight'
    : 'Baseline confidence · PO check';

  return (
    <Surface
      as="section"
      aria-label="AI Recommendation"
      tone="card"
      padding="p-5 sm:p-6"
      className="border-rule-strong"
    >
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <StatusStamp status={meta.stamp} />
          <span className="font-mono text-[11px] text-ink-subtle">
            {isDemo
              ? 'Simulated Groq'
              : ai.is_fallback
              ? 'Deterministic Fallback'
              : 'Live Groq'}
          </span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={onReanalyze}
          disabled={analyzing}
          className="px-2 py-1"
        >
          <RefreshCw
            className={classNames('h-3.5 w-3.5', analyzing && 'animate-spin')}
            strokeWidth={1.5}
          />
          {analyzing ? 'Evaluating...' : 'Re-run'}
        </Button>
      </div>

      {/* Large Serif Verdict */}
      <h2 className="mt-3 font-display text-[28px] font-medium leading-tight tracking-tight text-ink">
        {meta.verdict}
      </h2>

      {/* Horizontal Risk Bar & Confidence Indicator */}
      <div className="mt-4 border-y border-rule py-3.5">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="font-medium text-ink-muted">
            Risk index · <span className="font-mono text-ink">{ai.risk_level || 'MEDIUM'}</span>
          </span>
          <span className="font-mono text-sm font-semibold tabular-nums text-ink">
            {riskScore}
            <span className="text-xs font-normal text-ink-subtle"> / 100</span>
          </span>
        </div>

        <div
          className="mt-2 h-1.5 w-full overflow-hidden bg-paper-warm"
          role="progressbar"
          aria-valuenow={riskScore}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            style={{ width: `${riskScore}%` }}
            className={classNames('h-full transition-all duration-200', barToneClass)}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
          <span>{confidenceText}</span>
          <span
            className={classNames(
              'font-mono text-[11px]',
              memoryInfluenced ? 'font-medium text-accent' : 'text-ink-subtle'
            )}
          >
            {memoryInfluenced ? 'Hindsight recalled' : 'No prior flags'}
          </span>
        </div>
      </div>

      {/* Explanation */}
      <p className="mt-4 text-[13.5px] leading-relaxed text-ink">
        {ai.explanation}
      </p>

      {/* Numbered Reasons */}
      {(ai.reasons || []).length > 0 && (
        <div className="mt-4">
          <h3 className="text-[12px] font-medium text-ink-muted">Supporting findings</h3>
          <ol className="mt-2 space-y-2">
            {ai.reasons.map((reason, idx) => (
              <li
                key={idx}
                className="flex items-baseline gap-3 text-[13px] leading-snug text-ink"
              >
                <span className="w-5 shrink-0 font-mono text-[11px] font-medium tabular-nums text-ink-subtle">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Hindsight citations inside recommendation */}
      {(ai.memory_used || []).length > 0 && (
        <div className="mt-4 border-t border-rule pt-3.5">
          <h3 className="text-[12px] font-medium text-ink-muted">Hindsight citations</h3>
          <ul className="mt-1.5 space-y-1.5">
            {ai.memory_used.map((mem, idx) => (
              <li
                key={idx}
                className="border-l-2 border-l-accent pl-2.5 text-[12.5px] text-ink-muted"
              >
                {mem}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Surface>
  );
}
