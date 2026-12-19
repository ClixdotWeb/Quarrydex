'use client';

import { clsx } from 'clsx';
import { AlertCircle, Loader2 } from 'lucide-react';
import { forwardRef } from 'react';
import { entryKeyDown } from '@/lib/erp/hotkeys';

export function PageHeader({ title, subtitle, actions, keys }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; keys?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 print:mb-2">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 print:hidden">
        {keys && <span className="hidden md:inline text-[11px] text-muted-foreground">{keys}</span>}
        {actions}
      </div>
    </div>
  );
}

export function Panel({ children, className, title, right }: { children: React.ReactNode; className?: string; title?: string; right?: React.ReactNode }) {
  return (
    <section className={clsx('rounded-xl border border-border bg-card shadow-sm print:shadow-none print:border-0', className)}>
      {(title || right) && (
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title ?? ''}</h2>
          {right}
        </div>
      )}
      <div className="p-4 print:p-0">{children}</div>
    </section>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: React.ReactNode; className?: string }) {
  return (
    <label className={clsx('flex flex-col gap-1', className)}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

const inputCls =
  'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/40 focus:ring-2 focus:ring-foreground/10 disabled:opacity-60';

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { entry?: boolean; onLastEnter?: () => void };

/** Text input that takes part in Enter-to-next-field navigation (entry=true by default). */
export const TextInput = forwardRef<HTMLInputElement, InputProps>(function TextInput({ className, entry = true, onLastEnter, onKeyDown, ...p }, ref) {
  return (
    <input
      ref={ref}
      data-entry={entry ? '' : undefined}
      className={clsx(inputCls, className)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented && entry) entryKeyDown(e, onLastEnter);
      }}
      {...p}
    />
  );
});

/** Numeric input: right-aligned, tabular digits, accepts only number-like text. */
export const NumInput = forwardRef<HTMLInputElement, InputProps>(function NumInput({ className, onChange, ...p }, ref) {
  return (
    <TextInput
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      className={clsx('text-right tabular-nums', className)}
      onChange={(e) => {
        if (/^-?\d*\.?\d*$/.test(e.target.value)) onChange?.(e);
      }}
      {...p}
    />
  );
});

export function SelectInput({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select data-entry="" className={clsx(inputCls, 'pr-7', className)} onKeyDown={(e) => entryKeyDown(e)} {...p}>
      {children}
    </select>
  );
}

export function Btn({
  variant = 'primary',
  className,
  busy,
  children,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger'; busy?: boolean }) {
  return (
    <button
      className={clsx(
        'inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20',
        variant === 'primary' && 'bg-primary text-primary-foreground hover:bg-primary/90',
        variant === 'outline' && 'border border-border bg-background hover:bg-muted',
        variant === 'ghost' && 'hover:bg-muted',
        variant === 'danger' && 'bg-red-600 text-white hover:bg-red-700',
        className,
      )}
      disabled={busy || p.disabled}
      {...p}
    >
      {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">{children}</kbd>;
}

export function ErrorBox({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
      <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <span>{error}</span>
    </div>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 justify-center text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="py-10 text-center text-sm text-muted-foreground">{children}</div>;
}

export function Tag({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'green' | 'red' | 'amber' | 'blue' }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        tone === 'neutral' && 'bg-muted text-muted-foreground',
        tone === 'green' && 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
        tone === 'red' && 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
        tone === 'amber' && 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
        tone === 'blue' && 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
      )}
    >
      {children}
    </span>
  );
}

/** Dense report table primitives. Numbers right-aligned with tabular digits. */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={clsx('w-full border-collapse text-sm', className)}>{children}</table>
    </div>
  );
}
export function Th({ children, right, className }: { children?: React.ReactNode; right?: boolean; className?: string }) {
  return (
    <th className={clsx('border-b border-border px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap', right ? 'text-right' : 'text-left', className)}>
      {children}
    </th>
  );
}
export function Td({ children, right, className, colSpan }: { children?: React.ReactNode; right?: boolean; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={clsx('border-b border-border/60 px-2.5 py-1.5 align-top', right && 'text-right tabular-nums whitespace-nowrap', className)}>
      {children}
    </td>
  );
}

/** A small stat tile for preview totals. */
export function Stat({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={clsx('tabular-nums', strong ? 'text-lg font-bold' : 'text-sm font-semibold')}>{value}</div>
    </div>
  );
}
