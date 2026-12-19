import React from 'react';
import { formatCurrency, classNames } from '../../utils/formatters';
import { StatusStamp } from '../common/StatusStamp';

export function PoComparisonTable({ invoice }) {
  const lineItems = invoice?.lineItems || [];
  const poAmount = invoice?.poAmount;
  const totalVariance =
    poAmount !== null && poAmount !== undefined
      ? (Number(invoice.amount) || 0) - Number(poAmount)
      : Number(invoice.amount) || 0;

  const UNMATCHED_STATUSES = new Set(['UNMATCHED', 'UNSUPPORTED_CHARGE', 'EXTRA_LINE_ITEM']);
  const VARIANCE_STATUSES = new Set(['VARIANCE', 'PRICE_VARIANCE', 'QUANTITY_VARIANCE']);

  const varianceCount = lineItems.filter((li) =>
    VARIANCE_STATUSES.has(String(li.matchStatus || '').toUpperCase())
  ).length;
  const unmatchedCount = lineItems.filter((li) =>
    UNMATCHED_STATUSES.has(String(li.matchStatus || '').toUpperCase())
  ).length;
  const hasLineDiscrepancy = varianceCount > 0 || unmatchedCount > 0 || totalVariance !== 0;
  const hasControlException = Boolean(invoice.exceptionSummary) && !hasLineDiscrepancy;

  const variancePct =
    poAmount && Number(poAmount) > 0
      ? ((totalVariance / Number(poAmount)) * 100).toFixed(1)
      : null;

  return (
    <section aria-label="Purchase Order Comparison" className="pt-2">
      {/* Header & Totals Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule-strong pb-3">
        <div>
          <h2 className="font-display text-lg font-medium tracking-tight text-ink">
            PO vs. Invoice Redline
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Line-by-line reconciliation against{' '}
            <span className="font-mono text-xs font-medium text-ink">
              {invoice.poNumber && invoice.poNumber !== '—' ? invoice.poNumber : 'No PO Referenced'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-baseline gap-6 text-[13px] tabular-nums">
          <div>
            <span className="block text-[11px] text-ink-subtle">PO Authorized</span>
            <span
              className={classNames(
                'font-mono text-sm',
                totalVariance !== 0 ? 'text-ink-subtle line-through' : 'font-medium text-ink'
              )}
            >
              {poAmount !== null && poAmount !== undefined ? formatCurrency(poAmount) : 'None'}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-ink-subtle">Invoice Billed</span>
            <span className="font-mono text-sm font-semibold text-ink">
              {formatCurrency(invoice.amount)}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-ink-subtle">Net Variance</span>
            <span
              className={classNames(
                'font-mono text-sm font-semibold',
                totalVariance === 0 ? 'text-status-approve' : 'text-status-hold'
              )}
            >
              {totalVariance > 0
                ? `+${formatCurrency(totalVariance)}`
                : formatCurrency(totalVariance)}
              {variancePct && totalVariance !== 0
                ? ` (${totalVariance > 0 ? '+' : ''}${variancePct}%)`
                : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Discrepancy Annotation */}
      <div className="my-4">
        {hasLineDiscrepancy ? (
          <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 px-3.5 py-2.5 text-[13px] text-ink">
            <span className="font-semibold text-status-hold">
              {varianceCount + unmatchedCount > 0
                ? `${varianceCount + unmatchedCount} line item${
                    varianceCount + unmatchedCount === 1 ? '' : 's'
                  } out of tolerance: `
                : 'Total variance out of tolerance: '}
            </span>
            <span className="text-ink-muted">
              {invoice.exceptionSummary ||
                `Extracted invoice total differs from PO by ${formatCurrency(totalVariance)}.`}
            </span>
          </div>
        ) : hasControlException ? (
          <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 px-3.5 py-2.5 text-[13px] text-ink">
            <span className="font-semibold text-status-hold">
              Control discrepancy (PO amounts match):{' '}
            </span>
            <span className="text-ink-muted">{invoice.exceptionSummary}</span>
          </div>
        ) : (
          <div className="border-l-2 border-l-status-approve bg-status-approve-bg/60 px-3.5 py-2 text-[13px] text-ink">
            <span className="font-semibold text-status-approve">Clean 3-way match: </span>
            <span className="text-ink-muted">
              Quantities, unit prices, and tax match PO-authorized totals.
            </span>
          </div>
        )}
      </div>

      {/* Redlined Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-rule-strong text-[12px] font-medium text-ink-muted">
              <th className="py-2.5 pr-3 font-medium">Line Description</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">PO Value</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Invoice Billed</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Difference</th>
              <th className="whitespace-nowrap py-2.5 pl-3 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {lineItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[13px] text-ink-muted">
                  No extracted line items available for this invoice.
                </td>
              </tr>
            ) : (
              lineItems.map((li) => {
                const normalizedStatus = String(li.matchStatus || '').toUpperCase();
                const isMatched = normalizedStatus === 'MATCHED';
                const isUnmatched = UNMATCHED_STATUSES.has(normalizedStatus);
                const hasDiff = !isMatched || (li.variance && li.variance !== 0);

                return (
                  <tr
                    key={li.id}
                    className={classNames(
                      'transition-colors',
                      isUnmatched
                        ? 'bg-status-hold-bg/35'
                        : !isMatched
                        ? 'bg-status-review-bg/35'
                        : ''
                    )}
                  >
                    <td
                      className={classNames(
                        'py-3 pr-3 align-top',
                        isMatched ? 'text-ink-muted' : 'font-medium text-ink'
                      )}
                    >
                      <div>{li.description}</div>
                      {!isMatched && (
                        <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                          {li.poQty > 0
                            ? `PO: ${li.poQty} × ${formatCurrency(li.poUnitPrice)} -> Inv: ${li.invoiceQty} × ${formatCurrency(li.invoiceUnitPrice)}`
                            : `Uncontracted charge (${li.invoiceQty} × ${formatCurrency(li.invoiceUnitPrice)})`}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-right align-top font-mono tabular-nums">
                      {li.poTotal > 0 ? (
                        <span
                          className={classNames(
                            hasDiff
                              ? 'text-ink-subtle line-through'
                              : 'text-ink-muted'
                          )}
                        >
                          {formatCurrency(li.poTotal)}
                        </span>
                      ) : (
                        <span className="text-ink-subtle line-through">$0.00</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-right align-top font-mono tabular-nums">
                      <span
                        className={classNames(
                          hasDiff ? 'font-semibold text-ink' : 'text-ink-muted'
                        )}
                      >
                        {formatCurrency(li.invoiceTotal)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-right align-top font-mono tabular-nums">
                      {li.variance > 0 ? (
                        <span className="font-semibold text-status-hold">
                          +{formatCurrency(li.variance)}
                        </span>
                      ) : li.variance < 0 ? (
                        <span className="font-semibold text-status-hold">
                          {formatCurrency(li.variance)}
                        </span>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap py-3 pl-3 text-right align-top">
                      <StatusStamp status={li.matchStatus} variant="bar" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
