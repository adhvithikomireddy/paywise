import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Building2,
  CreditCard,
  Clock,
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { fetchVendorHistory } from '../services/paywiseApi';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

export function VendorsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { vendors, invoices, dataMode, showToast } = useAppState();

  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(
    location.state?.vendorId || vendors[0]?.id || null
  );
  const [liveHistory, setLiveHistory] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (location.state?.vendorId) {
      setSelectedId(location.state.vendorId);
    }
  }, [location.state?.vendorId]);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q);
      const matchesRisk = riskFilter === 'ALL' || v.riskTier === riskFilter;
      return matchesSearch && matchesRisk;
    });
  }, [vendors, search, riskFilter]);

  const selectedVendor = useMemo(
    () => vendors.find((v) => v.id === selectedId) || filteredVendors[0] || null,
    [vendors, selectedId, filteredVendors]
  );

  const loadLiveVendorHistory = async (vendorId) => {
    setLoadingHistory(true);
    try {
      const res = await fetchVendorHistory(vendorId, 'live');
      setLiveHistory(res.history);
    } catch (err) {
      setLiveHistory(null);
      showToast(err.message || `Failed to load GET /api/vendors/${vendorId}/history`, 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (dataMode === 'live' && selectedVendor?.id) {
      loadLiveVendorHistory(selectedVendor.id);
    } else {
      setLiveHistory(null);
    }
  }, [dataMode, selectedVendor?.id]);

  const activeVendor = dataMode === 'live' && liveHistory ? { ...selectedVendor, ...liveHistory } : selectedVendor;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendors"
        subtitle="Supplier profiles, YTD spend patterns, invoice history, and Hindsight-logged vendor issues."
        actions={
          dataMode === 'live' &&
          activeVendor && (
            <button
              type="button"
              onClick={() => loadLiveVendorHistory(activeVendor.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              Refresh Vendor History
            </button>
          )
        }
      />

      <DemoDisclaimer />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Directory */}
        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-lg border border-slate-200/90 bg-white p-3 shadow-card space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vendors or categories..."
                className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
            >
              <option value="ALL">All Risk Tiers</option>
              <option value="CRITICAL">Critical Risk</option>
              <option value="HIGH">High Risk</option>
              <option value="MEDIUM">Medium Risk</option>
              <option value="LOW">Low Risk</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-card">
            {filteredVendors.map((v) => {
              const isSelected = activeVendor?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={classNames(
                    'block w-full px-4 py-3.5 text-left transition-colors',
                    isSelected ? 'bg-slate-50 ring-1 ring-inset ring-emerald-600/30' : 'hover:bg-slate-50/70'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{v.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {v.code} · {v.category}
                      </p>
                    </div>
                    <RiskBadge level={v.riskTier} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>YTD: {formatCurrency(v.ytdSpend)}</span>
                    <span>
                      {v.previousIssuesCount} issue{v.previousIssuesCount === 1 ? '' : 's'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Detail Workspace */}
        <div className="space-y-5 lg:col-span-8">
          {activeVendor ? (
            <>
              {/* Profile Header Card */}
              <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-navy-900 text-white">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          {activeVendor.name}
                        </h2>
                        <StatusBadge status={activeVendor.status} />
                        <RiskBadge level={activeVendor.riskTier} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {activeVendor.code} · {activeVendor.category} · {activeVendor.location} ·{' '}
                        {activeVendor.primaryContact}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Payment Pattern Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                    <p className="text-[11px] text-slate-500">YTD Spend</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(activeVendor.ytdSpend)}
                    </p>
                  </div>
                  <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                    <p className="text-[11px] text-slate-500">On-Time Payment</p>
                    <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-slate-900 tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {activeVendor.onTimePaymentRate}%
                    </p>
                  </div>
                  <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                    <p className="text-[11px] text-slate-500">Avg Approval Cycle</p>
                    <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-slate-900 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-blue-600" />
                      {activeVendor.avgApprovalDays} days
                    </p>
                  </div>
                  <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
                    <p className="text-[11px] text-slate-500">Verified ACH / Terms</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-slate-900">
                      <CreditCard className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>****{activeVendor.bankLast4} · {activeVendor.paymentTerms}</span>
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600">
                  <strong className="text-slate-800">Payment &amp; Risk Summary: </strong>
                  {activeVendor.recentNotes}
                </p>
              </div>

              {/* Previous Issues */}
              <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
                <div className="mb-3 flex items-center gap-2">
                  <AlertOctagon className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Previous Issues &amp; Hindsight Records
                  </h3>
                </div>
                {(activeVendor.memoryIssues || []).length === 0 ? (
                  <p className="rounded-md border border-dashed border-slate-200 px-4 py-4 text-xs text-slate-500">
                    No prior vendor issues or disputes recorded for {activeVendor.name}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeVendor.memoryIssues.map((iss, idx) => (
                      <div
                        key={idx}
                        className="rounded-md border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <RiskBadge level={iss.severity} />
                            <span className="font-semibold text-slate-900">{iss.title}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatDate(iss.date)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-slate-600">{iss.resolution}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Vendor Invoice History */}
              <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-card">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">Invoice History</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5">Invoice</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Notes</th>
                        <th className="px-5 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(activeVendor.history || []).map((row) => {
                        const matchedInvoice = invoices.find(
                          (i) => i.invoiceNumber === row.invoiceNumber
                        );
                        return (
                          <tr key={row.invoiceNumber} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-5 py-3 font-semibold text-slate-900 tabular-nums">
                              {row.invoiceNumber}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-500 tabular-nums">
                              {formatDate(row.date)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(row.amount)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <StatusBadge status={row.status} />
                            </td>
                            <td className="px-4 py-3 text-slate-600">{row.note}</td>
                            <td className="whitespace-nowrap px-5 py-3 text-right">
                              {matchedInvoice ? (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/review/${matchedInvoice.id}`)}
                                  className="whitespace-nowrap font-medium text-emerald-700 hover:text-emerald-800"
                                >
                                  Open Review
                                </button>
                              ) : (
                                <span className="text-slate-400">Archived</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
