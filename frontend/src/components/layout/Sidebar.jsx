import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  UploadCloud,
  ShieldCheck,
  AlertTriangle,
  Building2,
  BrainCircuit,
  Settings,
  HelpCircle,
  X,
} from 'lucide-react';
import { classNames } from '../../utils/formatters';
import { useAppState } from '../../context/AppStateContext';

const PRIMARY_NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/invoices', label: 'Invoices', icon: FileText },
  { to: '/upload', label: 'Upload Invoice', icon: UploadCloud },
  { to: '/review', label: 'AI Review', icon: ShieldCheck, badgeKey: 'review' },
  { to: '/exceptions', label: 'Exceptions', icon: AlertTriangle, badgeKey: 'exceptions' },
  { to: '/vendors', label: 'Vendors', icon: Building2 },
  { to: '/memory-insights', label: 'Memory Insights', icon: BrainCircuit },
];

const SECONDARY_NAV = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help & Reference', icon: HelpCircle },
];

export function Sidebar({ open, onClose }) {
  const { invoices, dataMode, setDataMode } = useAppState();
  const flaggedCount = invoices.filter((i) =>
    ['HOLD', 'NEEDS_REVIEW'].includes(i.status)
  ).length;

  const navContent = (
    <div className="flex h-full flex-col bg-paper text-ink">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-rule px-5">
        <NavLink to="/" onClick={onClose} className="group flex items-baseline gap-2">
          <span className="font-display text-lg font-medium tracking-tight text-ink">
            PayWise
          </span>
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-accent">
            Ledger
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          className="rounded-sm p-1 text-ink-subtle transition-colors hover:bg-paper-warm hover:text-ink lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[11px] font-medium text-ink-subtle">
          Payables
        </p>
        <nav className="space-y-0.5" aria-label="Primary navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const showCount =
              item.badgeKey === 'exceptions' && flaggedCount > 0 ? flaggedCount : null;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  classNames(
                    'group flex items-center justify-between border-l-2 py-2 pl-2.5 pr-2.5 text-[13.5px] transition-colors duration-150',
                    isActive
                      ? 'border-accent font-semibold text-ink'
                      : 'border-transparent font-normal text-ink-muted hover:border-rule-strong hover:text-ink'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <Icon
                        strokeWidth={1.5}
                        className={classNames(
                          'h-4 w-4 shrink-0 transition-colors',
                          isActive
                            ? 'text-accent'
                            : 'text-ink-subtle group-hover:text-ink'
                        )}
                      />
                      <span>{item.label}</span>
                    </span>
                    {showCount !== null && (
                      <span className="font-mono text-[11px] font-medium tabular-nums text-status-hold">
                        {showCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-8 border-t border-rule pt-5">
          <p className="mb-2 px-3 text-[11px] font-medium text-ink-subtle">
            Configuration
          </p>
          <nav className="space-y-0.5" aria-label="Secondary navigation">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    classNames(
                      'group flex items-center gap-2.5 border-l-2 py-2 pl-2.5 pr-2.5 text-[13.5px] transition-colors duration-150',
                      isActive
                        ? 'border-accent font-semibold text-ink'
                        : 'border-transparent font-normal text-ink-muted hover:border-rule-strong hover:text-ink'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        strokeWidth={1.5}
                        className={classNames(
                          'h-4 w-4 shrink-0 transition-colors',
                          isActive
                            ? 'text-accent'
                            : 'text-ink-subtle group-hover:text-ink'
                        )}
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Understated Mode Switch Footer */}
      <div className="border-t border-rule px-4 py-3.5">
        <div className="flex items-center justify-between text-[11px] text-ink-subtle">
          <span>Source</span>
          <span
            className={classNames(
              'font-mono text-[10.5px] uppercase tracking-[0.06em]',
              dataMode === 'live' ? 'text-accent' : 'text-ink-muted'
            )}
          >
            {dataMode === 'live' ? 'Live API' : 'Demo'}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 border border-rule bg-paper-warm/60 p-0.5 rounded-sm text-xs">
          <button
            type="button"
            onClick={() => setDataMode('demo')}
            className={classNames(
              'rounded-sm px-2 py-1 text-[11.5px] transition-colors duration-150',
              dataMode === 'demo'
                ? 'bg-paper-card font-medium text-ink border border-rule'
                : 'text-ink-muted hover:text-ink'
            )}
          >
            Demo
          </button>
          <button
            type="button"
            onClick={() => setDataMode('live')}
            className={classNames(
              'rounded-sm px-2 py-1 text-[11.5px] transition-colors duration-150',
              dataMode === 'live'
                ? 'bg-accent font-medium text-paper-card'
                : 'text-ink-muted hover:text-ink'
            )}
          >
            Live API
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-rule lg:block">
        {navContent}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-60 max-w-[82vw] border-r border-rule bg-paper shadow-popover">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
