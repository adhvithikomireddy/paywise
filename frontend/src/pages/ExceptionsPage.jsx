import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { fetchExceptions } from '../services/paywiseApi';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

const STATUS_CHIPS = [
  { key: 'OPEN_ONLY', label: 'Open Queue' },
  { key: 'ALL', label: 'All History' },
  { key: 'OPEN', label: 'Open' },
  { key: 'HOLD', label: 'Hold' },
  { key: 'NEEDS_REVIEW', label: 'Needs Review' },
  { key: 'NEEDS_MORE_INFORMATION', label: 'Needs More Info' },
  { key: 'APPROVED', label: 'Approved / Resolved' },
  { key: 'REJECTED', label: 'Rejected' },
];

const OPEN_STATUSES = ['OPEN', 'UNDER_REVIEW', 'NEEDS_MORE_INFORMATION', 'HOLD', 'NEEDS_REVIEW'];

export function ExceptionsPage() {
  const navigate = useNavigate();
  const { invoices, dataMode, showToast } = useAppState();

  const [liveExceptions, setLiveExceptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('OPEN_ONLY');
  const [vendorFilter, setVendorFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('riskScore');
  const [sortDir, setSortDir] = useState('desc');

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
    const q = search.trim().toLowerCase();
    return baseList
      .filter((item) => {
        const sev = (item.exceptionSeverity || item.riskLevel || 'MEDIUM').toUpperCase();
        const matchesSeverity = severityFilter === 'ALL' || sev === severityFilter;

        const itemStatus = String(item.status || '').toUpperCase();
        const matchesStatus =
          statusFilter === 'ALL'
            ? true
            : statusFilter === 'OPEN_ONLY'
            ? OPEN_STATUSES.includes(itemStatus)
            : statusFilter === 'APPROVED'
            ? ['APPROVED', 'RESOLVED'].includes(itemStatus)
            : itemStatus === statusFilter;

        const matchesVendor = vendorFilter === 'ALL' || item.vendorName === vendorFilter;
        const matchesSearch =
          !q ||
          (item.invoiceNumber || '').toLowerCase().includes(q) ||
          (item.vendorName || '').toLowerCase().includes(q) ||
          (item.exceptionCategory || '').toLowerCase().includes(q) ||
          (item.exceptionSummary || '').toLowerCase().includes(q);
        const dueDate = item.dueDate ? String(item.dueDate).slice(0, 10) : '';
        const matchesFrom = !dateFrom || (dueDate && dueDate >= dateFrom);
        const matchesTo = !dateTo || (dueDate && dueDate <= dateTo);

        return (
          matchesSeverity &&
          matchesStatus &&
          matchesVendor &&
          matchesSearch &&
          matchesFrom &&
          matchesTo
        );
      })
      .sort((a, b) => {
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
    baseList,
    search,
    severityFilter,
    statusFilter,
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
    setSeverityFilter('ALL');
    setStatusFilter('ALL');
    setVendorFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const columns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      sortable: true,
      render: (item) => (
        <div>
          <span className="font-mono font-medium tabular-nums text-ink">
            {item.invoiceNumber}
          </span>
          {item.exceptionId && (
            <span className="ml-2 font-mono text-[11px] text-ink-subtle">
              {item.exceptionId}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor & Finding',
      sortable: true,
      render: (item) => (
        <div className="max-w-md">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-medium text-ink">{item.vendorName}</span>
            {item.exceptionCategory && (
              <span className="font-mono text-[11px] text-ink-subtle">
                {item.exceptionCategory}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-ink-muted">
            {item.exceptionSummary || 'Flagged for manual verification.'}
          </p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      render: (item) => (
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {formatDate(item.dueDate)}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      sortable: true,
      render: (item) => (
        <span className="font-mono font-semibold tabular-nums text-ink">
          {formatCurrency(item.amount, item.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'riskScore',
      label: 'Severity',
      sortable: true,
      render: (item) => {
        const sev = (item.exceptionSeverity || item.riskLevel || 'MEDIUM').toUpperCase();
        return <RiskBadge level={sev} score={item.riskScore} />;
      },
    },
    {
      key: 'action',
      label: '',
      align: 'right',
      render: () => (
        <span className="text-xs font-medium text-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          Review →
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exceptions"
        subtitle="Discrepancies held for PO mismatches, uncontracted fees, duplicate bills, or remittance changes."
        actions={
          dataMode === 'live' && (
            <Button variant="secondary" onClick={loadLiveExceptions}>
              <RefreshCw
                className={classNames('h-3.5 w-3.5', loading && 'animate-spin')}
                strokeWidth={1.5}
              />
              Refresh Queue
            </Button>
          )
        }
      />

      {dataMode === 'live' && error && (
        <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 px-4 py-3 text-[13px] text-ink">
          <span className="font-semibold text-status-hold">Backend error:</span> {error}
        </div>
      )}

      {/* Inline Filter Bar */}
      <section aria-label="Exception filters" className="space-y-3 border-y border-rule py-3.5">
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
              placeholder="Search invoice, vendor, or cause..."
              className="w-full rounded-sm border border-rule bg-paper-card py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Due date from"
              className="rounded-sm border border-rule bg-paper-card px-2 py-1.5 font-mono text-[11.5px] text-ink focus:border-accent focus:outline-none"
            />
            <span className="text-ink-subtle">–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Due date to"
              className="rounded-sm border border-rule bg-paper-card px-2 py-1.5 font-mono text-[11.5px] text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-sm border border-rule bg-paper-card px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="ALL">All severities</option>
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

          {(search || severityFilter !== 'ALL' || statusFilter !== 'OPEN_ONLY' || vendorFilter !== 'ALL' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
            >
              Show all
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          sortBy={sortBy}
          sortDir={sortDir}
          onSort={toggleSort}
          onRowClick={(item) => navigate(`/review/${item.invoiceId || item.id}`)}
          emptyState={
            <EmptyState
              icon={ShieldAlert}
              title="No exceptions match these filters"
              description="Adjust severity, status, or date filters to inspect resolved or open items."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Show all exceptions
                </Button>
              }
            />
          }
          footer={
            <>
              <span>
                {filtered.length} exception{filtered.length === 1 ? '' : 's'} shown
              </span>
              <span className="font-mono tabular-nums">
                Total exposure:{' '}
                <strong className="text-ink">
                  {formatCurrency(filtered.reduce((s, i) => s + (Number(i.amount) || 0), 0))}
                </strong>
              </span>
            </>
          }
        />
      )}
    </div>
  );
}
