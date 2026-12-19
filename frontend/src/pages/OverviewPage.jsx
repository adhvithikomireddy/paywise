import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Stat, StatStrip } from '../components/common/Stat';
import { Button } from '../components/common/Button';
import { SectionHeading } from '../components/common/SectionHeading';
import { DataTable } from '../components/common/DataTable';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { InvoiceActivityChart } from '../components/dashboard/InvoiceActivityChart';
import { StatusDistributionCard } from '../components/dashboard/StatusDistributionCard';
import { AttentionRequiredList } from '../components/dashboard/AttentionRequiredList';
import { RecentAiActivity } from '../components/dashboard/RecentAiActivity';
import { formatCurrency, formatDate } from '../utils/formatters';

export function OverviewPage() {
  const navigate = useNavigate();
  const { invoices, aiActivity, metrics, dataMode } = useAppState();

  const amountAtRisk = useMemo(
    () =>
      invoices
        .filter((i) => ['HOLD', 'NEEDS_REVIEW', 'NEEDS_MORE_INFORMATION'].includes(i.status))
        .reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [invoices]
  );

  const recentColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice',
      render: (inv) => (
        <span className="font-mono font-medium tabular-nums text-ink">
          {inv.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'vendorName',
      label: 'Vendor',
      render: (inv) => <span className="text-ink">{inv.vendorName}</span>,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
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
        <span className="font-mono text-xs text-ink-muted">
          {inv.poNumber || '—'}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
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
      key: 'riskLevel',
      label: 'Risk',
      render: (inv) => <RiskBadge level={inv.riskLevel} score={inv.riskScore} />,
    },
    {
      key: 'action',
      label: '',
      align: 'right',
      render: (inv) => (
        <span className="text-xs font-medium text-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          Inspect →
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-10">
      <PageHeader
        title="Accounts Payable Ledger"
        subtitle="Review flagged vendor invoices, reconcile purchase orders, and release cleared payables."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/upload')}>
              Upload Invoice
            </Button>
            <Button variant="primary" onClick={() => navigate('/review')}>
              Open AI Review
            </Button>
          </>
        }
      />

      {/* Editorial Headline Summary + Ledger Metrics Strip */}
      <section aria-label="Payables summary">
        <p className="mb-4 font-display text-xl leading-snug text-ink sm:text-[22px]">
          {metrics.flaggedInvoices > 0 ? (
            <>
              <span className="font-medium text-status-hold tabular-nums">
                {formatCurrency(amountAtRisk)}
              </span>{' '}
              across {metrics.flaggedInvoices} flagged invoice
              {metrics.flaggedInvoices === 1 ? '' : 's'} is held for finance review before payment release.
            </>
          ) : (
            'All active invoices have cleared deterministic PO checks and Hindsight history.'
          )}
        </p>

        <StatStrip>
          <Stat
            dominant
            label="Amount at risk"
            value={formatCurrency(amountAtRisk)}
            delta={`${metrics.flaggedInvoices} flagged for hold or review`}
            deltaTone={metrics.flaggedInvoices > 0 ? 'hold' : 'approve'}
          />
          <Stat
            label="Pending sign-off"
            value={metrics.pendingApprovals}
            delta="Awaiting controller approval"
          />
          <Stat
            label="Active payables"
            value={formatCurrency(metrics.totalPayables)}
            delta="Excludes rejected duplicates"
          />
          <Stat
            label="Invoices in cycle"
            value={metrics.totalInvoices}
            delta={dataMode === 'live' ? 'Synced from FastAPI backend' : '+12% vs November'}
            deltaTone={dataMode === 'live' ? undefined : 'approve'}
          />
        </StatStrip>
      </section>

      {/* Full-width Minimal Activity Chart directly on Paper */}
      <InvoiceActivityChart isDemo={dataMode !== 'live'} />

      {/* Needs Your Attention (sorted by amount at risk) */}
      <AttentionRequiredList invoices={invoices} />

      {/* Queue Breakdown & Quiet Hindsight Timeline */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StatusDistributionCard invoices={invoices} />
        </div>
        <div className="lg:col-span-7">
          <RecentAiActivity activities={aiActivity} />
        </div>
      </div>

      {/* Recent Submissions Ledger Table */}
      <section aria-label="Recent invoices">
        <SectionHeading
          title="Recent submissions"
          subtitle="Latest vendor PDFs entering the review ledger"
          className="mb-3"
          action={
            <button
              type="button"
              onClick={() => navigate('/invoices')}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:text-accent-hover hover:underline underline-offset-4"
            >
              Full ledger
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          }
        />

        <DataTable
          columns={recentColumns}
          rows={invoices.slice(0, 5)}
          onRowClick={(inv) => navigate(`/review/${inv.id}`)}
        />
      </section>
    </div>
  );
}
