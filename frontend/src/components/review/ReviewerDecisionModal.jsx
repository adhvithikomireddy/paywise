import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { classNames } from '../../utils/formatters';

const DECISION_OPTIONS = [
  {
    value: 'approved',
    label: 'Approve payment',
    description: 'Release invoice to scheduled disbursement',
    activeClass: 'border-status-approve bg-status-approve-bg text-status-approve',
  },
  {
    value: 'rejected',
    label: 'Hold & reject',
    description: 'Block payment and notify vendor',
    activeClass: 'border-status-hold bg-status-hold-bg text-status-hold',
  },
  {
    value: 'needs_more_information',
    label: 'Escalate / request info',
    description: 'Hold pending procurement or vendor proof',
    activeClass: 'border-status-review bg-status-review-bg text-status-review',
  },
];

const ACTUAL_CAUSE_OPTIONS = [
  'PO Price or Quantity Variance',
  'Uncontracted Vendor Surcharge',
  'Duplicate Invoice Submission',
  'Unverified Bank Account Change',
  'Missing Purchase Order / Executive Approval',
  'Approved Contracted Variance / Valid Spend',
  'PDF Extraction Discrepancy',
  'Other',
];

const VERIFICATION_STATUS_OPTIONS = [
  'Verified by Finance',
  'Verified with Procurement / Ops',
  'Pending Vendor Confirmation',
  'Escalated to Controller / Treasury',
];

export function ReviewerDecisionModal({
  open,
  onClose,
  invoice,
  initialDecision = 'approved',
  dataMode,
  onSubmit,
}) {
  const [decision, setDecision] = useState(initialDecision);
  const [actualCause, setActualCause] = useState(ACTUAL_CAUSE_OPTIONS[0]);
  const [verificationStatus, setVerificationStatus] = useState(VERIFICATION_STATUS_OPTIONS[0]);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setDecision(initialDecision);
      setError(null);
      if (
        invoice?.exceptionCategory?.toLowerCase().includes('additional charge') ||
        invoice?.vendorId === 'vnd-cloudmatrix'
      ) {
        setActualCause('Uncontracted Vendor Surcharge');
      } else if (initialDecision === 'rejected') {
        setActualCause('Duplicate Invoice Submission');
      }
      if (initialDecision === 'needs_more_information') {
        setVerificationStatus('Pending Vendor Confirmation');
      } else {
        setVerificationStatus('Verified by Finance');
      }
    }
  }, [open, initialDecision, invoice]);

  if (!invoice) return null;

  const exceptionId = invoice.exceptionId || invoice.id;
  const payload = {
    decision,
    resolution_notes: resolutionNotes.trim(),
    actual_cause: actualCause,
    verification_status: verificationStatus,
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!resolutionNotes.trim()) {
      setError('Please enter resolution notes explaining the verified finding.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(payload);
      setResolutionNotes('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit resolution.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Sign off on ${invoice.invoiceNumber}`}
      subtitle={`${invoice.vendorName} · POST /api/exceptions/${exceptionId}/resolve`}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-[13px]">
        <div
          className={classNames(
            'border-l-2 px-3 py-2 text-xs',
            dataMode === 'live'
              ? 'border-l-accent bg-accent-soft/60 text-ink'
              : 'border-l-rule-strong bg-paper-warm text-ink-muted'
          )}
        >
          {dataMode === 'live'
            ? `Live mode: Decision commits to SQL and retains verified context in Hindsight.`
            : 'Demo mode: Updates browser state only; Hindsight retention runs when connected to FastAPI.'}
        </div>

        <div>
          <label className="mb-2 block font-medium text-ink">
            Reviewer decision <span className="text-status-hold">*</span>
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DECISION_OPTIONS.map((opt) => {
              const active = decision === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDecision(opt.value)}
                  className={classNames(
                    'flex flex-col items-start rounded-md border p-3 text-left transition-colors duration-150',
                    active
                      ? opt.activeClass
                      : 'border-rule bg-paper-card text-ink-muted hover:border-rule-strong hover:text-ink'
                  )}
                >
                  <span className="text-[13px] font-semibold">{opt.label}</span>
                  <span className="mt-0.5 text-[11.5px] opacity-85">{opt.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-ink">
              Actual cause <span className="text-status-hold">*</span>
            </label>
            <select
              value={actualCause}
              onChange={(e) => setActualCause(e.target.value)}
              className="w-full rounded-md border border-rule-strong bg-paper-card px-2.5 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
            >
              {ACTUAL_CAUSE_OPTIONS.map((cause) => (
                <option key={cause} value={cause}>
                  {cause}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-ink">
              Verification status <span className="text-status-hold">*</span>
            </label>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
              className="w-full rounded-md border border-rule-strong bg-paper-card px-2.5 py-2 text-[13px] text-ink focus:border-accent focus:outline-none"
            >
              {VERIFICATION_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block font-medium text-ink">
            Resolution notes (retained in Hindsight) <span className="text-status-hold">*</span>
          </label>
          <textarea
            rows={3}
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            placeholder="Record what was verified (e.g., confirmed Tier 2 fuel rate with Logistics Lead, requested credit memo for $1,750 detention fee)..."
            className="w-full rounded-md border border-rule-strong bg-paper-card px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>

        <details className="border-t border-rule pt-2.5 text-xs">
          <summary className="cursor-pointer font-medium text-ink-muted hover:text-ink">
            Inspect API payload (<code className="font-mono">POST /api/exceptions/{exceptionId}/resolve</code>)
          </summary>
          <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap break-words rounded-sm border border-rule bg-paper p-2.5 font-mono text-[11px] text-ink-muted">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>

        {error && (
          <div className="border-l-2 border-l-status-hold bg-status-hold-bg px-3 py-2 text-xs text-status-hold">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-rule pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? 'Submitting...'
              : dataMode === 'live'
              ? 'Submit Resolution'
              : 'Record Demo Decision'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
