import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, Building2, ArrowRight, CornerDownLeft } from 'lucide-react';
import { formatCurrency, classNames } from '../../utils/formatters';

const PAGE_COMMANDS = [
  { id: 'page-overview', label: 'Overview', detail: 'Payables summary & open exceptions', to: '/' },
  { id: 'page-review', label: 'AI Review Workspace', detail: 'PO comparison, verdict & Hindsight case notes', to: '/review' },
  { id: 'page-invoices', label: 'Invoices Ledger', detail: 'All supplier invoices and filters', to: '/invoices' },
  { id: 'page-exceptions', label: 'Exceptions Queue', detail: 'Flagged discrepancies and holds', to: '/exceptions' },
  { id: 'page-upload', label: 'Upload Invoice', detail: 'Extract a new supplier PDF', to: '/upload' },
  { id: 'page-vendors', label: 'Vendors Directory', detail: 'Spend patterns and vendor risk history', to: '/vendors' },
  { id: 'page-memory', label: 'Memory Insights', detail: 'Hindsight retention & before/after cases', to: '/memory-insights' },
  { id: 'page-settings', label: 'Settings', detail: 'Demo vs Live FastAPI configuration', to: '/settings' },
  { id: 'page-help', label: 'Help & Reference', detail: 'Workflow guide & FastAPI endpoints', to: '/help' },
];

export function CommandPalette({ open, onClose, invoices, vendors, initialQuery = '' }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open, initialQuery]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedInvoices = invoices
      .filter(
        (inv) =>
          !q ||
          (inv.invoiceNumber || '').toLowerCase().includes(q) ||
          (inv.vendorName || '').toLowerCase().includes(q) ||
          (inv.poNumber || '').toLowerCase().includes(q)
      )
      .slice(0, q ? 5 : 3);

    const matchedVendors = vendors
      .filter(
        (v) =>
          !q ||
          v.name.toLowerCase().includes(q) ||
          v.code.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q)
      )
      .slice(0, q ? 4 : 2);

    const matchedPages = PAGE_COMMANDS.filter(
      (p) =>
        !q ||
        p.label.toLowerCase().includes(q) ||
        p.detail.toLowerCase().includes(q)
    ).slice(0, q ? 4 : 5);

    const flat = [
      ...matchedInvoices.map((inv) => ({
        key: `inv-${inv.id}`,
        group: 'Invoices',
        title: inv.invoiceNumber,
        meta: `${inv.vendorName}${inv.poNumber ? ` · ${inv.poNumber}` : ''}`,
        right: formatCurrency(inv.amount, inv.currency),
        icon: FileText,
        action: () => navigate(`/review/${inv.id}`),
      })),
      ...matchedVendors.map((v) => ({
        key: `vnd-${v.id}`,
        group: 'Vendors',
        title: v.name,
        meta: `${v.code} · ${v.category}`,
        right: v.riskTier,
        icon: Building2,
        action: () => navigate('/vendors', { state: { vendorId: v.id } }),
      })),
      ...matchedPages.map((p) => ({
        key: p.id,
        group: 'Pages',
        title: p.label,
        meta: p.detail,
        right: 'Jump',
        icon: ArrowRight,
        action: () => navigate(p.to),
      })),
    ];

    return flat;
  }, [query, invoices, vendors, navigate]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          results.length ? (i - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  const groups = ['Invoices', 'Vendors', 'Pages'];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/35 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-md border border-rule-strong bg-paper-card shadow-popover"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-rule px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-ink-subtle" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoices, PO numbers, vendors, or jump to a page..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <kbd className="shrink-0 rounded-sm border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-2">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-ink-muted">
              No matching invoices, vendors, or pages for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groups.map((groupName) => {
              const items = results.filter((r) => r.group === groupName);
              if (items.length === 0) return null;
              return (
                <div key={groupName} className="mb-2 last:mb-0">
                  <p className="px-4 py-1 text-[11px] font-medium text-ink-subtle">
                    {groupName}
                  </p>
                  {items.map((item) => {
                    const globalIdx = results.findIndex((r) => r.key === item.key);
                    const isSelected = globalIdx === activeIndex;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => {
                          item.action();
                          onClose();
                        }}
                        className={classNames(
                          'flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-[13px] transition-colors',
                          isSelected ? 'bg-paper-warm text-ink' : 'text-ink-muted hover:bg-paper-warm/60'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={classNames(
                              'h-3.5 w-3.5 shrink-0',
                              isSelected ? 'text-accent' : 'text-ink-subtle'
                            )}
                            strokeWidth={1.5}
                          />
                          <span className="truncate font-medium text-ink">
                            {item.title}
                          </span>
                          <span className="truncate text-xs text-ink-muted">
                            {item.meta}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-subtle">
                          {item.right}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-rule bg-paper/70 px-4 py-2 text-[11px] text-ink-subtle">
          <span>Navigate with arrow keys</span>
          <span className="inline-flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" strokeWidth={1.5} />
            Open selection
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
