import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  ArrowUpDown,
  Eye,
  ShieldCheck,
  UploadCloud,
  RefreshCw,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { fetchInvoices } from '../services/paywiseApi';
import { formatCurrency, formatDate } from '../utils/formatters';

export function InvoicesPage() {
  const navigate = useNavigate();
  const { invoices, dataMode, showToast } = useAppState();

  const [liveInvoices, setLiveInvoices] = useState([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [vendorFilter, setVendorFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('invoiceDate');
  const [sortDir, setSortDir] = useState('desc');
  const [previewInvoice, setPreviewInvoice] = useState(null);

  const loadLiveInvoices = async () => {
    setLoadingLive(true);
    setLiveError(null);
    try {
      const res = await fetchInvoices('live');
      setLiveInvoices(res.items);
    } catch (err) {
      setLiveError(err.message || 'Unable to connect to GET /api/invoices');
      showToast('Failed to load invoices from FastAPI backend.', 'error');
    } finally {
      setLoadingLive(false);
    }
  };

  useEffect(() => {
    if (dataMode === 'live') {
      loadLiveInvoices();
    }
  }, [dataMode]);

  const activeList = dataMode === 'live' ? liveInvoices : invoices;

  const vendorOptions = useMemo(() => {
    const names = Array.from(new Set(activeList.map((i) => i.vendorName).filter(Boolean)));
    return names.sort();
  }, [activeList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeList.filter((inv) => {
      const matchesSearch =
        !q ||
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.vendorName || '').toLowerCase().includes(q) ||
        (inv.poNumber || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;
      const matchesRisk = riskFilter === 'ALL' || inv.riskLevel === riskFilter;
      const matchesVendor = vendorFilter === 'ALL' || inv.vendorName === vendorFilter;
      return matchesSearch && matchesStatus && matchesRisk && matchesVendor;
    });

    return [...list].sort((a, b) => {
      let av = a[sortBy];
      let bv = b[sortBy];
      if (sortBy === 'amount' || sortBy === 'riskScore') {
        av = Number(av) || 0;
        bv = Number(bv) || 0;
      } else {
        av = String(av || '');
        bv = String(bv || '');
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activeList, search, statusFilter, riskFilter, vendorFilter, sortBy, sortDir]);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setRiskFilter('ALL');
    setVendorFilter('ALL');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices"
        subtitle="Search, filter, and inspect supplier invoices across your Accounts Payable ledger."
        actions={
          <>
            {dataMode === 'live' && (
              <button
                type="button"
                onClick={loadLiveInvoices}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/upload')}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Invoice
            </button>
          </>
        }
      />

      <DemoDisclaimer />

      {dataMode === 'live' && liveError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span className="font-semibold">Backend Connection Error:</span> {liveError}. Ensure
          FastAPI is running or switch to Demo Data in the sidebar.
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by invoice #, vendor, or PO #..."
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEEDS_REVIEW">Needs Review</option>
            <option value="HOLD">Hold</option>
            <option value="APPROVE">AI Recommend Approve</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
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

          {(search || statusFilter !== 'ALL' || riskFilter !== 'ALL' || vendorFilter !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      {loadingLive ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading invoices from GET /api/invoices...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No invoices match your filters"
          description="Try clearing search criteria or upload a new supplier invoice PDF."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="whitespace-nowrap px-4 py-3">Invoice Number</th>
                  <th className="whitespace-nowrap px-3 py-3">Vendor</th>
                  <th className="whitespace-nowrap px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoiceDate')}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-800"
                    >
                      Invoice Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('dueDate')}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-800"
                    >
                      Due Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-800"
                    >
                      Amount
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-3 py-3">PO Number</th>
                  <th className="whitespace-nowrap px-3 py-3">Status</th>
                  <th className="whitespace-nowrap px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('riskScore')}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-800"
                    >
                      Risk Level
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900 tabular-nums">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-medium text-slate-900">{inv.vendorName}</div>
                      <div className="text-[11px] text-slate-400">{inv.department}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-slate-600 tabular-nums">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-slate-600 tabular-nums">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(inv.amount, inv.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-slate-600">
                      {inv.poNumber || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5">
                      <RiskBadge level={inv.riskLevel} score={inv.riskScore} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          className="rounded border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Quick Inspect"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/review/${inv.id}`)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          AI Review
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-2.5 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{filtered.length}</strong> of{' '}
              {activeList.length} invoices
            </span>
            <span className="tabular-nums">
              Filtered total:{' '}
              <strong className="text-slate-900">
                {formatCurrency(filtered.reduce((s, i) => s + (Number(i.amount) || 0), 0))}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Quick Detail Modal */}
      <Modal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={previewInvoice ? `Invoice ${previewInvoice.invoiceNumber}` : ''}
        subtitle={
          previewInvoice
            ? `${previewInvoice.vendorName} · ${previewInvoice.department} · ${previewInvoice.paymentTerms}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {previewInvoice && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Amount</p>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(previewInvoice.amount)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">PO Number</p>
                <p className="mt-0.5 font-mono font-medium text-slate-900">
                  {previewInvoice.poNumber}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={previewInvoice.status} />
                </div>
              </div>
              <div>
                <p className="text-slate-500">Risk</p>
                <div className="mt-0.5">
                  <RiskBadge level={previewInvoice.riskLevel} score={previewInvoice.riskScore} />
                </div>
              </div>
            </div>

            {previewInvoice.exceptionSummary && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
                <span className="font-semibold">Flag Summary: </span>
                {previewInvoice.exceptionSummary}
              </div>
            )}

            <div>
              <h3 className="mb-2 font-semibold text-slate-900">Extracted Line Items</h3>
              <div className="overflow-hidden rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(previewInvoice.lineItems || []).map((li) => (
                      <tr key={li.id}>
                        <td className="px-3 py-2 text-slate-800">{li.description}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {li.invoiceQty}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {formatCurrency(li.invoiceUnitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums text-slate-900">
                          {formatCurrency(li.invoiceTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = previewInvoice.id;
                  setPreviewInvoice(null);
                  navigate(`/review/${id}`);
                }}
                className="rounded-md bg-emerald-600 px-3.5 py-1.5 font-medium text-white hover:bg-emerald-700"
              >
                Open Full AI Review
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
