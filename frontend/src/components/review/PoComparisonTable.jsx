import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import { formatCurrency, classNames } from '../../utils/formatters';

export function PoComparisonTable({ invoice }) {
  const lineItems = invoice?.lineItems || [];
  const poAmount = invoice?.poAmount;
  const totalVariance =
    poAmount !== null && poAmount !== undefined
      ? (Number(invoice.amount) || 0) - Number(poAmount)
      : Number(invoice.amount) || 0;

  const varianceCount = lineItems.filter((li) => li.matchStatus === 'VARIANCE').length;
  const unmatchedCount = lineItems.filter((li) => li.matchStatus === 'UNMATCHED').length;
  const hasLineDiscrepancy = varianceCount > 0 || unmatchedCount > 0 || totalVariance !== 0;
  const hasControlException = Boolean(invoice.exceptionSummary) && !hasLineDiscrepancy;

  const variancePct =
    poAmount && Number(poAmount) > 0
      ? ((totalVariance / Number(poAmount)) * 100).toFixed(1)
      : null;

  return (
    <section
      aria-label="Purchase Order Comparison"
      className="rounded-lg border border-slate-200/90 bg-white shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Purchase Order Comparison</h2>
          <p className="text-xs text-slate-500">
            Extracted invoice lines reconciled against{' '}
            <span className="font-mono font-medium text-slate-700">
              {invoice.poNumber && invoice.poNumber !== '—' ? invoice.poNumber : 'No PO Referenced'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="text-slate-500">Extracted Inv: </span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(invoice.amount)}
            </span>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="text-slate-500">PO Authorized: </span>
            <span className="font-semibold text-slate-900">
              {poAmount !== null && poAmount !== undefined ? formatCurrency(poAmount) : 'None'}
            </span>
          </div>
          <div
            className={classNames(
              'rounded-md border px-2.5 py-1 font-semibold',
              totalVariance === 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            )}
          >
            Net Variance:{' '}
            {totalVariance > 0
              ? `+${formatCurrency(totalVariance)}`
              : formatCurrency(totalVariance)}
            {variancePct && totalVariance !== 0
              ? ` (${totalVariance > 0 ? '+' : ''}${variancePct}%)`
              : ''}
          </div>
        </div>
      </div>

      {/* Discrepancies Found Callout */}
      <div className="border-b border-slate-100 px-5 py-3">
        {hasLineDiscrepancy ? (
          <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                Discrepancies Found ({varianceCount + unmatchedCount} line item
                {varianceCount + unmatchedCount === 1 ? '' : 's'}):{' '}
              </span>
              <span>
                {invoice.exceptionSummary ||
                  `Extracted invoice total differs from PO by ${formatCurrency(totalVariance)}.`}
              </span>
            </div>
          </div>
        ) : hasControlException ? (
          <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <span className="font-semibold">
                Control Discrepancy Flagged (PO Amounts Match):{' '}
              </span>
              <span>{invoice.exceptionSummary}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>No Discrepancies Found:</strong> Extracted invoice quantities, unit prices, and tax match PO-authorized totals.
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-4 py-2.5">Line Item Description</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">Extracted Invoice</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">Purchase Order</th>
              <th className="whitespace-nowrap px-3 py-2.5 text-right">Variance</th>
              <th className="whitespace-nowrap px-4 py-2.5 text-right">Match</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lineItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                  No extracted line items available for this invoice.
                </td>
              </tr>
            ) : (
              lineItems.map((li) => (
                <tr
                  key={li.id}
                  className={classNames(
                    li.matchStatus === 'UNMATCHED'
                      ? 'bg-red-50/30'
                      : li.matchStatus === 'VARIANCE'
                      ? 'bg-amber-50/30'
                      : ''
                  )}
                >
                  <td className="px-4 py-3 font-medium text-slate-900">{li.description}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    <div className="font-semibold text-slate-900">
                      {formatCurrency(li.invoiceTotal)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {li.invoiceQty} × {formatCurrency(li.invoiceUnitPrice)}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    <div className="font-medium text-slate-700">
                      {li.poTotal > 0 ? formatCurrency(li.poTotal) : '—'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {li.poQty > 0 ? `${li.poQty} × ${formatCurrency(li.poUnitPrice)}` : 'Not on PO'}
                    </div>
                  </td>
                  <td
                    className={classNames(
                      'whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums',
                      li.variance > 0 ? 'text-red-700' : 'text-emerald-700'
                    )}
                  >
                    {li.variance > 0 ? `+${formatCurrency(li.variance)}` : '$0.00'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {li.matchStatus === 'MATCHED' ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Matched
                      </span>
                    ) : li.matchStatus === 'VARIANCE' ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        <AlertTriangle className="h-3 w-3" />
                        Variance
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                        <XCircle className="h-3 w-3" />
                        Unmatched
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
