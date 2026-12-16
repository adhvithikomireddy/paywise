import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, HelpCircle, Database } from 'lucide-react';
import { Modal } from '../common/Modal';
import { classNames } from '../../utils/formatters';

const DECISION_OPTIONS = [
  {
    value: 'approved',
    label: 'Approved',
    description: 'Release invoice for payment schedule',
    icon: CheckCircle2,
    activeClass: 'border-emerald-600 bg-emerald-50 text-emerald-900',
  },
  {
    value: 'rejected',
    label: 'Rejected',
    description: 'Block payment & notify vendor',
    icon: XCircle,
    activeClass: 'border-red-600 bg-red-50 text-red-900',
  },
  {
    value: 'needs_more_information',
    label: 'Needs More Info',
    description: 'Hold pending vendor or internal clarification',
    icon: HelpCircle,
    activeClass: 'border-amber-600 bg-amber-50 text-amber-900',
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
      if (invoice?.exceptionCategory?.toLowerCase().includes('additional charge') || invoice?.vendorId === 'vnd-cloudmatrix') {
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
      title={`Resolve ${invoice.invoiceNumber}`}
      subtitle={`${invoice.vendorName} · Prepared for POST /api/exceptions/${exceptionId}/resolve`}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Honest Demo vs Live Disclaimer */}
        <div
          className={classNames(
            'flex items-start gap-2 rounded-md border px-3 py-2.5',
            dataMode === 'live'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          )}
        >
          <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {dataMode === 'live'
              ? `Live Mode: This resolution will be posted to POST /api/exceptions/${exceptionId}/resolve for Hindsight memory retention.`
              : 'Demo Mode: Submitting updates local browser UI state only. It is NOT stored in Hindsight or processed by Groq until connected to the FastAPI backend.'}
          </span>
        </div>

        {/* 1. Reviewer Decision */}
        <div>
          <label className="mb-1.5 block font-semibold text-slate-800">
            Reviewer Decision <span className="text-red-600">*</span>
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DECISION_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = decision === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDecision(opt.value)}
                  className={classNames(
                    'flex flex-col items-start rounded-md border p-3 text-left transition-colors',
                    active
                      ? opt.activeClass
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  )}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </div>
                  <span className="mt-1 text-[11px] opacity-80">{opt.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Actual Cause & 3. Verification Status */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-semibold text-slate-800">
              Actual Cause <span className="text-red-600">*</span>
            </label>
            <select
              value={actualCause}
              onChange={(e) => setActualCause(e.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              {ACTUAL_CAUSE_OPTIONS.map((cause) => (
                <option key={cause} value={cause}>
                  {cause}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-800">
              Verification Status <span className="text-red-600">*</span>
            </label>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              {VERIFICATION_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4. Resolution Notes */}
        <div>
          <label className="mb-1 block font-semibold text-slate-800">
            Resolution Notes (Retained as Feedback Context) <span className="text-red-600">*</span>
          </label>
          <textarea
            rows={3}
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            placeholder="Document what was verified (e.g., confirmed Tier 2 fuel rate with Logistics Lead, requested credit memo for $1,750 detention fee)..."
            className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
          />
        </div>

        {/* Payload Preview */}
        <details className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <summary className="cursor-pointer font-medium text-slate-600">
            Inspect API Payload (<code className="font-mono">POST /api/exceptions/{exceptionId}/resolve</code>)
          </summary>
          <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words font-mono text-[11px] text-slate-700">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-emerald-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting
              ? 'Submitting...'
              : dataMode === 'live'
              ? 'Submit Resolution'
              : 'Record Demo Decision'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
