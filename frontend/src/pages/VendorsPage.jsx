import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, RefreshCw } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/common/Button';
import { Stat, StatStrip } from '../components/common/Stat';
import { DataTable } from '../components/common/DataTable';
import { SectionHeading } from '../components/common/SectionHeading';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { Skeleton } from '../components/common/Skeleton';
import { fetchVendorHistory } from '../services/paywiseApi';
import { formatCurrency, formatDate, classNames } from '../utils/formatters';

const RISK_CHIPS = [
  { key: 'ALL', label: 'All' },
  { key: 'CRITICAL', label: 'Critical' },
  { key: 'HIGH', label: 'High' },
  { key: 'MEDIUM', label: 'Medium' },
  { key: 'LOW', label: 'Low' },
];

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

  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [historySortBy, setHistorySortBy] = useState('date');
  const [historySortDir, setHistorySortDir] = useState('desc');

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

  const activeVendor =
    dataMode === 'live' && liveHistory ? { ...selectedVendor, ...liveHistory } : selectedVendor;

  const historyRows = useMemo(() => {
    const raw = activeVendor?.history || [];
    return raw
      .filter((row) => {
        const d = row.date ? String(row.date).slice(0, 10) : '';
        const okFrom = !historyDateFrom || (d && d >= historyDateFrom);
        const okTo = !historyDateTo || (d && d <= historyDateTo);
        return okFrom && okTo;
      })
      .sort((a, b) => {
        let av = a[historySortBy];
        let bv = b[historySortBy];
        if (historySortBy === 'amount') {
          av = Number(av) || 0;
          bv = Number(bv) || 0;
        } else {
          av = String(av || '');
          bv = String(bv || '');
        }
        if (av < bv) return historySortDir === 'asc' ? -1 : 1;
        if (av > bv) return historySortDir === 'asc' ? 1 : -1;
        return 0;
      });
  }, [activeVendor, historyDateFrom, historyDateTo, historySortBy, historySortDir]);

  const toggleHistorySort = (field) => {
    if (historySortBy === field) {
      setHistorySortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setHistorySortBy(field);
      setHistorySortDir('desc');
    }
  };

  const historyColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      sortable: true,
      render: (row) => (
        <span className="font-mono font-medium tabular-nums text-ink">
          {row.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          {formatDate(row.date)}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono font-semibold tabular-nums text-ink">
          {formatCurrency(row.amount)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'note',
      label: 'Notes',
      render: (row) => <span className="text-ink-muted">{row.note}</span>,
    },
    {
      key: 'action',
      label: '',
      align: 'right',
      render: (row) => {
        const matched = invoices.find((i) => i.invoiceNumber === row.invoiceNumber);
        return matched ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/review/${matched.id}`);
            }}
            className="text-xs font-medium text-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 hover:underline underline-offset-4"
          >
            Review →
          </button>
        ) : (
          <span className="font-mono text-[11px] text-ink-subtle">Archived</span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendors"
        subtitle="Supplier payment patterns, verified bank details, and isolated Hindsight vendor history."
        actions={
          dataMode === 'live' &&
          activeVendor && (
            <Button
              variant="secondary"
              onClick={() => loadLiveVendorHistory(activeVendor.id)}
            >
              <RefreshCw
                className={classNames('h-3.5 w-3.5', loadingHistory && 'animate-spin')}
                strokeWidth={1.5}
              />
              Refresh History
            </Button>
          )
        }
      />

      {/* Inline Directory Filter Bar */}
      <section aria-label="Vendor filters" className="flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {RISK_CHIPS.map((chip) => {
            const active = riskFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setRiskFilter(chip.key)}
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

        <div className="relative min-w-[220px] max-w-xs flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter vendors or categories..."
            className="w-full rounded-sm border border-rule bg-paper-card py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Directory Ledger List */}
        <div className="lg:col-span-4">
          {filteredVendors.length === 0 ? (
            <EmptyState
              title="No matching vendors"
              description="Try clearing the vendor search or risk filter."
            />
          ) : (
            <div className="divide-y divide-rule border-t border-rule">
              {filteredVendors.map((v) => {
                const isSelected = activeVendor?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedId(v.id)}
                    className={classNames(
                      'block w-full border-l-2 py-3.5 pl-3 pr-2 text-left transition-colors duration-150',
                      isSelected
                        ? 'border-l-accent bg-paper-warm/80'
                        : 'border-l-transparent hover:bg-paper-warm/50'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13.5px] font-medium text-ink">{v.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                          {v.code} · {v.category}
                        </p>
                      </div>
                      <RiskBadge level={v.riskTier} />
                    </div>
                    <div className="mt-2 flex items-center justify-between font-mono text-[11.5px] tabular-nums text-ink-muted">
                      <span>YTD {formatCurrency(v.ytdSpend)}</span>
                      <span>
                        {v.previousIssuesCount} issue{v.previousIssuesCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Vendor Dossier */}
        <div className="space-y-8 lg:col-span-8">
          {loadingHistory ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-2/3" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : activeVendor ? (
            <>
              {/* Profile Header + Metrics Strip */}
              <section aria-label="Vendor summary">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-2xl font-medium tracking-tight text-ink">
                        {activeVendor.name}
                      </h2>
                      <StatusBadge status={activeVendor.status} />
                      <RiskBadge level={activeVendor.riskTier} />
                    </div>
                    <p className="mt-1 font-mono text-xs text-ink-muted">
                      {activeVendor.code} · {activeVendor.category} · {activeVendor.location} ·{' '}
                      {activeVendor.primaryContact}
                    </p>
                  </div>
                </div>

                <StatStrip className="mt-4">
                  <Stat
                    dominant
                    label="YTD Spend"
                    value={formatCurrency(activeVendor.ytdSpend)}
                    delta={`${activeVendor.previousIssuesCount} recorded issues`}
                  />
                  <Stat
                    label="On-time payment"
                    value={`${activeVendor.onTimePaymentRate}%`}
                    deltaTone="approve"
                  />
                  <Stat
                    label="Avg approval"
                    value={`${activeVendor.avgApprovalDays} days`}
                  />
                  <Stat
                    label="Verified ACH"
                    value={`****${activeVendor.bankLast4}`}
                    delta={activeVendor.paymentTerms}
                  />
                </StatStrip>

                <p className="mt-4 text-[13.5px] leading-relaxed text-ink-muted">
                  <span className="font-medium text-ink">Risk profile: </span>
                  {activeVendor.recentNotes}
                </p>
              </section>

              {/* Hindsight Recorded Issues */}
              <section aria-label="Previous issues and Hindsight records">
                <SectionHeading
                  title="Hindsight vendor notes"
                  subtitle="Verified past issues recalled automatically during invoice review"
                />

                {(activeVendor.memoryIssues || []).length === 0 ? (
                  <p className="mt-3 border-y border-rule py-5 text-[13px] text-ink-muted">
                    No prior issues or disputes recorded for {activeVendor.name}.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3 border-t border-rule pt-3">
                    {activeVendor.memoryIssues.map((iss, idx) => (
                      <div
                        key={idx}
                        className="border-l-2 border-l-rule-strong pl-3.5 text-[13px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <RiskBadge level={iss.severity} />
                            <span className="font-medium text-ink">{iss.title}</span>
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                            {formatDate(iss.date)}
                          </span>
                        </div>
                        <p className="mt-1 font-display text-[13.5px] italic text-ink-muted">
                          &ldquo;{iss.resolution}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Invoice History Ledger Table */}
              <section aria-label="Vendor invoice history">
                <SectionHeading
                  title="Invoice history"
                  className="mb-3"
                  action={
                    <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <input
                        type="date"
                        value={historyDateFrom}
                        onChange={(e) => setHistoryDateFrom(e.target.value)}
                        aria-label="History from date"
                        className="rounded-sm border border-rule bg-paper-card px-2 py-1 font-mono text-[11px] text-ink focus:border-accent focus:outline-none"
                      />
                      <span className="text-ink-subtle">–</span>
                      <input
                        type="date"
                        value={historyDateTo}
                        onChange={(e) => setHistoryDateTo(e.target.value)}
                        aria-label="History to date"
                        className="rounded-sm border border-rule bg-paper-card px-2 py-1 font-mono text-[11px] text-ink focus:border-accent focus:outline-none"
                      />
                    </div>
                  }
                />

                <DataTable
                  columns={historyColumns}
                  rows={historyRows}
                  rowKey={(r) => r.invoiceNumber}
                  sortBy={historySortBy}
                  sortDir={historySortDir}
                  onSort={toggleHistorySort}
                  onRowClick={(row) => {
                    const matched = invoices.find((i) => i.invoiceNumber === row.invoiceNumber);
                    if (matched) navigate(`/review/${matched.id}`);
                  }}
                  emptyState={
                    <EmptyState
                      title="No invoices in this date range"
                      description="Clear the date filter to see full vendor billing history."
                    />
                  }
                />
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
