import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { DemoStrip } from '../common/DemoBanner';
import { useAppState } from '../../context/AppStateContext';
import { classNames } from '../../utils/formatters';

export function AppShell({ children }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { toast } = useAppState();

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <Sidebar open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />
        <DemoStrip />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-6 lg:px-10">
          {children}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={classNames(
            'fixed bottom-5 right-5 z-50 max-w-sm rounded-md border border-l-4 bg-paper-card px-4 py-3 text-[13px] text-ink shadow-popover transition-all duration-150',
            toast.tone === 'success'
              ? 'border-rule-strong border-l-status-approve'
              : toast.tone === 'error'
              ? 'border-rule-strong border-l-status-hold'
              : 'border-rule-strong border-l-accent'
          )}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
