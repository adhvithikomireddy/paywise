import React from 'react';
import { ArrowRight, FileCheck2, Info } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { StatusBadge, RiskBadge } from '../common/StatusBadge';

export function ExtractionPreviewCard({ extracted, isSimulated, onSendToReview, onReset }) {
  if (!extracted) return null;

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-50 text-emerald-700">
            <FileCheck2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Extracted Invoice Details Preview
            </h2>
            <p className="text-xs text-slate-500">
              {isSimulated
                ? 'Illustrative preview generated locally (Demo Mode — backend extraction not called)'
                : 'Structured fields returned by Python FastAPI extraction pipeline'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={extracted.status} />
          <RiskBadge level={extracted.riskLevel} score={extracted.riskScore} />
        </div>
      </div>

      {isSimulated && (
        <div className="mx-5 mt-4 flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" />
          <span>
            Demo Mode preview: PDF parsing is performed by your Python FastAPI backend in Live Mode.
            This sample extracted payload lets you test the handoff into the AI Review workspace.
          </span>
        </div>
      )}

      <div className="p-5 space-y-5">
        {/* Header fields */}
        <div className="grid grid-cols-2 gap-4 rounded-md border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
          <div>
            <p className="text-slate-500">Invoice Number</p>
            <p className="mt-1 font-semibold text-slate-900 tabular-nums">
              {extracted.invoiceNumber}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Vendor</p>
            <p className="mt-1 font-semibold text-slate-900">{extracted.vendorName}</p>
          </div>
          <div>
            <p className="text-slate-500">Invoice Date</p>
            <p className="mt-1 font-medium text-slate-800 tabular-nums">
              {formatDate(extracted.invoiceDate)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Due Date</p>
            <p className="mt-1 font-medium text-slate-800 tabular-nums">
              {formatDate(extracted.dueDate)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">PO Reference</p>
            <p className="mt-1 font-mono font-medium text-slate-800">{extracted.poNumber}</p>
          </div>
          <div>
            <p className="text-slate-500">PO Amount</p>
            <p className="mt-1 font-medium text-slate-800 tabular-nums">
              {formatCurrency(extracted.poAmount)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Extracted Subtotal / Tax</p>
            <p className="mt-1 font-medium text-slate-800 tabular-nums">
              {formatCurrency(extracted.subtotal)} / {formatCurrency(extracted.tax)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Total Amount</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatCurrency(extracted.amount)}
            </p>
          </div>
        </div>

        {/* Line items */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Extracted Line Items
          </h3>
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Unit Price</th>
                  <th className="px-4 py-2.5 text-right">Line Total</th>
                  <th className="px-4 py-2.5 text-right">PO Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(extracted.lineItems || []).map((li) => (
                  <tr key={li.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{li.description}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {li.invoiceQty}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {formatCurrency(li.invoiceUnitPrice)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(li.invoiceTotal)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={
                          li.matchStatus === 'MATCHED'
                            ? 'rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700'
                            : 'rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800'
                        }
                      >
                        {li.matchStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onReset}
            className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Upload Another PDF
          </button>
          <button
            type="button"
            onClick={() => onSendToReview(extracted)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
          >
            Analyze in AI Review
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
