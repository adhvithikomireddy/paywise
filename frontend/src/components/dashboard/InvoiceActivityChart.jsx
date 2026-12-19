import React, { useState } from 'react';
import { DEMO_ACTIVITY_SERIES } from '../../data/dashboard';
import { formatCompactCurrency } from '../../utils/formatters';
import { SectionHeading } from '../common/SectionHeading';

export function InvoiceActivityChart({ isDemo = true }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const series = DEMO_ACTIVITY_SERIES;
  const maxTotal = Math.max(...series.map((d) => d.approved + d.flagged), 1);

  const width = 820;
  const height = 210;
  const padLeft = 28;
  const padRight = 28;
  const padTop = 28;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = series.map((d, idx) => {
    const total = d.approved + d.flagged;
    const x =
      series.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (series.length - 1)) * plotW;
    const yTotal = padTop + plotH - (total / maxTotal) * plotH;
    const yFlagged = padTop + plotH - (d.flagged / maxTotal) * plotH;
    return { ...d, total, x, yTotal, yFlagged };
  });

  const totalPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yTotal.toFixed(1)}`)
    .join(' ');
  const flaggedPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yFlagged.toFixed(1)}`)
    .join(' ');

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <section aria-label="Invoice processing activity" className="py-2">
      <SectionHeading
        title="Monthly invoice flow"
        subtitle={
          isDemo
            ? 'Cleared volume vs. exceptions caught over the last six cycles'
            : 'Illustrative six-cycle trend (no live time-series endpoint exposed by backend)'
        }
        action={
          <div className="min-h-[20px] font-mono text-[12px] tabular-nums text-ink-muted">
            {hovered ? (
              <span>
                {hovered.period} · {hovered.approved} cleared ·{' '}
                <span className="text-status-review">{hovered.flagged} flagged</span> ·{' '}
                {formatCompactCurrency(hovered.totalPayables)}
              </span>
            ) : (
              <span>Dec volume {formatCompactCurrency(179350)} · 16.0% avg exception rate</span>
            )}
          </div>
        }
      />

      <div className="mt-4 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full min-w-[540px]"
          role="img"
          aria-label="Six-month line chart of total processed and flagged invoices"
        >
          {/* Baseline hairline */}
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="var(--color-rule-strong)"
            strokeWidth="1"
          />
          {/* Subtle midpoint reference line */}
          <line
            x1={padLeft}
            y1={padTop + plotH / 2}
            x2={width - padRight}
            y2={padTop + plotH / 2}
            stroke="var(--color-rule)"
            strokeWidth="1"
            strokeDasharray="2 4"
          />

          {/* Vertical hover guide */}
          {hovered && (
            <line
              x1={hovered.x}
              y1={padTop}
              x2={hovered.x}
              y2={padTop + plotH}
              stroke="var(--color-rule-strong)"
              strokeWidth="1"
            />
          )}

          {/* Thin lines: Total cleared+processed in ink-green, Flagged in ochre */}
          <path
            d={totalPath}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="1.75"
          />
          <path
            d={flaggedPath}
            fill="none"
            stroke="var(--color-status-review)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />

          {/* Direct labels on last point (no legend box) */}
          {points.length > 0 && (
            <>
              <text
                x={points[points.length - 1].x - 6}
                y={points[points.length - 1].yTotal - 10}
                textAnchor="end"
                className="fill-accent font-mono text-[10.5px] font-medium"
              >
                Total ({points[points.length - 1].total})
              </text>
              <text
                x={points[points.length - 1].x - 6}
                y={points[points.length - 1].yFlagged - 9}
                textAnchor="end"
                className="fill-status-review font-mono text-[10.5px] font-medium"
              >
                Flagged ({points[points.length - 1].flagged})
              </text>
            </>
          )}

          {/* Points & interactive hit columns */}
          {points.map((p, idx) => {
            const active = hoveredIdx === idx;
            return (
              <g
                key={p.period}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={p.x - 36}
                  y={0}
                  width={72}
                  height={height}
                  fill="transparent"
                />
                <circle
                  cx={p.x}
                  cy={p.yTotal}
                  r={active ? 4 : 2.75}
                  fill="var(--color-paper)"
                  stroke="var(--color-accent)"
                  strokeWidth="1.75"
                />
                <circle
                  cx={p.x}
                  cy={p.yFlagged}
                  r={active ? 3.5 : 2.5}
                  fill="var(--color-paper)"
                  stroke="var(--color-status-review)"
                  strokeWidth="1.5"
                />

                {/* Direct numeric values on hover or every point quietly */}
                <text
                  x={p.x}
                  y={p.yTotal - 9}
                  textAnchor="middle"
                  className={
                    active
                      ? 'fill-ink font-mono text-[10.5px] font-semibold'
                      : idx < points.length - 1
                      ? 'fill-ink-subtle font-mono text-[10px]'
                      : 'hidden'
                  }
                >
                  {p.total}
                </text>

                <text
                  x={p.x}
                  y={height - 12}
                  textAnchor="middle"
                  className={
                    active
                      ? 'fill-ink font-sans text-[11.5px] font-semibold'
                      : 'fill-ink-muted font-sans text-[11px]'
                  }
                >
                  {p.period}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
