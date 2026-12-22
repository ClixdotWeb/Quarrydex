'use client';

/**
 * The original QuarryDex look (white rounded cards, pill tabs, orange "ADD" button, KPI cards,
 * search / CSV / print toolbar), used by the classic screens: Parties, Bank, Products,
 * Employees, Vehicles, Machineries, Sale / Purchase Bill and the classic reports.
 * Every figure on these screens comes from the real accounts.
 */
import { motion } from 'framer-motion';
import { Download, Plus, Printer, Search } from 'lucide-react';
import Link from 'next/link';

export const card = 'bg-white dark:bg-zinc-900 border border-black/[0.06] dark:border-white/[0.08] rounded-2xl shadow-sm';

export function ClassicTop({
  tabs,
  active,
  onTab,
  action,
  layoutId,
  children,
}: {
  tabs: { id: string; label: string; count?: number }[];
  active: string;
  onTab: (id: string) => void;
  action?: { label: string; onClick?: () => void; href?: string; hidden?: boolean };
  layoutId: string;
  children?: React.ReactNode;
}) {
  const btnCls =
    'h-9 px-5 text-xs font-bold gap-1.5 rounded-full inline-flex items-center justify-center bg-gradient-to-r from-[#FF6B4A] to-[#FF4522] hover:opacity-95 text-white shadow-md shadow-[#FF5A36]/20 transition-all hover:scale-[1.02] whitespace-nowrap';
  return (
    <div className={`${card} p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden`}>
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-xl">
        {tabs.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTab(tab.id)}
              className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors select-none flex items-center gap-2 ${
                isActive ? 'text-white dark:text-zinc-950' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {isActive && (
                <motion.div layoutId={layoutId} className="absolute inset-0 rounded-lg bg-zinc-950 dark:bg-white shadow-sm" transition={{ type: 'spring', stiffness: 450, damping: 32 }} />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    isActive ? 'bg-[#FF5A36] text-white' : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
        {children}
        {action && !action.hidden &&
          (action.href ? (
            <Link href={action.href} className={btnCls}>
              <Plus className="h-3.5 w-3.5" />
              <span>{action.label}</span>
            </Link>
          ) : (
            <button type="button" onClick={action.onClick} className={btnCls}>
              <Plus className="h-3.5 w-3.5" />
              <span>{action.label}</span>
            </button>
          ))}
      </div>
    </div>
  );
}

export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">{children}</div>;
}

export function Kpi({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }) {
  // Figures in the mono face; a name (e.g. the costliest machine) in the normal face.
  const face = typeof value === 'string' && !/^[₹\d\-]/.test(value) ? 'font-sans tracking-tight truncate' : 'font-mono';
  if (accent)
    return (
      <div className="p-4 bg-gradient-to-br from-[#FFF5F2] to-white dark:from-[#1e1715] dark:to-[#121316] border border-[#FF5A36]/25 rounded-2xl shadow-sm">
        <span className="text-[10px] font-bold tracking-widest text-[#FF5A36] uppercase block">{label}</span>
        <div className={`text-xl sm:text-2xl font-black ${face} text-[#FF5A36] dark:text-[#FF7A59] mt-1 tabular-nums`}>{value}</div>
        {sub && <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-medium">{sub}</div>}
      </div>
    );
  return (
    <div className={`${card} p-4`}>
      <span className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase block">{label}</span>
      <div className={`text-xl sm:text-2xl font-black ${face} text-zinc-950 dark:text-white mt-1 tabular-nums`}>{value}</div>
      {sub && <div className="text-[11px] text-zinc-500 mt-1 font-medium">{sub}</div>}
    </div>
  );
}

/** "N RECORDS" + quick search + CSV + Print, with optional filters (dates etc.) on the left. */
export function Toolbar({
  count,
  search,
  setSearch,
  csv,
  children,
}: {
  count: number;
  search?: string;
  setSearch?: (s: string) => void;
  csv?: { name: string; rows: () => (string | number)[][] };
  children?: React.ReactNode;
}) {
  const tool =
    'h-7 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-bold text-xs flex items-center gap-1';
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 text-xs print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-bold text-zinc-800 dark:text-zinc-200">{count} RECORDS</span>
        {children}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {setSearch && (
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Quick search..."
              className="h-7 pl-8 pr-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs w-48 focus:outline-none focus:ring-1 focus:ring-zinc-950"
            />
          </div>
        )}
        {csv && (
          <button type="button" className={tool} onClick={() => downloadCsv(csv.name, csv.rows())}>
            <Download className="h-3 w-3" /> CSV
          </button>
        )}
        <button type="button" className={tool} onClick={() => window.print()}>
          <Printer className="h-3 w-3" /> Print
        </button>
      </div>
    </div>
  );
}

export function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-zinc-500 font-semibold">
      {label}
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 px-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-[11px] font-bold text-zinc-800 dark:text-zinc-200"
      />
    </label>
  );
}

export function CTable({ head, children, empty, colSpan }: { head: (string | { label: string; right?: boolean; center?: boolean })[]; children: React.ReactNode; empty?: string | false; colSpan?: number }) {
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-black/[0.06] dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/40 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
              {head.map((h, i) => {
                const c = typeof h === 'string' ? { label: h } : h;
                return (
                  <th key={i} className={`py-3 px-3.5 whitespace-nowrap ${c.right ? 'text-right' : c.center ? 'text-center' : ''}`}>
                    {c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
            {empty ? (
              <tr>
                <td colSpan={colSpan ?? head.length} className="py-12 text-center text-zinc-400">
                  {empty}
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CTd({ children, right, center, className = '', colSpan }: { children?: React.ReactNode; right?: boolean; center?: boolean; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={`py-3 px-3.5 ${right ? 'text-right font-mono tabular-nums whitespace-nowrap' : center ? 'text-center' : ''} ${className}`}>
      {children}
    </td>
  );
}

export function Pill({ children, tone = 'zinc' }: { children: React.ReactNode; tone?: 'zinc' | 'green' | 'red' | 'amber' | 'blue' | 'orange' }) {
  const tones = {
    zinc: 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200',
    green: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
    red: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300',
    amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300',
    blue: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
    orange: 'bg-[#FFF1EC] dark:bg-[#2a1712] text-[#E2461F] dark:text-[#FF7A59]',
  };
  return <span className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-wide whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:text-[#FF5A36] underline-offset-2 hover:underline whitespace-nowrap">
      {children}
    </Link>
  );
}

export function RowButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:text-[#FF5A36] underline-offset-2 hover:underline whitespace-nowrap">
      {children}
    </button>
  );
}

export function ClassicNote({ children }: { children: React.ReactNode }) {
  return <div className={`${card} px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400`}>{children}</div>;
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Case-insensitive match of a query against several fields. */
export const matches = (q: string, ...fields: (string | null | undefined)[]) => {
  const s = q.trim().toLowerCase();
  return !s || fields.some((f) => (f ?? '').toLowerCase().includes(s));
};
