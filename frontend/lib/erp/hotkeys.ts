'use client';

import { useEffect, useRef, useState } from 'react';
import type { Permission } from './session';

// ---------------------------------------------------------------------------
// Tally-style global shortcuts. Defaults follow Tally; each user can rebind
// them in Settings (saved in this browser).
// ---------------------------------------------------------------------------

export interface ShortcutAction {
  id: string;
  label: string;
  href: string;
  defaultKey: string;
  permission: Permission;
  group: 'Vouchers' | 'Production' | 'Masters' | 'Reports' | 'Admin';
  /** Only for these company types (undefined = all). */
  businessTypes?: ('QUARRY_PLANT' | 'WASHING_PLANT')[];
}

export const ACTIONS: ShortcutAction[] = [
  { id: 'contra', label: 'Contra', href: '/erp/voucher/contra', defaultKey: 'F4', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'payment', label: 'Payment', href: '/erp/voucher/payment', defaultKey: 'F5', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'receipt', label: 'Receipt', href: '/erp/voucher/receipt', defaultKey: 'F6', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'journal', label: 'Journal', href: '/erp/voucher/journal', defaultKey: 'F7', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'sales', label: 'Sales', href: '/erp/sales', defaultKey: 'F8', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'purchase', label: 'Purchase', href: '/erp/purchase', defaultKey: 'F9', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'creditnote', label: 'Credit Note (sales return)', href: '/erp/notes/credit', defaultKey: 'Ctrl+F8', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'debitnote', label: 'Debit Note (purchase return)', href: '/erp/notes/debit', defaultKey: 'Ctrl+F9', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'stockadj', label: 'Stock Adjustment (count)', href: '/erp/stock-adjustment', defaultKey: 'Alt+F8', permission: 'vouchers.write', group: 'Vouchers' },
  { id: 'production', label: 'Production Batch', href: '/erp/production', defaultKey: 'Alt+F7', permission: 'production.write', group: 'Production' },
  { id: 'batches', label: 'Production Register', href: '/erp/production/register', defaultKey: 'Alt+R', permission: 'production.read', group: 'Production' },
  { id: 'daybook', label: 'Day Book', href: '/erp/daybook', defaultKey: 'Alt+D', permission: 'vouchers.read', group: 'Reports' },
  { id: 'tb', label: 'Trial Balance', href: '/erp/reports/trial-balance', defaultKey: 'Alt+T', permission: 'reports.financial', group: 'Reports' },
  { id: 'bs', label: 'Balance Sheet', href: '/erp/reports/balance-sheet', defaultKey: 'Alt+B', permission: 'reports.financial', group: 'Reports' },
  { id: 'profitloss', label: 'Profit & Loss', href: '/erp/reports/profit-loss', defaultKey: 'Alt+O', permission: 'reports.financial', group: 'Reports' },
  { id: 'expenses', label: 'Expense Analysis', href: '/erp/reports/expenses', defaultKey: 'Alt+E', permission: 'reports.financial', group: 'Reports' },
  { id: 'pl', label: 'Division P&L', href: '/erp/reports/division-pl', defaultKey: 'Alt+P', permission: 'reports.financial', group: 'Reports' },
  { id: 'yield', label: 'Yield Report', href: '/erp/reports/yield', defaultKey: 'Alt+Y', permission: 'production.read', group: 'Reports' },
  { id: 'stock', label: 'Stock Summary', href: '/erp/reports/stock-summary', defaultKey: 'Alt+S', permission: 'production.read', group: 'Reports' },
  { id: 'outstanding', label: 'Outstanding (bills)', href: '/erp/reports/outstanding', defaultKey: 'Alt+Q', permission: 'reports.financial', group: 'Reports' },
  { id: 'bankreco', label: 'Bank Reconciliation', href: '/erp/bank-reco', defaultKey: 'Alt+K', permission: 'vouchers.read', group: 'Reports' },
  { id: 'cashflow', label: 'Cash Flow', href: '/erp/reports/cash-flow', defaultKey: '', permission: 'reports.financial', group: 'Reports' },
  { id: 'gst', label: 'GST Summary', href: '/erp/reports/gst', defaultKey: '', permission: 'reports.financial', group: 'Reports' },
  { id: 'costcentres', label: 'Cost Centre P&L', href: '/erp/reports/cost-centres', defaultKey: '', permission: 'reports.financial', group: 'Reports' },
  { id: 'prodcost', label: 'Production Cost Check', href: '/erp/reports/production-cost', defaultKey: '', permission: 'reports.financial', group: 'Reports' },
  { id: 'notes', label: 'Credit / Debit Note Register', href: '/erp/notes', defaultKey: '', permission: 'vouchers.read', group: 'Reports' },
  { id: 'health', label: 'Books Health', href: '/erp/reports/books-health', defaultKey: '', permission: 'reports.financial', group: 'Reports' },
  { id: 'audit', label: 'Audit Trail', href: '/erp/reports/audit', defaultKey: '', permission: 'audit.read', group: 'Admin' },
  { id: 'accounts', label: 'Accounts Setup (years, lock, GST)', href: '/erp/accounts', defaultKey: 'Alt+F12', permission: 'vouchers.read', group: 'Admin' },
  { id: 'ledgers', label: 'Ledgers', href: '/erp/masters/ledgers', defaultKey: 'Alt+L', permission: 'masters.read', group: 'Masters' },
  { id: 'items', label: 'Items', href: '/erp/masters/items', defaultKey: 'Alt+I', permission: 'masters.read', group: 'Masters' },
  { id: 'users', label: 'Users', href: '/erp/users', defaultKey: 'Alt+U', permission: 'users.manage', group: 'Admin' },
  { id: 'settings', label: 'Settings', href: '/erp/settings', defaultKey: 'Alt+G', permission: 'production.read', group: 'Admin' },
];

