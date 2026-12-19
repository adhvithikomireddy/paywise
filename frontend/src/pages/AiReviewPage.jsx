import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { Button } from '../components/common/Button';
import { Skeleton, TableSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';
import { PoComparisonTable } from '../components/review/PoComparisonTable';
import { RecommendationCard } from '../components/review/RecommendationCard';
import { HindsightMemoryPanel } from '../components/review/HindsightMemoryPanel';
import { ReviewerDecisionModal } from '../components/review/ReviewerDecisionModal';
import {
  analyzeInvoiceWithAgent,
  fetchInvoices,
  fetchInvoiceById,
  fetchExceptionById,
  normalizeAgentResponse,
} from '../services/paywiseApi';
import { formatCurrency, formatDate, formatDateTime, classNames } from '../utils/formatters';

export function AiReviewPage() {
  const { invoiceId } = useParams();
  const navigate = useNavigate();
  const {
    invoices,
    reviews,
    setReviews,
    dataMode,
    setDataMode,
    submitReviewerResolution,
    showToast,
  } = useAppState();

  const [liveQueue, setLiveQueue] = useState([]);
  const [liveInvoice, setLiveInvoice] = useState(null);
  const [liveException, setLiveException] = useState(null);
  const [liveAnalysis, setLiveAnalysis] = useState(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDecision, setModalDecision] = useState('approved');

  const queueList = dataMode === 'live' ? liveQueue : invoices;

  const selectedQueueInvoice = useMemo(() => {
    if (invoiceId) {
      return queueList.find((i) => String(i.id) === String(invoiceId)) || null;
    }
    return (
      queueList.find((i) => ['NEEDS_REVIEW', 'HOLD'].includes(i.status)) ||
      queueList[0] ||
      null
    );
  }, [invoiceId, queueList]);

  const targetInvoiceId = invoiceId || selectedQueueInvoice?.id || null;

  const loadLiveContext = async () => {
    setLoadingLive(true);
    setLiveError(null);
    try {
      const listRes = await fetchInvoices('live');
      setLiveQueue(listRes.items);

      const resolvedId = invoiceId || listRes.items[0]?.id;
      if (resolvedId) {
        const invRes = await fetchInvoiceById(resolvedId, 'live');
        setLiveInvoice(invRes.item);

        if (invRes.item?.latestAiAnalysis || invRes.item?.recommendation || invRes.item?.ai) {
          setLiveAnalysis(normalizeAgentResponse(invRes.item));
        } else {
          setLiveAnalysis(null);
        }

        if (invRes.item?.exceptionId || invRes.item?.exception_id) {
          const excId = invRes.item.exceptionId || invRes.item.exception_id;
          fetchExceptionById(excId, 'live')
            .then((ex) => setLiveException(ex.item))
            .catch(() => setLiveException(null));
        } else {
          setLiveException(null);
        }
      } else {
        setLiveInvoice(null);
        setLiveAnalysis(null);
      }
    } catch (err) {
      setLiveError(err.message || 'Unable to connect to Python FastAPI backend.');
      setLiveInvoice(null);
      setLiveAnalysis(null);
    } finally {
      setLoadingLive(false);
    }
  };

  useEffect(() => {
    if (dataMode === 'live') {
      loadLiveContext();
    } else {
      setLiveError(null);
      setLiveInvoice(null);
      setLiveException(null);
      setLiveAnalysis(null);
    }
  }, [dataMode, invoiceId]);

  const activeInvoice = useMemo(() => {
    if (dataMode === 'live') {
      if (!liveInvoice) return selectedQueueInvoice;
      return {
        ...liveInvoice,
        exceptionSummary:
          liveInvoice.exceptionSummary || liveException?.summary || liveException?.description,
      };
    }
    return selectedQueueInvoice;
  }, [dataMode, liveInvoice, liveException, selectedQueueInvoice]);

  const currentIdx = useMemo(
    () => queueList.findIndex((i) => String(i.id) === String(activeInvoice?.id)),
    [queueList, activeInvoice?.id]
  );

  const activeReview = useMemo(() => {
    if (dataMode === 'live') {
      return liveAnalysis;
    }
    if (!activeInvoice) return null;
    return (
      reviews[activeInvoice.id] ||
      normalizeAgentResponse({
        isDemo: true,
        recommendation:
          activeInvoice.status === 'HOLD'
            ? 'HOLD'
            : activeInvoice.status === 'APPROVE'
            ? 'APPROVE'
            : 'NEEDS_REVIEW',
        risk_score: activeInvoice.riskScore || 50,
        risk_level: activeInvoice.riskLevel || 'MEDIUM',
        explanation:
          activeInvoice.exceptionSummary ||
          'Illustrative evaluation based on extracted invoice metadata and PO comparison.',
        reasons: [activeInvoice.exceptionCategory || 'Standard AP verification check'],
        memory_used: ['Illustrative Hindsight memory check completed'],
      })
    );
  }, [dataMode, liveAnalysis, activeInvoice, reviews]);

  const handleRunAnalysis = async () => {
    const idToAnalyze = activeInvoice?.id || targetInvoiceId;
    if (!idToAnalyze) return;
    setAnalyzing(true);
    try {
      const res = await analyzeInvoiceWithAgent({ invoice_id: idToAnalyze }, dataMode);
      if (dataMode === 'live') {
        setLiveAnalysis(res.data);
        if (res.data?.ai?.is_fallback) {
          showToast('Analysis completed using deterministic fallback (Groq unavailable).', 'info');
        } else if (res.data?.memory?.memory_influenced) {
          showToast('Live Groq + Hindsight analysis completed.', 'success');
        } else {
          showToast('Live Groq analysis completed (no prior Hindsight memories applied).', 'success');
        }
      } else {
        setReviews((prev) => ({
          ...prev,
          [idToAnalyze]: res.data,
        }));
        showToast('Refreshed illustrative demo preview (not live Groq).', 'info');
      }
    } catch (err) {
      showToast(err.message || 'POST /api/agent/analyze failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const openDecisionModal = (decisionValue) => {
    setModalDecision(decisionValue);
    setModalOpen(true);
  };

  if (dataMode === 'live' && loadingLive) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Review"
          subtitle="Loading live invoice and Hindsight case file from FastAPI..."
        />
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-7">
            <Skeleton className="h-24 w-full" />
            <TableSkeleton rows={4} />
          </div>
          <div className="space-y-6 xl:col-span-5">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (dataMode === 'live' && liveError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Review"
          subtitle="Live FastAPI backend connection required."
        />
        <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 p-5 text-[13px] text-ink">
          <p className="font-semibold text-status-hold">Live backend error: {liveError}</p>
          <p className="mt-1 text-ink-muted">
            Demo data is never substituted in Live mode. Verify your FastAPI server is running or switch back to Demo mode.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={loadLiveContext}>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Retry Live API
            </Button>
            <Button variant="primary" size="sm" onClick={() => setDataMode('demo')}>
              Switch to Demo Data
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeInvoice) {
    return (
      <div className="space-y-6">
        <PageHeader title="AI Review" subtitle="No invoices available to inspect." />
        <EmptyState
          title="Review queue is empty"
          description="Upload a supplier invoice PDF or switch back to Demo data to explore an active case."
          action={
            <Button variant="primary" onClick={() => navigate('/upload')}>
              Upload Invoice
            </Button>
          }
        />
      </div>
    );
  }

  const bankMismatch =
    activeInvoice.bankLast4 &&
    activeInvoice.expectedBankLast4 &&
    activeInvoice.bankLast4 !== activeInvoice.expectedBankLast4;

  const prevInvoice = currentIdx > 0 ? queueList[currentIdx - 1] : null;
  const nextInvoice =
    currentIdx >= 0 && currentIdx < queueList.length - 1 ? queueList[currentIdx + 1] : null;

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title={`${activeInvoice.invoiceNumber || activeInvoice.id} — ${activeInvoice.vendorName || 'Vendor'}`}
        subtitle="Compare extracted invoice lines against the purchase order, inspect Hindsight case notes, and record sign-off."
        actions={
          <div className="inline-flex items-center rounded-md border border-rule-strong bg-paper-card">
            <button
              type="button"
              disabled={!prevInvoice}
              onClick={() => prevInvoice && navigate(`/review/${prevInvoice.id}`)}
              className="border-r border-rule p-1.5 text-ink-muted transition-colors hover:bg-paper-warm hover:text-ink disabled:opacity-40"
              title="Previous invoice"
              aria-label="Previous invoice"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <select
              id="invoice-switcher"
              aria-label="Active invoice selector"
              value={activeInvoice.id}
              onChange={(e) => navigate(`/review/${e.target.value}`)}
              className="bg-transparent px-3 py-1.5 text-xs font-medium text-ink focus:outline-none"
            >
              {queueList.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber || inv.id} — {inv.vendorName || 'Vendor'} ({inv.status || 'PENDING'})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!nextInvoice}
              onClick={() => nextInvoice && navigate(`/review/${nextInvoice.id}`)}
              className="border-l border-rule p-1.5 text-ink-muted transition-colors hover:bg-paper-warm hover:text-ink disabled:opacity-40"
              title="Next invoice"
              aria-label="Next invoice"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        }
      />

      {/* Recorded Human Resolution Strip if updated */}
      {activeInvoice.lastResolution && (
        <div className="border-l-2 border-l-accent bg-accent-soft/60 px-4 py-3 text-[13px] text-ink">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Sign-off recorded: {activeInvoice.lastResolution.decision.toUpperCase()} ·{' '}
              {activeInvoice.lastResolution.verification_status}
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              {activeInvoice.lastResolution.simulatedOnly
                ? 'Local demo state (not stored in Hindsight)'
                : 'Submitted to FastAPI'}
            </span>
          </div>
          <p className="mt-1 text-ink-muted">
            <strong className="text-ink">Actual cause:</strong> {activeInvoice.lastResolution.actual_cause} —{' '}
            {activeInvoice.lastResolution.resolution_notes}
          </p>
        </div>
      )}

      {/* True 60/40 Split Workspace */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Left ~60% (7 cols): Redlined PO vs Invoice Document + Extracted Metadata */}
        <div className="space-y-8 xl:col-span-7">
          {/* Status + Extracted Metadata Ledger Strip */}
          <section aria-label="Invoice Metadata" className="border-y border-rule py-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge
                  status={activeInvoice.status || activeReview?.ai?.recommendation || 'NEEDS_REVIEW'}
                />
                <RiskBadge
                  level={activeReview?.ai?.risk_level || activeInvoice.riskLevel || 'MEDIUM'}
                  score={activeReview?.ai?.risk_score ?? activeInvoice.riskScore}
                />
              </div>
              {activeInvoice.extractedAt && (
                <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                  Extracted {formatDateTime(activeInvoice.extractedAt)} ·{' '}
                  {activeInvoice.submittedBy || 'vendor portal'}
                </span>
              )}
            </div>

            {bankMismatch && (
              <div className="mb-4 border-l-2 border-l-status-hold bg-status-hold-bg/60 px-3.5 py-2.5 text-[13px] text-ink">
                <span className="font-semibold text-status-hold">
                  Remittance bank mismatch:{' '}
                </span>
                Invoice requests ACH{' '}
                <code className="font-mono font-semibold text-status-hold">
                  ****{activeInvoice.bankLast4}
                </code>
                , whereas verified treasury master record is{' '}
                <code className="font-mono font-semibold text-ink">
                  ****{activeInvoice.expectedBankLast4}
                </code>
                .
              </div>
            )}

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-rule pt-4 text-[13px] sm:grid-cols-3">
              <div>
                <dt className="text-[11.5px] text-ink-subtle">Vendor &amp; Cost Center</dt>
                <dd className="mt-0.5 font-medium text-ink">{activeInvoice.vendorName || '—'}</dd>
                <dd className="font-mono text-[11.5px] text-ink-muted">
                  {activeInvoice.vendorCode || '—'} · {activeInvoice.costCenter || '—'}
                </dd>
              </div>

              <div>
                <dt className="text-[11.5px] text-ink-subtle">Invoice &amp; PO Ref</dt>
                <dd className="mt-0.5 font-mono font-medium text-ink tabular-nums">
                  {activeInvoice.invoiceNumber || activeInvoice.id}
                </dd>
                <dd className="font-mono text-[11.5px] text-ink-muted">
                  PO: {activeInvoice.poNumber || 'None'}
                </dd>
              </div>

              <div>
                <dt className="text-[11.5px] text-ink-subtle">Dates &amp; Terms</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-ink">
                  {formatDate(activeInvoice.invoiceDate)}
                </dd>
                <dd className="text-[12px] tabular-nums text-ink-muted">
                  Due {formatDate(activeInvoice.dueDate)} · {activeInvoice.paymentTerms || '—'}
                </dd>
              </div>

              <div>
                <dt className="text-[11.5px] text-ink-subtle">Subtotal &amp; Tax</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                  {formatCurrency(activeInvoice.subtotal)}
                </dd>
                <dd className="font-mono text-[11.5px] tabular-nums text-ink-muted">
                  Tax {formatCurrency(activeInvoice.tax)} ({activeInvoice.currency || 'USD'})
                </dd>
              </div>

              <div>
                <dt className="text-[11.5px] text-ink-subtle">Extracted Total</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-ink">
                  {formatCurrency(activeInvoice.amount, activeInvoice.currency)}
                </dd>
                <dd className="text-[11.5px] text-ink-muted">
                  {(activeInvoice.lineItems || []).length} line item
                  {(activeInvoice.lineItems || []).length === 1 ? '' : 's'}
                </dd>
              </div>

              <div>
                <dt className="text-[11.5px] text-ink-subtle">Remittance ACH</dt>
                <dd
                  className={classNames(
                    'mt-0.5 font-mono font-semibold',
                    bankMismatch ? 'text-status-hold' : 'text-ink'
                  )}
                >
                  ****{activeInvoice.bankLast4 || '—'}
                </dd>
                <dd className="font-mono text-[11.5px] text-ink-muted">
                  Master ****{activeInvoice.expectedBankLast4 || '—'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Redlined PO vs Invoice Table */}
          <PoComparisonTable invoice={activeInvoice} />
        </div>

        {/* Right ~40% (5 cols): AI Recommendation + Hindsight Margin Notes */}
        <div className="space-y-6 xl:col-span-5">
          <RecommendationCard
            ai={activeReview?.ai}
            memory={activeReview?.memory}
            isDemo={dataMode === 'demo'}
            onReanalyze={handleRunAnalysis}
            analyzing={analyzing}
          />

          <HindsightMemoryPanel memory={activeReview?.memory} isDemo={dataMode === 'demo'} />
        </div>
      </div>

      {/* Sticky Bottom Decision Bar */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-rule-strong bg-paper/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
            <span className="font-mono font-semibold text-ink tabular-nums">
              {activeInvoice.invoiceNumber || activeInvoice.id}
            </span>
            <span className="text-ink-muted">{activeInvoice.vendorName}</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatCurrency(activeInvoice.amount, activeInvoice.currency)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="review"
              onClick={() => openDecisionModal('needs_more_information')}
            >
              Escalate / Request Info
            </Button>
            <Button
              variant="danger"
              onClick={() => openDecisionModal('rejected')}
            >
              Hold &amp; Reject
            </Button>
            <Button
              variant="primary"
              onClick={() => openDecisionModal('approved')}
            >
              Approve Payment
            </Button>
          </div>
        </div>
      </div>

      <ReviewerDecisionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={activeInvoice}
        initialDecision={modalDecision}
        dataMode={dataMode}
        onSubmit={(payload) => submitReviewerResolution(activeInvoice, payload)}
      />
    </div>
  );
}
