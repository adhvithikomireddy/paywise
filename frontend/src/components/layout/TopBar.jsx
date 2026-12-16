import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Menu,
  ChevronDown,
  FileText,
  Building2,
  Settings,
  HelpCircle,
  CheckCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { formatCurrency, classNames } from '../../utils/formatters';

export function TopBar({ onOpenMobileNav }) {
  const navigate = useNavigate();
  const {
    invoices,
    vendors,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchInputRef = useRef(null);
  const searchBoxRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  // Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside clicks
  useEffect(() => {
    const handleClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { invoices: [], vendors: [] };

    return {
      invoices: invoices
        .filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.vendorName.toLowerCase().includes(q) ||
            (inv.poNumber || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      vendors: vendors
        .filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.code.toLowerCase().includes(q) ||
            v.category.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [searchQuery, invoices, vendors]);

  const hasResults =
    searchResults.invoices.length > 0 || searchResults.vendors.length > 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Global Search */}
        <div ref={searchBoxRef} className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoices, PO numbers, or vendors..."
            className="w-full rounded-md border border-slate-200 bg-slate-50/70 py-1.5 pl-9 pr-14 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
            Ctrl K
          </kbd>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-elevated">
              {!hasResults ? (
                <div className="px-4 py-4 text-center text-xs text-slate-500">
                  No matching invoices or vendors for &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {searchResults.invoices.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Invoices
                      </p>
                      {searchResults.invoices.map((inv) => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate(`/review/${inv.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-2">
                            <FileText className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-medium text-slate-900">{inv.invoiceNumber}</span>
                            <span className="text-slate-500">{inv.vendorName}</span>
                          </span>
                          <span className="font-medium tabular-nums text-slate-700">
                            {formatCurrency(inv.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.vendors.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Vendors
                      </p>
                      {searchResults.vendors.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setSearchQuery('');
                            navigate('/vendors', { state: { vendorId: v.id } });
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-2">
                            <Building2 className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-medium text-slate-900">{v.name}</span>
                          </span>
                          <span className="text-slate-500">{v.code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right utility actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative rounded-md border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-elevated">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-900">AP Alerts</span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      setNotifOpen(false);
                      if (n.invoiceId) navigate(`/review/${n.invoiceId}`);
                    }}
                    className={classNames(
                      'block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50',
                      n.unread ? 'bg-blue-50/40' : ''
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                      <span className="text-[11px] text-slate-400">{n.time}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            className="flex items-center gap-2 rounded-md border border-slate-200 py-1 pl-1.5 pr-2.5 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded bg-navy-900 text-xs font-semibold text-white">
              SC
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-semibold leading-none text-slate-900">Sarah Chen</p>
              <p className="mt-0.5 text-[11px] leading-none text-slate-500">AP Finance Lead</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-elevated">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-xs font-semibold text-slate-900">Sarah Chen</p>
                <p className="text-[11px] text-slate-500">sarah.chen@company.com</p>
                <p className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  Controller Approval Limit: $100k
                </p>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings');
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  Workspace & API Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/help');
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
                  AP Workflow & API Guide
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
