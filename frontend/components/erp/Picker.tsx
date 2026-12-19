'use client';

import { clsx } from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { focusNextEntry } from '@/lib/erp/hotkeys';

export interface PickOption {
  id: string;
  label: string;
  sub?: string;
}

/**
 * Keyboard-first auto-complete (Tally "List of Ledgers" style):
 * type to filter, ↑/↓ to move, Enter to pick and jump to the next field, Esc to close.
 * Optional onCreate adds a "+ Create …" row when nothing matches exactly.
 */
export function Picker({
  options,
  value,
  onChange,
  placeholder,
  autoFocus,
  onCreate,
  className,
  disabled,
  'aria-label': ariaLabel,
}: {
  options: PickOption[];
  value: string | null | undefined;
  onChange: (id: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onCreate?: (text: string) => void;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const selected = options.find((o) => o.id === value) ?? null;
  const [text, setText] = useState(selected?.label ?? '');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useMemo(() => `pick-${Math.random().toString(36).slice(2)}`, []);

  useEffect(() => {
    if (!open) setText(selected?.label ?? '');
  }, [selected?.label, open]);

  const q = text.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!open || !q || q === selected?.label.toLowerCase()) return options.slice(0, 80);
    const starts = options.filter((o) => o.label.toLowerCase().startsWith(q));
    const contains = options.filter((o) => !o.label.toLowerCase().startsWith(q) && (o.label + ' ' + (o.sub ?? '')).toLowerCase().includes(q));
    return [...starts, ...contains].slice(0, 80);
  }, [options, q, open, selected?.label]);
  const showCreate = !!onCreate && open && q.length > 0 && !options.some((o) => o.label.toLowerCase() === q);
  const rows = filtered.length + (showCreate ? 1 : 0);

  // Typing resets the highlight to the best match; opening the list highlights the current value.
  useEffect(() => setHi(0), [q]);
  useEffect(() => {
    if (open && selected) {
      const i = filtered.findIndex((o) => o.id === selected.id);
      if (i >= 0) setHi(i);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [hi]);

  const pick = (i: number) => {
    if (showCreate && i === filtered.length) {
      setOpen(false);
      onCreate?.(text.trim());
      return;
    }
    const o = filtered[i];
    if (!o) return;
    onChange(o.id);
    setText(o.label);
    setOpen(false);
    if (inputRef.current) focusNextEntry(inputRef.current);
  };

  return (
    <div className={clsx('relative', className)}>
      <input
        ref={inputRef}
        data-entry=""
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel ?? placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-sm outline-none focus:border-foreground/40 focus:ring-2 focus:ring-foreground/10 disabled:opacity-60"
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setHi((h) => Math.min(h + 1, rows - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === 'Enter' && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            if (e.shiftKey) {
              focusNextEntry(e.currentTarget, true);
            } else if (open && rows > 0) {
              pick(hi);
            } else if (selected) {
              focusNextEntry(e.currentTarget);
            }
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
            setText(selected?.label ?? '');
          }
        }}
      />
      {open && rows > 0 && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-full min-w-[16rem] overflow-y-auto rounded-md border border-border bg-popover py-1 text-sm shadow-lg"
        >
          {filtered.map((o, i) => (
            <li
              key={o.id}
              data-i={i}
              role="option"
              aria-selected={i === hi}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(i);
              }}
              onMouseEnter={() => setHi(i)}
              className={clsx('flex cursor-pointer items-center justify-between gap-3 px-2.5 py-1.5', i === hi ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
            >
              <span className="truncate">{o.label}</span>
              {o.sub && <span className={clsx('shrink-0 text-[11px]', i === hi ? 'opacity-80' : 'text-muted-foreground')}>{o.sub}</span>}
            </li>
          ))}
          {showCreate && (
            <li
              data-i={filtered.length}
              role="option"
              aria-selected={hi === filtered.length}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(filtered.length);
              }}
              className={clsx('cursor-pointer px-2.5 py-1.5 font-medium', hi === filtered.length ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
            >
              + Create “{text.trim()}”
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
