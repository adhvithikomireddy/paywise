import React from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { classNames } from '../../utils/formatters';

export function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  onRowClick,
  sortBy,
  sortDir,
  onSort,
  footer,
  emptyState,
  className = '',
}) {
  if (!rows || rows.length === 0) {
    return emptyState || null;
  }

  return (
    <div className={classNames('w-full', className)}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-paper">
            <tr className="border-b border-rule-strong text-[12px] font-medium text-ink-muted">
              {columns.map((col) => {
                const isSorted = col.sortable && sortBy === col.key;
                const alignRight = col.align === 'right';
                return (
                  <th
                    key={col.key}
                    className={classNames(
                      'whitespace-nowrap py-2.5 px-3 first:pl-0 last:pr-0 font-medium',
                      alignRight && 'text-right',
                      col.headerClassName
                    )}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(col.key)}
                        className={classNames(
                          'inline-flex items-center gap-1 transition-colors hover:text-ink',
                          alignRight && 'flex-row-reverse'
                        )}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-accent" strokeWidth={1.5} />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-accent" strokeWidth={1.5} />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-45" strokeWidth={1.5} />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={classNames(
                  'group h-11 transition-colors duration-150 hover:bg-paper-warm/80',
                  onRowClick && 'cursor-pointer'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={classNames(
                      'px-3 py-2 first:pl-0 last:pr-0 align-middle',
                      col.align === 'right' && 'text-right',
                      col.cellClassName
                    )}
                  >
                    {col.render ? col.render(row, idx) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-ink-muted">
          {footer}
        </div>
      )}
    </div>
  );
}
