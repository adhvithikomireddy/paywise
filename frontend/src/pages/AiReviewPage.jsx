import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Building2,
  CreditCard,
  Calendar,
  FileText,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Hash,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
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

  // Keep Live Mode strictly isolated from Demo Mode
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

        // If the backend embeds AI fields directly on the invoice record, normalize without inventing
        if (invRes.item?.recommendation || invRes.item?.ai) {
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
        showToast('Live Groq + Hindsight analysis completed.', 'success');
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
      <div className="space-y-5">
        <PageHeader
          title="AI Review Workspace"
          subtitle="Loading live invoice and Hindsight context from FastAPI backend..."
        />
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Fetching GET /api/invoices and GET /api/invoices/{'{id}'}...
        </div>
      </div>
    );
  }

  if (dataMode === 'live' && liveError) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="AI Review Workspace"
          subtitle="Live FastAPI backend connection required."
        />
        <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-xs text-red-900 space-y-3">
          <p className="font-semibold">Live Backend Error: {liveError}</p>
          <p>
            No demo data is substituted in Live Mode. Verify your FastAPI server is running or switch back to Demo Mode.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadLiveContext}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 font-medium text-red-800 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Live API
            </button>
            <button
              type="button"
              onClick={() => setDataMode('demo')}
              className="rounded-md bg-navy-900 px-3 py-1.5 font-medium text-white hover:bg-navy-800"
            >
              Switch to Demo Data
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeInvoice) {
    return (
      <div className="space-y-5">
        <PageHeader title="AI Review Workspace" subtitle="No invoices available to review." />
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
    <div className="space-y-5">
      <PageHeader
        title="AI Review Workspace"
        subtitle="Verify extracted invoice details, PO discrepancies, Groq recommendation, and Hindsight memory context before signing off."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-md border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                disabled={!prevInvoice}
                onClick={() => prevInvoice && navigate(`/review/${prevInvoice.id}`)}
                className="border-r border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                title="Previous invoice"
                aria-label="Previous invoice"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                id="invoice-switcher"
                aria-label="Active invoice selector"
                value={activeInvoice.id}
                onChange={(e) => navigate(`/review/${e.target.value}`)}
                className="bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:outline-none"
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
                className="border-l border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                title="Next invoice"
                aria-label="Next invoice"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
      />

      <DemoDisclaimer
        text={
          dataMode === 'demo'
            ? 'Demo Mode: Groq recommendations and Hindsight memory panels below use illustrative demo data. Reviewer decisions update local UI state only and are not stored in Hindsight.'
            : null
        }
      />

      {/* Sticky Invoice Under Review & Human Review Actions Bar */}
      <section
        aria-label="Invoice Under Review and Human Review Actions"
        className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-card lg:flex-row lg:items-center"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Reviewing
            </span>
            <span className="whitespace-nowrap text-base font-semibold text-slate-900 tabular-nums">
              {activeInvoice.invoiceNumber || activeInvoice.id}
            </span>
            <StatusBadge status={activeInvoice.status || activeReview?.ai?.recommendation || 'NEEDS_REVIEW'} />
            <RiskBadge
              level={activeReview?.ai?.risk_level || activeInvoice.riskLevel || 'MEDIUM'}
              score={activeReview?.ai?.risk_score ?? activeInvoice.riskScore}
            />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{activeInvoice.vendorName || '—'}</span>
            <span>·</span>
            <span className="font-mono">PO: {activeInvoice.poNumber || 'None'}</span>
            <span>·</span>
            <span className="tabular-nums">Due {formatDate(activeInvoice.dueDate)}</span>
            <span>·</span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(activeInvoice.amount, activeInvoice.currency)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-start gap-1.5 lg:items-end">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Human Review Actions
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openDecisionModal('needs_more_information')}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Request More Information
            </button>
            <button
              type="button"
              onClick={() => openDecisionModal('rejected')}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </button>
            <button
              type="button"
              onClick={() => openDecisionModal('approved')}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve
            </button>
          </div>
        </div>
      </section>

      {/* Recorded Human Resolution Banner if updated */}
      {activeInvoice.lastResolution && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Human Review Recorded: {activeInvoice.lastResolution.decision.toUpperCase()} ·{' '}
              {activeInvoice.lastResolution.verification_status}
            </span>
            <span className="text-[11px] text-emerald-800">
              {activeInvoice.lastResolution.simulatedOnly
                ? 'Local Demo State Only (Not persisted to Hindsight)'
                : 'Submitted to Backend API'}
            </span>
          </div>
          <p className="mt-1">
            <strong>Actual Cause:</strong> {activeInvoice.lastResolution.actual_cause} —{' '}
            {activeInvoice.lastResolution.resolution_notes}
          </p>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left / Center Primary Pane (8 cols) */}
        <div className="space-y-5 xl:col-span-8">
          {/* 1. AI Recommendation, Risk Score & Reasons */}
          <RecommendationCard
            ai={activeReview?.ai}
            memory={activeReview?.memory}
            isDemo={dataMode === 'demo'}
            onReanalyze={handleRunAnalysis}
            analyzing={analyzing}
          />

          {/* 2. Invoice Information (Extracted Details) */}
          <section
            aria-label="Invoice Information"
            className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-slate-600" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Invoice Information (Extracted Details)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Structured fields identified from supplier PDF · Sender:{' '}
                    {activeInvoice.submittedBy || 'vendor portal'}
                  </p>
                </div>
              </div>
              {activeInvoice.extractedAt && (
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                  Extracted {formatDateTime(activeInvoice.extractedAt)}
                </span>
              )}
            </div>

            {bankMismatch && (
              <div className="mb-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <span className="font-semibold">Bank Account Mismatch Detected: </span>
                  Extracted remittance account ends in{' '}
                  <code className="font-mono font-bold">****{activeInvoice.bankLast4}</code>, while
                  verified treasury master record is{' '}
                  <code className="font-mono font-bold">****{activeInvoice.expectedBankLast4}</code>.
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Building2 className="h-3.5 w-3.5" />
                  Vendor &amp; Cost Center
                </div>
                <p className="mt-1 font-semibold text-slate-900">
                  {activeInvoice.vendorName || '—'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {activeInvoice.vendorCode || '—'} · {activeInvoice.costCenter || '—'}
                </p>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Hash className="h-3.5 w-3.5" />
                  Invoice &amp; PO Ref
                </div>
                <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                  {activeInvoice.invoiceNumber || activeInvoice.id}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  PO: {activeInvoice.poNumber || 'None'}
                </p>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  Dates &amp; Terms
                </div>
                <p className="mt-1 font-medium text-slate-900 tabular-nums">
                  Inv: {formatDate(activeInvoice.invoiceDate)}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Due: {formatDate(activeInvoice.dueDate)} · {activeInvoice.paymentTerms || '—'}
                </p>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <FileText className="h-3.5 w-3.5" />
                  Extracted Subtotal &amp; Tax
                </div>
                <p className="mt-1 font-medium text-slate-900 tabular-nums">
                  Sub: {formatCurrency(activeInvoice.subtotal)}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Tax: {formatCurrency(activeInvoice.tax)} ({activeInvoice.currency || 'USD'})
                </p>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <FileText className="h-3.5 w-3.5" />
                  Extracted Invoice Total
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(activeInvoice.amount, activeInvoice.currency)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {(activeInvoice.lineItems || []).length} line item
                  {(activeInvoice.lineItems || []).length === 1 ? '' : 's'} extracted
                </p>
              </div>

              <div
                className={classNames(
                  'rounded-md border p-3',
                  bankMismatch
                    ? 'border-red-200 bg-red-50/60'
                    : 'border-slate-100 bg-slate-50/70'
                )}
              >
                <div className="flex items-center gap-1.5 text-slate-500">
                  <CreditCard className="h-3.5 w-3.5" />
                  Extracted Remittance ACH
                </div>
                <p
                  className={classNames(
                    'mt-1 font-mono font-semibold',
                    bankMismatch ? 'text-red-700' : 'text-slate-900'
                  )}
                >
                  ****{activeInvoice.bankLast4 || '—'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Master Record: ****{activeInvoice.expectedBankLast4 || '—'}
                </p>
              </div>
            </div>
          </section>

          {/* 3. Purchase Order Comparison & Discrepancies */}
          <PoComparisonTable invoice={activeInvoice} />
        </div>

        {/* Right Hindsight Memory Panel (4 cols) */}
        <div className="xl:col-span-4">
          <HindsightMemoryPanel memory={activeReview?.memory} isDemo={dataMode === 'demo'} />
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
