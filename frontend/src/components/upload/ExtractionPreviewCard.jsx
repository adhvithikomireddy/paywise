import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { formatCurrency, formatDate, classNames } from '../../utils/formatters';
import { StatusBadge, RiskBadge } from '../common/StatusBadge';
import { Surface } from '../common/Surface';
import { Button } from '../common/Button';

export function ExtractionPreviewCard({
  extracted,
  isSimulated,
  onSendToReview,
  onReset,
}) {
  if (!extracted) return null;

  const fields = [
    {
      label: 'Invoice Number',
      value: extracted.invoiceNumber,
      mono: true,
      confidence: extracted.invoiceNumber ? '99%' : 'Missing',
    },
    {
      label: 'Vendor Name',
      value: extracted.vendorName,
      confidence: extracted.vendorName ? '98%' : 'Missing',
    },
    {
      label: 'Invoice Date',
      value: formatDate(extracted.invoiceDate),
      mono: true,
      confidence: extracted.invoiceDate ? '97%' : 'Missing',
    },
    {
      label: 'Due Date',
      value: formatDate(extracted.dueDate),
      mono: true,
      confidence: extracted.dueDate ? '96%' : 'Missing',
    },
    {
      label: 'PO Reference',
      value: extracted.poNumber || 'None',
      mono: true,
      confidence: extracted.poNumber && extracted.poNumber !== '—' ? '98%' : 'Unlinked',
    },
    {
      label: 'Subtotal / Tax',
      value: `${formatCurrency(extracted.subtotal)} / ${formatCurrency(extracted.tax)}`,
      mono: true,
      confidence: extracted.subtotal !== undefined ? '99%' : '—',
    },
    {
      label: 'Invoice Total',
      value: formatCurrency(extracted.amount, extracted.currency),
      mono: true,
      bold: true,
      confidence: extracted.amount !== undefined ? '99%' : 'Missing',
    },
    {
      label: 'Remittance ACH',
      value: extracted.bankLast4 ? `****${extracted.bankLast4}` : 'Not stated',
      mono: true,
      confidence: extracted.bankLast4 ? '95%' : 'Not found',
    },
  ];

  return (
    <section aria-label="Extraction preview" className="space-y-6 border-t border-rule-strong pt-6">
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
            Extraction Preview
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            {isSimulated
              ? 'Local demo preview — live PDF parsing runs through FastAPI.'
              : 'Structured fields returned by the FastAPI extraction pipeline.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={extracted.status} />
          <RiskBadge level={extracted.riskLevel} score={extracted.riskScore} />
        </div>
      </div>

      {/* Two-Column: Scanned Document Sheet vs Extracted Fields */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Scanned Document Facsimile */}
        <div className="lg:col-span-5">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">
            Scanned Document
          </p>
          <Surface tone="warm" padding="p-5" className="font-mono text-[11.5px] leading-relaxed text-ink">
            <div className="flex items-start justify-between border-b border-rule-strong pb-3">
              <div>
                <p className="font-sans text-xs font-semibold uppercase tracking-[0.06em] text-ink">
                  {extracted.vendorName || 'Supplier Invoice'}
                </p>
                <p className="text-[11px] text-ink-subtle">
                  {extracted.submittedBy || 'billing@vendor.com'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-ink">{extracted.invoiceNumber}</p>
                <p className="text-[11px] text-ink-subtle">{formatDate(extracted.invoiceDate)}</p>
              </div>
            </div>

            <div className="my-3 space-y-1 border-b border-rule pb-3 text-[11px] text-ink-muted">
              <div className="flex justify-between">
                <span>PO REF</span>
                <span className="text-ink">{extracted.poNumber || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span>DUE DATE</span>
                <span className="text-ink">{formatDate(extracted.dueDate)}</span>
              </div>
              <div className="flex justify-between">
                <span>TERMS</span>
                <span className="text-ink">{extracted.paymentTerms || 'Net 30'}</span>
              </div>
            </div>

            <div className="space-y-1.5 border-b border-rule pb-3">
              {(extracted.lineItems || []).map((li) => (
                <div key={li.id} className="flex justify-between gap-2 text-[11px]">
                  <span className="truncate text-ink">{li.description}</span>
                  <span className="shrink-0 tabular-nums text-ink">
                    {formatCurrency(li.invoiceTotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-baseline justify-between font-semibold text-ink">
              <span>TOTAL DUE</span>
              <span className="text-sm tabular-nums">
                {formatCurrency(extracted.amount, extracted.currency)}
              </span>
            </div>
          </Surface>
        </div>

        {/* Right: Extracted Fields with Confidence Marks */}
        <div className="lg:col-span-7">
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-subtle">
            Extracted Fields &amp; Confidence
          </p>
          <div className="divide-y divide-rule border-y border-rule">
            {fields.map((f) => {
              const highConf = f.confidence.endsWith('%');
              return (
                <div
                  key={f.label}
                  className="flex items-center justify-between gap-4 py-2.5 text-[13px]"
                >
                  <span className="text-ink-muted">{f.label}</span>
                  <div className="flex items-center gap-4">
                    <span
                      className={classNames(
                        f.mono && 'font-mono tabular-nums',
                        f.bold ? 'font-semibold text-ink' : 'font-medium text-ink'
                      )}
                    >
                      {f.value || '—'}
                    </span>
                    <span
                      className={classNames(
                        'inline-flex w-20 items-center justify-end gap-1 font-mono text-[11px] tabular-nums',
                        highConf ? 'text-status-approve' : 'text-status-review'
                      )}
                    >
                      {highConf && <Check className="h-3 w-3" strokeWidth={1.5} />}
                      {f.confidence}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Extracted Line Items Table */}
      <div>
        <h3 className="mb-2 text-[12px] font-medium text-ink-muted">
          Extracted line items ({(extracted.lineItems || []).length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="border-b border-rule-strong text-[12px] font-medium text-ink-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Unit Price</th>
                <th className="px-3 py-2 text-right font-medium">Line Total</th>
                <th className="py-2 pl-3 text-right font-medium">PO Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {(extracted.lineItems || []).map((li) => (
                <tr key={li.id} className="h-11">
                  <td className="py-2 pr-3 font-medium text-ink">{li.description}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted">
                    {li.invoiceQty}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted">
                    {formatCurrency(li.invoiceUnitPrice)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-ink">
                    {formatCurrency(li.invoiceTotal)}
                  </td>
                  <td className="py-2 pl-3 text-right">
                    <StatusBadge status={li.matchStatus} variant="bar" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
        <Button variant="secondary" onClick={onReset}>
          Upload Another PDF
        </Button>
        <Button variant="primary" onClick={() => onSendToReview(extracted)}>
          Analyze in AI Review
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Button>
      </div>
    </section>
  );
}