const STORE = 'quarrydex_erp_keymap';

/** Normalises a KeyboardEvent to "Ctrl+Alt+Shift+Key" (Key = F1..F12, A..Z, 0..9, Enter, Escape). */
export function eventToCombo(e: KeyboardEvent | React.KeyboardEvent): string | null {
  const key = e.key;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(key)) return null;
  let k = key.length === 1 ? key.toUpperCase() : key;
  // With Alt held, e.key can be a special character on some layouts; fall back to the physical key.
  if (e.altKey && 'code' in e && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
  if (e.altKey && 'code' in e && /^Digit\d$/.test(e.code)) k = e.code.slice(5);
  return [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.altKey ? 'Alt' : '', e.shiftKey && k.length > 1 ? 'Shift' : '', k].filter(Boolean).join('+');
}

export function loadKeymap(): Record<string, string> {
  const defaults = Object.fromEntries(ACTIONS.map((a) => [a.id, a.defaultKey]));
  if (typeof window === 'undefined') return defaults;
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
  } catch {
    return defaults;
  }
}

export function saveKeymap(map: Record<string, string>) {
  localStorage.setItem(STORE, JSON.stringify(map));
  window.dispatchEvent(new Event('erp-keymap-changed'));
}

export function useKeymap() {
  const [map, setMap] = useState<Record<string, string>>(() => loadKeymap());
  useEffect(() => {
    const h = () => setMap(loadKeymap());
    window.addEventListener('erp-keymap-changed', h);
    return () => window.removeEventListener('erp-keymap-changed', h);
  }, []);
  return map;
}

/**
 * Page-level shortcuts, e.g. { 'Ctrl+Enter': save, 'Alt+A': addRow }.
 * Handlers always see the latest closure; F-keys and Alt/Ctrl combos work inside inputs.
 */
let paused = false;
/** Suspends every shortcut (e.g. while the settings page records a new key combination). */
export function pauseHotkeys(on: boolean) {
  paused = on;
}

export function useHotkeys(bindings: Record<string, (e: KeyboardEvent) => void>, enabled = true) {
  const ref = useRef(bindings);
  ref.current = bindings;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (paused) return;
      const combo = eventToCombo(e);
      if (!combo) return;
      // Tally: Ctrl+A accepts (saves) the screen. Any page that saves on Ctrl+Enter also saves on Ctrl+A;
      // elsewhere Ctrl+A keeps its normal "select all".
      const fn = ref.current[combo] ?? (combo === 'Ctrl+A' ? ref.current['Ctrl+Enter'] : undefined);
      if (fn) {
        e.preventDefault();
        e.stopPropagation();
        fn(e);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [enabled]);
}

/**
 * Tally-style Enter navigation inside a container: Enter moves to the next field
 * (elements marked data-entry), Shift+Enter moves back. Pickers handle their own Enter
 * while their list is open (they stop propagation).
 */
export function focusNextEntry(from: HTMLElement, back = false) {
  const root = from.closest('[data-entry-scope]') ?? document.body;
  const all = Array.from(root.querySelectorAll<HTMLElement>('[data-entry]:not([disabled])')).filter((el) => el.offsetParent !== null);
  const i = all.indexOf(from);
  const next = all[i + (back ? -1 : 1)];
  if (next) {
    next.focus();
    if (next instanceof HTMLInputElement) next.select();
    return true;
  }
  return false;
}

export function entryKeyDown(e: React.KeyboardEvent<HTMLElement>, onLast?: () => void) {
  if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  const moved = focusNextEntry(e.currentTarget, e.shiftKey);
  if (!moved && !e.shiftKey) onLast?.();
}
