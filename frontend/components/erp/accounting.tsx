'use client';

import { useCallback, useEffect, useState } from 'react';
import { erp, newIdemKey } from '@/lib/erp/api';
import { dateFmt, fromPaise, inr, toPaise } from '@/lib/erp/format';
import { useData } from '@/lib/erp/useData';
import { Btn, NumInput, Tag } from './ui';

export interface AccountingSettings {
  warnings: { negativeCash: boolean; duplicateSupplierBill: boolean; productionCost: boolean };
  productionCostMode: 'ABSORB' | 'ACCRUE';
  gst: { enabled: boolean; stateCode: string | null; gstin: string | null };
  lockedUpTo: string | null;
}

export function useAccountingSettings() {
  return useData<AccountingSettings>('/accounting/settings');
}

/** One Idempotency-Key per entry form; renew() after a successful save so the next entry is new. */
export function useIdemKey() {
  const [key, setKey] = useState(newIdemKey);
  const renew = useCallback(() => setKey(newIdemKey()), []);
  return [key, renew] as const;
}

export interface OpenBill {
  id: string;
  refNo: string;
  refType: 'OPENING' | 'NEW_REF';
  voucherNumber: string | null;
  date: string;
  dueDate: string | null;
  side: 'DR' | 'CR';
  amount: string;
  outstanding: string;
  overdueDays: number;
}

export interface Allocation {
  billRefId: string;
  amount: string;
}

/**
 * Bill-by-bill settlement for one party line (Tally "Bill-wise details"): which open bills this receipt /
 * payment / note settles. Whatever is not allocated stays "On Account". settleSide = the bill side this
 * entry can settle (a credit to a customer settles DR bills; a debit to a supplier settles CR bills).
 */
export function BillAllocator({
  ledgerId,
  settleSide,
  available,
  value,
  onChange,
}: {
  ledgerId: string;
  settleSide: 'DR' | 'CR';
  available: number;
  value: Allocation[];
  onChange: (a: Allocation[]) => void;
}) {
  const { data, loading } = useData<{ billWise: boolean; bills: OpenBill[] }>('/bills/open', { ledgerId });
  const bills = (data?.bills ?? []).filter((b) => b.side === settleSide);
  const total = value.reduce((s, a) => s + toPaise(a.amount), 0);
  const left = toPaise(available) - total;

  // Drop allocations to bills that are no longer listed (party changed).
  useEffect(() => {
    if (data && value.some((a) => !bills.some((b) => b.id === a.billRefId))) onChange(value.filter((a) => bills.some((b) => b.id === a.billRefId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (loading && !data) return <div className="text-xs text-muted-foreground">Loading bills…</div>;
  if (!data?.billWise) return null;
  if (!bills.length) return <div className="text-xs text-muted-foreground">No open bills for this party — the amount goes On Account.</div>;

  const set = (billRefId: string, amount: string) => {
    const rest = value.filter((a) => a.billRefId !== billRefId);
    onChange(amount && toPaise(amount) > 0 ? [...rest, { billRefId, amount }] : rest);
  };
  const oldestFirst = () => {
    let remaining = toPaise(available);
    const out: Allocation[] = [];
    for (const b of bills) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, toPaise(b.outstanding));
      out.push({ billRefId: b.id, amount: fromPaise(take).toFixed(2) });
      remaining -= take;
    }
    onChange(out);
  };

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-2.5" data-bill-allocator>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Bill-wise: settle against</span>
        <div className="flex items-center gap-2">
          <Btn type="button" variant="outline" className="h-7 px-2 text-xs" onClick={oldestFirst} disabled={available <= 0}>
            Oldest first
          </Btn>
          <Btn type="button" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange([])}>
            Clear
          </Btn>
        </div>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground">
            <th className="py-1">Bill</th>
            <th>Date</th>
            <th>Due</th>
            <th className="text-right">Pending</th>
            <th className="w-32 text-right">Settle now</th>
          </tr>
        </thead>
        <tbody>
          {bills.map((b) => (
            <tr key={b.id} className="border-t border-border/50">
              <td className="py-1">
                {b.refNo} {b.overdueDays > 0 && <Tag tone={b.overdueDays > 60 ? 'red' : 'amber'}>{b.overdueDays}d overdue</Tag>}
              </td>
              <td>{dateFmt(b.date)}</td>
              <td>{b.dueDate ? dateFmt(b.dueDate) : '—'}</td>
              <td className="text-right tabular-nums">{inr(b.outstanding)}</td>
              <td className="py-0.5 pl-2">
                <NumInput
                  aria-label={`Settle ${b.refNo}`}
                  className="h-7"
                  entry={false}
                  value={value.find((a) => a.billRefId === b.id)?.amount ?? ''}
                  onChange={(e) => set(b.id, e.target.value)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-1.5 flex justify-end gap-4 text-xs tabular-nums">
        <span>Settled: ₹ {inr(fromPaise(total))}</span>
        <span className={left < 0 ? 'font-semibold text-red-600' : 'text-muted-foreground'}>{left < 0 ? `Over by ₹ ${inr(fromPaise(-left))}` : `On Account: ₹ ${inr(fromPaise(left))}`}</span>
      </div>
    </div>
  );
}

/** Loads the open bills of a party once (for a single "against bill" picker on notes). */
export function useOpenBills(ledgerId: string | null) {
  const [bills, setBills] = useState<OpenBill[]>([]);
  useEffect(() => {
    if (!ledgerId) return setBills([]);
    erp
      .get<{ bills: OpenBill[] }>('/bills/open', { ledgerId })
      .then((r) => setBills(r.bills))
      .catch(() => setBills([]));
  }, [ledgerId]);
  return bills;
}
