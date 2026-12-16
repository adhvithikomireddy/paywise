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
  { to: '/help', label: 'Help', icon: HelpCircle },
];

export function Sidebar({ open, onClose }) {
  const { invoices, dataMode, setDataMode } = useAppState();
  const flaggedCount = invoices.filter((i) =>
    ['HOLD', 'NEEDS_REVIEW'].includes(i.status)
  ).length;

  const navContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-navy-700/80 px-5">
        <NavLink to="/" onClick={onClose} className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-600 text-white shadow-sm">
            <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-white">PayWise AI</span>
            </div>
            <p className="text-[11px] font-medium text-slate-400">AP Intelligence</p>
          </div>
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Payables Workspace
        </p>
        <nav className="space-y-1">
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
                    'group flex items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-navy-800 text-white shadow-sm ring-1 ring-white/10'
                      : 'text-slate-300 hover:bg-navy-800/60 hover:text-white'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={classNames(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-emerald-400' : 'text-slate-400 group-hover:text-slate-200'
                        )}
                      />
                      <span>{item.label}</span>
                    </span>
                    {showCount !== null && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-300">
                        {showCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-7">
          <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            System
          </p>
          <nav className="space-y-1">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    classNames(
                      'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-navy-800 text-white ring-1 ring-white/10'
                        : 'text-slate-300 hover:bg-navy-800/60 hover:text-white'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={classNames(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-emerald-400' : 'text-slate-400 group-hover:text-slate-200'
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

      {/* Mode Switch Footer */}
      <div className="border-t border-navy-700/80 p-3">
        <div className="rounded-md border border-navy-700 bg-navy-950/60 p-2.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Data Environment</span>
            <span
              className={classNames(
                'inline-flex items-center gap-1 font-semibold',
                dataMode === 'live' ? 'text-emerald-400' : 'text-blue-400'
              )}
            >
              <span
                className={classNames(
                  'h-1.5 w-1.5 rounded-full',
                  dataMode === 'live' ? 'bg-emerald-400' : 'bg-blue-400'
                )}
              />
              {dataMode === 'live' ? 'Live API' : 'Demo'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded bg-navy-900 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDataMode('demo')}
              className={classNames(
                'rounded px-2 py-1 font-medium transition-colors',
                dataMode === 'demo'
                  ? 'bg-navy-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              Demo Data
            </button>
            <button
              type="button"
              onClick={() => setDataMode('live')}
              className={classNames(
                'rounded px-2 py-1 font-medium transition-colors',
                dataMode === 'live'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              )}
            >
              Live API
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sticky full-viewport sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-navy-800 lg:block">
        {navContent}
      </aside>

      {/* Mobile slide-over */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onClose} />
          <aside className="relative z-10 w-64 max-w-[80vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
