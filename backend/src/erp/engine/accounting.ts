import { Dec, DecInput, EngineError, ZERO, d, money, sum } from './decimal';

// Pure accounting rules (no database): GST split, ageing buckets, year-end closing lines, bill allocation checks.

export interface TaxSplit {
  cgst: Dec;
  sgst: Dec;
  igst: Dec;
  total: Dec;
}

/**
 * GST on a taxable amount. Intra-state: CGST + SGST, each half the rate, each rounded to paise.
 * Inter-state: IGST at the full rate.
 */
export function splitGst(taxable: DecInput, ratePct: DecInput, interState: boolean): TaxSplit {
  const t = money(taxable);
  const r = d(ratePct);
  if (r.lt(0) || r.gt(100)) throw new EngineError('GST rate must be between 0 and 100.');
  if (r.eq(0) || t.eq(0)) return { cgst: ZERO, sgst: ZERO, igst: ZERO, total: ZERO };
  if (interState) {
    const igst = money(t.times(r).dividedBy(100));
    return { cgst: ZERO, sgst: ZERO, igst, total: igst };
  }
  const half = money(t.times(r).dividedBy(200));
  return { cgst: half, sgst: half, igst: ZERO, total: half.plus(half) };
}

/** Inter-state when both state codes are known and differ; unknown party state = intra-state (local sale). */
export function isInterState(companyState?: string | null, partyState?: string | null): boolean {
  return !!companyState && !!partyState && companyState.trim() !== partyState.trim();
}

export const AGEING_BUCKETS = ['0-30', '31-60', '61-90', '90+'] as const;
export type AgeingBucket = (typeof AGEING_BUCKETS)[number];

/** Days overdue (or since the bill date when there is no due date) → bucket. Not-yet-due bills go to 0-30. */
export function ageingBucket(days: number): AgeingBucket {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso.slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(toIso.slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

export function addDays(iso: string, n: number): string {
  const dt = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export interface PlBalance {
  ledgerId: string;
  /** Signed closing balance, Dr positive. */
  balance: Dec;
}

/**
 * Year-end close: reverse every income / expense ledger balance so it starts the next year at zero and
 * carry the net to Reserves & Surplus. Profit (credit balance overall) ends up as a credit to reserves.
 */
export function yearCloseEntries(pl: PlBalance[], reservesLedgerId: string) {
  const lines = pl
    .filter((r) => !money(r.balance).eq(0))
    .map((r) => {
      const b = money(r.balance);
      return b.gt(0) ? { ledgerId: r.ledgerId, credit: b } : { ledgerId: r.ledgerId, debit: b.negated() };
    });
  const net = sum(pl.map((r) => money(r.balance))); // Dr positive: net > 0 = loss
  const profit = net.negated();
  if (!profit.eq(0)) lines.push(profit.gt(0) ? { ledgerId: reservesLedgerId, credit: profit } : { ledgerId: reservesLedgerId, debit: profit.negated() });
  return { lines, profit };
}

export interface AllocationCheck {
  /** Amount already settled on the bill by posted vouchers. */
  allocated: DecInput;
  billAmount: DecInput;
  requested: DecInput;
}

/** A bill can never be settled for more than it is worth. Returns the outstanding left after this allocation. */
export function checkAllocation(c: AllocationCheck, refNo: string): Dec {
  const req = money(c.requested);
  if (req.lte(0)) throw new EngineError(`Allocation against ${refNo} must be greater than 0.`);
  const open = money(c.billAmount).minus(money(c.allocated));
  if (req.gt(open)) throw new EngineError(`Bill ${refNo} has only ${open.toFixed(2)} outstanding; cannot settle ${req.toFixed(2)}.`);
  return open.minus(req);
}
