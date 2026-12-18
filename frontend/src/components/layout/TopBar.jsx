import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Menu,
  ChevronDown,
  Settings,
  HelpCircle,
  CheckCheck,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { classNames } from '../../utils/formatters';
import { CommandPalette } from './CommandPalette';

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

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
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

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule bg-paper/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
        <div className="flex flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="rounded-sm border border-rule p-1.5 text-ink-muted transition-colors hover:bg-paper-warm hover:text-ink lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" strokeWidth={1.5} />
          </button>

          {/* Prominent Command Palette Search Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex w-full max-w-md items-center justify-between rounded-md border border-rule bg-paper-card px-3 py-1.5 text-left text-[13px] text-ink-subtle transition-colors duration-150 hover:border-rule-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0 text-ink-subtle" strokeWidth={1.5} />
              <span className="truncate">Search invoices, PO numbers, vendors, or pages...</span>
            </span>
            <kbd className="ml-3 hidden shrink-0 rounded-sm border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-muted sm:inline-block">
              Ctrl K
            </kbd>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notifications */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative rounded-md border border-transparent p-1.5 text-ink-muted transition-colors hover:border-rule hover:bg-paper-warm hover:text-ink"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" strokeWidth={1.5} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-sm bg-status-hold px-1 font-mono text-[9.5px] font-medium text-paper-card">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-md border border-rule-strong bg-paper-card shadow-popover">
                <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
                  <span className="text-xs font-semibold text-ink">AP Alerts</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:text-accent-hover"
                  >
                    <CheckCheck className="h-3 w-3" strokeWidth={1.5} />
                    Mark all read
                  </button>
                </div>
                <div className="divide-y divide-rule">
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
                        'block w-full px-4 py-3 text-left transition-colors hover:bg-paper-warm/70',
                        n.unread ? 'border-l-2 border-l-accent bg-paper-warm/40' : ''
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">{n.title}</span>
                        <span className="font-mono text-[10.5px] text-ink-subtle">{n.time}</span>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">{n.description}</p>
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
              className="flex items-center gap-2 rounded-md border border-transparent py-1 pl-1.5 pr-2 text-left transition-colors hover:border-rule hover:bg-paper-warm"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-rule-strong bg-paper-warm font-mono text-[11px] font-semibold text-ink">
                SC
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold leading-none text-ink">Sarah Chen</p>
                <p className="mt-0.5 text-[11px] leading-none text-ink-subtle">AP Finance Lead</p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-ink-subtle" strokeWidth={1.5} />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-md border border-rule-strong bg-paper-card shadow-popover">
                <div className="border-b border-rule px-4 py-3">
                  <p className="text-xs font-semibold text-ink">Sarah Chen</p>
                  <p className="text-[11px] text-ink-muted">sarah.chen@company.com</p>
                  <p className="mt-1.5 font-mono text-[10.5px] text-ink-subtle">
                    Approval limit · $100,000
                  </p>
                </div>
                <div className="p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-ink-muted hover:bg-paper-warm hover:text-ink"
                  >
                    <Settings className="h-3.5 w-3.5 text-ink-subtle" strokeWidth={1.5} />
                    Workspace &amp; API Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/help');
                    }}
                    className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-ink-muted hover:bg-paper-warm hover:text-ink"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-ink-subtle" strokeWidth={1.5} />
                    AP Workflow &amp; API Guide
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        invoices={invoices}
        vendors={vendors}
      />
    </>
  );
}
