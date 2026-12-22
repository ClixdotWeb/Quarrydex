'use client';

import { Plus, Trash2 } from 'lucide-react';
import type { PickOption } from './Picker';
import { Picker } from './Picker';
import { NumInput } from './ui';

export interface Col<R> {
  key: keyof R & string;
  label: string;
  width: string;
  placeholder?: string;
}

/**
 * Item lines grid: an item picker followed by numeric columns, then a computed column.
 * Enter walks across the row; Enter on the last field of the last row adds a new row.
 */
export function LineItems<R extends { key: number; itemId: string | null }>({
  rows,
  setRows,
  newRow,
  itemOptions,
  cols,
  computed,
  computedLabel,
  firstAutoFocus,
  unitCol,
}: {
  rows: R[];
  setRows: (fn: (rs: R[]) => R[]) => void;
  newRow: () => R;
  itemOptions: PickOption[];
  cols: Col<R>[];
  computed: (r: R) => React.ReactNode;
  computedLabel: string;
  firstAutoFocus?: boolean;
  /** Optional column right after the item, e.g. a CFT / Load unit choice. */
  unitCol?: { label: string; width: string; render: (r: R, update: (patch: Partial<R>) => void) => React.ReactNode };
}) {
  const grid = { gridTemplateColumns: `minmax(12rem,1fr) ${unitCol ? unitCol.width + ' ' : ''}${cols.map((c) => c.width).join(' ')} 8rem 2rem` };
  const update = (key: number, patch: Partial<R>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => {
    setRows((rs) => [...rs, newRow()]);
    setTimeout(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>('[data-line-item] input[role="combobox"]');
      inputs[inputs.length - 1]?.focus();
    }, 0);
  };

  return (
    <div>
      <div className="grid items-center gap-2 border-b border-border pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground" style={grid}>
        <span>Item</span>
        {unitCol && <span>{unitCol.label}</span>}
        {cols.map((c) => (
          <span key={c.key} className="text-right">
            {c.label}
          </span>
        ))}
        <span className="text-right">{computedLabel}</span>
        <span />
      </div>
      <div className="divide-y divide-border/60">
        {rows.map((r, i) => (
          <div key={r.key} data-line-item className="grid items-center gap-2 py-1.5" style={grid}>
            <Picker options={itemOptions} value={r.itemId} onChange={(id) => update(r.key, { itemId: id } as Partial<R>)} placeholder="Type item…" autoFocus={firstAutoFocus && i === 0} />
            {unitCol && <div className="min-w-0">{unitCol.render(r, (patch) => update(r.key, patch))}</div>}
            {cols.map((c, ci) => (
              <NumInput
                key={c.key}
                aria-label={c.label}
                placeholder={c.placeholder}
                value={String(r[c.key] ?? '')}
                onChange={(e) => update(r.key, { [c.key]: e.target.value } as Partial<R>)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && i === rows.length - 1 && ci === cols.length - 1) {
                    e.preventDefault();
                    if (r.itemId) addRow();
                  }
                }}
              />
            ))}
            <span className="text-right text-sm font-semibold tabular-nums">{computed(r)}</span>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Remove line"
              className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-red-600 disabled:opacity-30"
              disabled={rows.length <= 1}
              onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="mt-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" onClick={addRow}>
        <Plus className="h-3.5 w-3.5" /> Add line (Alt+A)
      </button>
    </div>
  );
}
