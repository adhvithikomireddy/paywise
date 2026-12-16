import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Filter, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { fetchExceptions } from '../services/paywiseApi';
import { formatCurrency, formatDate } from '../utils/formatters';

export function ExceptionsPage() {
  const navigate = useNavigate();
  const { invoices, dataMode, showToast } = useAppState();

  const [liveExceptions, setLiveExceptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('OPEN_ONLY');
  const [vendorFilter, setVendorFilter] = useState('ALL');

  const loadLiveExceptions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchExceptions('live');
      setLiveExceptions(res.items);
    } catch (err) {
      setError(err.message || 'Unable to load GET /api/exceptions');
      showToast('Failed to load exceptions from FastAPI backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dataMode === 'live') {
      loadLiveExceptions();
    }
  }, [dataMode]);

  const baseList = useMemo(() => {
    if (dataMode === 'live') return liveExceptions;
    return invoices.filter(
      (inv) =>
        inv.exceptionId ||
        ['HOLD', 'NEEDS_REVIEW', 'REJECTED'].includes(inv.status) ||
        inv.lastResolution
    );
  }, [dataMode, liveExceptions, invoices]);

  const vendorOptions = useMemo(
    () => Array.from(new Set(baseList.map((i) => i.vendorName).filter(Boolean))).sort(),
    [baseList]
  );

  const filtered = useMemo(() => {
    return baseList
      .filter((item) => {
        const sev = (item.exceptionSeverity || item.riskLevel || 'MEDIUM').toUpperCase();
        const matchesSeverity = severityFilter === 'ALL' || sev === severityFilter;

        const matchesStatus =
          statusFilter === 'ALL'
            ? true
            : statusFilter === 'OPEN_ONLY'
            ? ['HOLD', 'NEEDS_REVIEW'].includes(item.status)
            : item.status === statusFilter;

        const matchesVendor = vendorFilter === 'ALL' || item.vendorName === vendorFilter;
        return matchesSeverity && matchesStatus && matchesVendor;
      })
      .sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0));
  }, [baseList, severityFilter, statusFilter, vendorFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exceptions"
        subtitle="Invoices requiring manual finance review due to PO variances, duplicate risk, bank changes, or policy rules."
        actions={
          dataMode === 'live' && (
            <button
              type="button"
              onClick={loadLiveExceptions}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>
          )
        }
      />

      <DemoDisclaimer />

      {dataMode === 'live' && error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span className="font-semibold">Backend Error:</span> {error}
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Exception Filters:
          </span>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="OPEN_ONLY">Open Exceptions (Hold / Needs Review)</option>
            <option value="ALL">All Exception History</option>
            <option value="HOLD">Hold Only</option>
            <option value="NEEDS_REVIEW">Needs Review Only</option>
            <option value="APPROVED">Resolved · Approved</option>
            <option value="REJECTED">Resolved · Rejected</option>
          </select>

          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="ALL">All Vendors</option>
            {vendorOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          {filtered.length} exception{filtered.length === 1 ? '' : 's'} shown
        </span>
      </div>

      {/* Exceptions List */}
      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading exceptions from GET /api/exceptions...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No exceptions match the selected filters"
          description="Adjust severity, status, or vendor filters to inspect resolved or open items."
          action={
            <button
              type="button"
              onClick={() => {
                setSeverityFilter('ALL');
                setStatusFilter('ALL');
                setVendorFilter('ALL');
              }}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Show all exceptions
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const severity = (item.exceptionSeverity || item.riskLevel || 'MEDIUM').toUpperCase();
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200/90 bg-white p-5 shadow-card transition-colors hover:border-slate-300 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                      <AlertTriangle
                        className={`h-4 w-4 ${
                          severity === 'CRITICAL'
                            ? 'text-red-600'
                            : severity === 'HIGH'
                            ? 'text-orange-600'
                            : 'text-amber-500'
                        }`}
                      />
                      {item.invoiceNumber}
                    </span>
                    <span className="text-xs font-medium text-slate-600">· {item.vendorName}</span>
                    <StatusBadge status={item.status} />
                    <RiskBadge level={severity} score={item.riskScore} />
                    {item.exceptionCategory && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {item.exceptionCategory}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">
                    {item.exceptionSummary || 'Flagged for manual verification.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 tabular-nums">
                    <span>PO: {item.poNumber || 'None'}</span>
                    <span>Due: {formatDate(item.dueDate)}</span>
                    <span>Department: {item.department}</span>
                    {item.exceptionId && <span className="font-mono">ID: {item.exceptionId}</span>}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-[11px] text-slate-500">Invoice Total</p>
                    <p className="text-base font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(item.amount, item.currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/review/${item.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
                  >
                    Open AI Review
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
