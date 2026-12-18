import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Eye, RefreshCw } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { fetchInvoices } from '../services/paywiseApi';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

const STATUS_CHIPS = [
  { key: 'ALL', label: 'All' },
  { key: 'NEEDS_REVIEW', label: 'Needs Review' },
  { key: 'HOLD', label: 'Hold' },
  { key: 'APPROVE', label: 'Approve Rec.' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
];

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
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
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
      const invDate = inv.invoiceDate ? String(inv.invoiceDate).slice(0, 10) : '';
      const matchesFrom = !dateFrom || (invDate && invDate >= dateFrom);
      const matchesTo = !dateTo || (invDate && invDate <= dateTo);
      return (
        matchesSearch &&
        matchesStatus &&
        matchesRisk &&
        matchesVendor &&
        matchesFrom &&
        matchesTo
      );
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
  }, [
    activeList,
    search,
    statusFilter,
    riskFilter,
    vendorFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
  ]);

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
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    search ||
    statusFilter !== 'ALL' ||
    riskFilter !== 'ALL' ||
    vendorFilter !== 'ALL' ||
    dateFrom ||
    dateTo;

  const columns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      sortable: true,
      render: (inv) => (
        <span className="font-mono font-medium tabular-nums text-ink">
          {inv.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor',
      sortable: true,
      render: (inv) => (
        <div>
          <span className="font-medium text-ink">{inv.vendorName}</span>
          {inv.department && (
            <span className="ml-2 text-xs text-ink-subtle">{inv.department}</span>
          )}
        </div>
      ),
    },
    {
      key: 'invoiceDate',
      label: 'Invoice Date',
      sortable: true,
      render: (inv) => (
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {formatDate(inv.invoiceDate)}
        </span>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      render: (inv) => (
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {formatDate(inv.dueDate)}
        </span>
      ),
    },
    {
      key: 'poNumber',
      label: 'PO Ref',
      render: (inv) => (
        <span className="font-mono text-xs text-ink-muted">{inv.poNumber || '—'}</span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      sortable: true,
      render: (inv) => (
        <span className="font-mono font-semibold tabular-nums text-ink">
          {formatCurrency(inv.amount, inv.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: 'riskScore',
      label: 'Risk',
      sortable: true,
      render: (inv) => <RiskBadge level={inv.riskLevel} score={inv.riskScore} />,
    },
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (inv) => (
        <div
          className="inline-flex items-center gap-2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setPreviewInvoice(inv)}
            className="rounded-sm p-1 text-ink-subtle transition-colors hover:bg-paper hover:text-ink"
            title="Quick Inspect"
            aria-label={`Quick inspect ${inv.invoiceNumber}`}
          >
            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/review/${inv.id}`)}
            className="text-xs font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
          >
            Review →
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        subtitle="Filter supplier invoices, inspect extracted line items, and open any item for AI sign-off."
        actions={
          <>
            {dataMode === 'live' && (
              <Button variant="secondary" onClick={loadLiveInvoices}>
                <RefreshCw
                  className={classNames('h-3.5 w-3.5', loadingLive && 'animate-spin')}
                  strokeWidth={1.5}
                />
                Refresh
              </Button>
            )}
            <Button variant="primary" onClick={() => navigate('/upload')}>
              Upload Invoice
            </Button>
          </>
        }
      />

      {dataMode === 'live' && liveError && (
        <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 px-4 py-3 text-[13px] text-ink">
          <span className="font-semibold text-status-hold">Backend connection error:</span>{' '}
          {liveError}. Ensure FastAPI is running or switch to Demo data in the sidebar.
        </div>
      )}

      {/* Inline Filter Bar */}
      <section aria-label="Invoice filters" className="space-y-3 border-y border-rule py-3.5">
        {/* Status Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_CHIPS.map((chip) => {
            const active = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setStatusFilter(chip.key)}
                className={classNames(
                  'rounded-sm px-2.5 py-1 text-xs transition-colors duration-150',
                  active
                    ? 'bg-ink font-medium text-paper'
                    : 'text-ink-muted hover:bg-paper-warm hover:text-ink'
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Search + Date Range + Dropdown Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice #, vendor, PO..."
              className="w-full rounded-sm border border-rule bg-paper-card py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <label htmlFor="inv-from" className="sr-only">
              From date
            </label>
            <input
              id="inv-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Invoice date from"
              className="rounded-sm border border-rule bg-paper-card px-2 py-1.5 font-mono text-[11.5px] text-ink focus:border-accent focus:outline-none"
            />
            <span className="text-ink-subtle">–</span>
            <label htmlFor="inv-to" className="sr-only">
              To date
            </label>
            <input
              id="inv-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Invoice date to"
              className="rounded-sm border border-rule bg-paper-card px-2 py-1.5 font-mono text-[11.5px] text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            aria-label="Filter by risk level"
            className="rounded-sm border border-rule bg-paper-card px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All risks</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            aria-label="Filter by vendor"
            className="rounded-sm border border-rule bg-paper-card px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All vendors</option>
            {vendorOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Ledger Table */}
      {loadingLive ? (
        <TableSkeleton rows={6} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={toggleSort}
          onRowClick={(inv) => navigate(`/review/${inv.id}`)}
          emptyState={
            <EmptyState
              title="No invoices match these filters"
              description="Clear your status, date, or search filters to view the rest of the ledger."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Reset filters
                </Button>
              }
            />
          }
          footer={
            <>
              <span>
                Showing <strong className="text-ink">{filtered.length}</strong> of{' '}
                {activeList.length} invoices
              </span>
              <span className="font-mono tabular-nums">
                Filtered total:{' '}
                <strong className="text-ink">
                  {formatCurrency(filtered.reduce((s, i) => s + (Number(i.amount) || 0), 0))}
                </strong>
              </span>
            </>
          }
        />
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
          <div className="space-y-5 text-[13px]">
            <dl className="grid grid-cols-2 gap-4 border-y border-rule py-3 sm:grid-cols-4">
              <div>
                <dt className="text-[11.5px] text-ink-subtle">Amount</dt>
                <dd className="mt-0.5 font-mono font-semibold tabular-nums text-ink">
                  {formatCurrency(previewInvoice.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-ink-subtle">PO Number</dt>
                <dd className="mt-0.5 font-mono font-medium text-ink">
                  {previewInvoice.poNumber}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-ink-subtle">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={previewInvoice.status} />
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-ink-subtle">Risk</dt>
                <dd className="mt-1">
                  <RiskBadge level={previewInvoice.riskLevel} score={previewInvoice.riskScore} />
                </dd>
              </div>
            </dl>

            {previewInvoice.exceptionSummary && (
              <div className="border-l-2 border-l-status-review bg-status-review-bg/60 px-3.5 py-2.5 text-xs text-ink">
                <span className="font-semibold text-status-review">Flag summary: </span>
                {previewInvoice.exceptionSummary}
              </div>
            )}

            <div>
              <h3 className="mb-2 text-xs font-semibold text-ink">Extracted Line Items</h3>
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-rule-strong text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Description</th>
                    <th className="px-3 py-2 text-right font-medium">Qty</th>
                    <th className="px-3 py-2 text-right font-medium">Unit</th>
                    <th className="py-2 pl-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {(previewInvoice.lineItems || []).map((li) => (
                    <tr key={li.id}>
                      <td className="py-2 pr-3 text-ink">{li.description}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted">
                        {li.invoiceQty}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-ink-muted">
                        {formatCurrency(li.invoiceUnitPrice)}
                      </td>
                      <td className="py-2 pl-3 text-right font-mono font-medium tabular-nums text-ink">
                        {formatCurrency(li.invoiceTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t border-rule pt-4">
              <Button variant="secondary" onClick={() => setPreviewInvoice(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const id = previewInvoice.id;
                  setPreviewInvoice(null);
                  navigate(`/review/${id}`);
                }}
              >
                Open Full AI Review
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
