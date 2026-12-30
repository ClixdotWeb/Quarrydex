import { Dec, DecInput, EngineError, ZERO, money, sum } from './decimal';

export interface EntryInput {
  ledgerId: string;
  debit?: DecInput;
  credit?: DecInput;
  /** Overrides the voucher's division for this line (e.g. transport income → VEHICLE). */
  divisionId?: string;
  /** Vehicle / machine / site the line belongs to (cost-centre P&L). */
  costCentreId?: string;
}

export interface NormalizedEntry {
  ledgerId: string;
  debit: Dec;
  credit: Dec;
  divisionId?: string;
  costCentreId?: string;
}

/**
 * Double-entry rule: every line is one-sided and non-zero, and total debits equal total credits.
 * Returns the normalized (2 dp) lines and the voucher total.
 */
export function validateEntries(entries: EntryInput[]): { entries: NormalizedEntry[]; total: Dec } {
  if (!entries || entries.length < 2) throw new EngineError('A voucher needs at least two entries.');
  const normalized = entries.map((e, i) => {
    const debit = money(e.debit ?? 0);
    const credit = money(e.credit ?? 0);
    const line = i + 1;
    if (!e.ledgerId) throw new EngineError(`Line ${line}: ledger is required.`);
    if (debit.lt(0) || credit.lt(0)) throw new EngineError(`Line ${line}: amounts cannot be negative.`);
    if (debit.gt(0) && credit.gt(0)) throw new EngineError(`Line ${line}: a line is either debit or credit, not both.`);
    if (debit.eq(0) && credit.eq(0)) throw new EngineError(`Line ${line}: amount is zero.`);
    return { ledgerId: e.ledgerId, debit, credit, divisionId: e.divisionId, costCentreId: e.costCentreId };
  });
  const totalDr = sum(normalized.map((e) => e.debit));
  const totalCr = sum(normalized.map((e) => e.credit));
  if (!totalDr.eq(totalCr)) {
    throw new EngineError(
      `Debit (${totalDr.toFixed(2)}) and credit (${totalCr.toFixed(2)}) do not match; difference ${totalDr.minus(totalCr).abs().toFixed(2)}.`,
    );
  }
  return { entries: normalized, total: totalDr };
}

/** Merge lines on the same ledger + side + division (keeps vouchers built by the engine compact). */
export function mergeEntries(entries: NormalizedEntry[]): NormalizedEntry[] {
  const map = new Map<string, NormalizedEntry>();
  for (const e of entries) {
    const side = e.debit.gt(0) ? 'D' : 'C';
    const key = `${e.ledgerId}|${side}|${e.divisionId ?? ''}|${e.costCentreId ?? ''}`;
    const prev = map.get(key);
    if (prev) {
      prev.debit = prev.debit.plus(e.debit);
      prev.credit = prev.credit.plus(e.credit);
    } else {
      map.set(key, { ...e });
    }
  }
  return [...map.values()].filter((e) => !e.debit.eq(ZERO) || !e.credit.eq(ZERO));
}
