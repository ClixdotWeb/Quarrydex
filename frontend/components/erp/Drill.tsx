'use client';

import { clsx } from 'clsx';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { inr } from '@/lib/erp/format';

/** A statement row that opens the ledger's statement (date range kept) when it has a ledger. */
export function LedgerLink({ ledgerId, children, from, to }: { ledgerId?: string | null; children: React.ReactNode; from?: string; to?: string }) {
  if (!ledgerId) return <>{children}</>;
  const qs = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join('&');
  return (
    <Link href={`/erp/reports/ledger/${ledgerId}${qs ? `?${qs}` : ''}`} className="underline-offset-2 hover:text-[#FF5A36] hover:underline">
      {children}
    </Link>
  );
}

/** Expandable group (Tally-style): group line with total; click to show the ledgers under it. */
export function Group({
  name,
  total,
  children,
  defaultOpen = true,
  negativeRed,
}: {
  name: string;
  total: unknown;
  children: React.ReactNode;
  defaultOpen?: boolean;
  negativeRed?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const neg = Number(total) < 0;
  return (
    <>
      <tr className="cursor-pointer select-none bg-[#f8f9fa] hover:bg-[#f2f3f7] dark:bg-zinc-800/40 print:bg-transparent" onClick={() => setOpen((o) => !o)}>
        <td className="border-b border-border/60 px-2.5 py-2 font-semibold">
          <ChevronRight className={clsx('mr-1 inline h-3.5 w-3.5 transition-transform print:hidden', open && 'rotate-90')} />
          {name}
        </td>
        <td className={clsx('border-b border-border/60 px-2.5 py-2 text-right font-semibold tabular-nums', negativeRed && neg && 'text-red-600')}>
          {neg ? `(${inr(-Number(total))})` : inr(total)}
        </td>
      </tr>
      {open && children}
    </>
  );
}

export function Line({ label, amount, sub, indent = 1, muted }: { label: React.ReactNode; amount: unknown; sub?: React.ReactNode; indent?: number; muted?: boolean }) {
  const neg = Number(amount) < 0;
  return (
    <tr className={clsx(muted && 'text-muted-foreground')}>
      <td className="border-b border-border/40 px-2.5 py-1.5" style={{ paddingLeft: `${0.75 + indent * 1.25}rem` }}>
        {label}
        {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
      </td>
      <td className="border-b border-border/40 px-2.5 py-1.5 text-right tabular-nums">{neg ? `(${inr(-Number(amount))})` : inr(amount)}</td>
    </tr>
  );
}

export function TotalLine({ label, amount, strong, accent }: { label: string; amount: unknown; strong?: boolean; accent?: boolean }) {
  const neg = Number(amount) < 0;
  return (
    <tr className={clsx(strong ? 'text-base font-black' : 'font-bold', accent && (neg ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'))}>
      <td className="border-y-2 border-border px-2.5 py-2">{label}</td>
      <td className="border-y-2 border-border px-2.5 py-2 text-right tabular-nums">{neg ? `(${inr(-Number(amount))})` : inr(amount)}</td>
    </tr>
  );
}
