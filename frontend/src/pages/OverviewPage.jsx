import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Clock,
  AlertTriangle,
  DollarSign,
  UploadCloud,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { KpiCard } from '../components/common/KpiCard';
import { DemoDisclaimer } from '../components/common/DemoBanner';
import { StatusBadge, RiskBadge } from '../components/common/StatusBadge';
import { InvoiceActivityChart } from '../components/dashboard/InvoiceActivityChart';
import { StatusDistributionCard } from '../components/dashboard/StatusDistributionCard';
import { AttentionRequiredList } from '../components/dashboard/AttentionRequiredList';
import { RecentAiActivity } from '../components/dashboard/RecentAiActivity';
import { formatCurrency, formatDate } from '../utils/formatters';

export function OverviewPage() {
  const navigate = useNavigate();
  const { invoices, aiActivity, metrics } = useAppState();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts Payable Overview"
        subtitle="Monitor incoming supplier invoices, Groq risk assessments, and Hindsight-assisted exception resolution."
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/upload')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Invoice
            </button>
            <button
              type="button"
              onClick={() => navigate('/review')}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Open AI Review
            </button>
          </>
        }
      />

      <DemoDisclaimer />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Invoices"
          value={metrics.totalInvoices}
          subtitle="Active ledger cycle"
          icon={FileText}
          tone="blue"
          trend={{ label: '+12% vs Nov', positive: true }}
        />
        <KpiCard
          title="Pending Approvals"
          value={metrics.pendingApprovals}
          subtitle="Awaiting finance sign-off"
          icon={Clock}
          tone="amber"
        />
        <KpiCard
          title="Flagged Invoices"
          value={metrics.flaggedInvoices}
          subtitle="Hold or manual review"
          icon={AlertTriangle}
          tone="red"
          trend={{ label: 'Hindsight active', positive: false }}
        />
        <KpiCard
          title="Total Payables"
          value={formatCurrency(metrics.totalPayables)}
          subtitle="Excludes rejected duplicates"
          icon={DollarSign}
          tone="emerald"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <InvoiceActivityChart />
        </div>
        <div>
          <StatusDistributionCard invoices={invoices} />
        </div>
      </div>

      {/* Attention & AI Activity Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AttentionRequiredList invoices={invoices} />
        <RecentAiActivity activities={aiActivity} />
      </div>

      {/* Recent Invoices Table */}
      <div className="rounded-lg border border-slate-200/90 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Invoices</h2>
            <p className="text-xs text-slate-500">Latest supplier submissions and AI risk status</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
          >
            All invoices
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Invoice</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.slice(0, 5).map((inv) => (
                <tr key={inv.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">{inv.vendorName}</td>
                  <td className="px-4 py-3.5 text-slate-500 tabular-nums">
                    {formatDate(inv.dueDate)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">{inv.poNumber}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(inv.amount)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <RiskBadge level={inv.riskLevel} score={inv.riskScore} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/review/${inv.id}`)}
                      className="font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
