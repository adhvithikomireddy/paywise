import React from 'react';
import {
  Cpu,
  ShieldAlert,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  BrainCircuit,
} from 'lucide-react';
import { RiskBadge } from '../common/StatusBadge';
import { classNames } from '../../utils/formatters';

const REC_META = {
  APPROVE: {
    label: 'APPROVE',
    title: 'Recommended for Approval',
    badgeClass: 'border-emerald-200 bg-emerald-50/90 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  NEEDS_REVIEW: {
    label: 'NEEDS_REVIEW',
    title: 'Manual Finance Review Required',
    badgeClass: 'border-amber-200 bg-amber-50/90 text-amber-950',
    icon: ShieldAlert,
    iconColor: 'text-amber-600',
  },
  HOLD: {
    label: 'HOLD',
    title: 'Payment Hold Recommended',
    badgeClass: 'border-red-200 bg-red-50/90 text-red-950',
    icon: PauseCircle,
    iconColor: 'text-red-600',
  },
};

export function RecommendationCard({ ai, memory, isDemo, onReanalyze, analyzing }) {
  if (!ai) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500 shadow-card">
        No AI recommendation loaded yet. Click Run Agent Analysis to evaluate this invoice.
      </div>
    );
  }

  const recKey = (ai.recommendation || 'NEEDS_REVIEW').toUpperCase();
  const meta = REC_META[recKey] || REC_META.NEEDS_REVIEW;
  const RecIcon = meta.icon;
  const riskScore = Math.min(100, Math.max(0, Number(ai.risk_score) || 0));
  const memoryInfluenced = Boolean(memory?.memory_influenced);

  return (
    <section
      aria-label="AI Recommendation and Reasons"
      className="rounded-lg border border-slate-200/90 bg-white shadow-card"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-700">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">AI Recommendation</h2>
              <span
                className={classNames(
                  'whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                  isDemo
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                )}
              >
                {isDemo ? 'Illustrative Demo Output' : 'Live Groq Output'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {meta.title} · Evaluated with Purchase Order &amp; Hindsight memory
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReanalyze}
          disabled={analyzing}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Sparkles className={`h-3.5 w-3.5 text-blue-600 ${analyzing ? 'animate-spin' : ''}`} />
          {analyzing ? 'Analyzing...' : 'Run Agent Analysis'}
        </button>
      </div>

      <div className="space-y-4 p-5">
        {/* Top Decision KPI Strip: Recommendation + Risk Score & Level + Memory Influence */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* 1. AI Recommendation */}
          <div className={classNames('rounded-md border p-3.5', meta.badgeClass)}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
              AI Recommendation
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <RecIcon className={classNames('h-5 w-5 shrink-0', meta.iconColor)} />
              <span className="font-mono text-base font-bold tracking-tight">{meta.label}</span>
            </div>
            <p className="mt-1 text-[11px] opacity-85">{meta.title}</p>
          </div>

          {/* 2. Risk Score & Risk Level */}
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Risk Score &amp; Level
              </p>
              <RiskBadge level={ai.risk_level} />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{riskScore}</span>
              <span className="text-xs text-slate-500">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                style={{ width: `${riskScore}%` }}
                className={classNames(
                  'h-full rounded-full transition-all',
                  riskScore >= 80
                    ? 'bg-red-600'
                    : riskScore >= 50
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                )}
              />
            </div>
          </div>

          {/* 3. Memory Influence Indicator */}
          <div
            className={classNames(
              'rounded-md border p-3.5',
              memoryInfluenced
                ? 'border-blue-200 bg-blue-50/70 text-blue-950'
                : 'border-slate-200 bg-slate-50/70 text-slate-800'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                Hindsight Influence
              </p>
              <BrainCircuit
                className={classNames(
                  'h-3.5 w-3.5',
                  memoryInfluenced ? 'text-blue-700' : 'text-slate-400'
                )}
              />
            </div>
            <p className="mt-1.5 text-xs font-bold">
              {memoryInfluenced ? 'YES — Memory Influenced' : 'NO — Baseline Clean Match'}
            </p>
            <p className="mt-1 text-[11px] leading-snug opacity-85">
              {memoryInfluenced
                ? 'Prior Hindsight records shaped the risk score & verdict.'
                : 'No adverse history; standard policy baseline applied.'}
            </p>
          </div>
        </div>

        {/* AI Explanation */}
        <div className="rounded-md border border-slate-200/80 bg-slate-50/60 px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Why the AI Recommended {meta.label}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">{ai.explanation}</p>
        </div>

        {/* Reasons for Recommendation + Memory Cited */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Reasons for Recommendation
            </h3>
            <ul className="mt-2 space-y-1.5">
              {(ai.reasons || []).map((reason, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-md border border-slate-200/80 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] font-semibold text-slate-600 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              How Hindsight Memory Contributed
            </h3>
            <ul className="mt-2 space-y-1.5">
              {(ai.memory_used || []).length === 0 ? (
                <li className="rounded-md border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-500">
                  No historical memory items cited for this evaluation.
                </li>
              ) : (
                ai.memory_used.map((mem, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-md border border-blue-200/70 bg-blue-50/50 px-3 py-2 text-xs text-blue-950"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    <span>{mem}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
