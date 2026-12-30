import { createHash } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DivisionCode, Item, ItemMovementType, LedgerNature, Prisma, VoucherType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { stockInward, stockOutward } from '../engine/costing';
import { Dec, DecInput, EngineError, IdempotencyConflictError, PeriodLockedError, WarningsError, d, money } from '../engine/decimal';
import { AccountingSettings, readSettings } from './accounting-settings';
import { EntryInput, mergeEntries, validateEntries } from '../engine/posting';

export type Tx = Prisma.TransactionClient;

const VOUCHER_PREFIX: Record<VoucherType, string> = {
  PURCHASE: 'PUR-',
  SALES: 'SAL-',
  PAYMENT: 'PAY-',
  RECEIPT: 'RCT-',
  JOURNAL: 'JV-',
  CONTRA: 'CON-',
  PRODUCTION: 'PRD-',
  CREDIT_NOTE: 'CN-',
  DEBIT_NOTE: 'DN-',
  STOCK_ADJUSTMENT: 'ADJ-',
  YEAR_CLOSE: 'YC-',
};

/** Client-supplied Idempotency-Key + a hash of the request body. */
export interface Idem {
  key: string;
  hash: string;
}

export function makeIdem(key: string | undefined, body: unknown): Idem | undefined {
  const k = key?.trim();
  if (!k) return undefined;
  if (k.length > 100) throw new EngineError('Idempotency-Key is too long (max 100 characters).');
  return { key: k, hash: createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex') };
}

const isoDate = (dt: Date) => dt.toISOString().slice(0, 10);

/** Business day in the plant's timezone (IST by default), not UTC: entries before 05:30 IST belong to today. */
export function businessToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.BUSINESS_TZ || 'Asia/Kolkata' }).format(new Date());
}

/** Validates 'YYYY-MM-DD' (defaults to the business day) and returns it as a string. */
export function dateString(value: string | undefined, field = 'date'): string {
  if (!value) return businessToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new EngineError(`${field} must be YYYY-MM-DD.`);
  const dt = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== value) throw new EngineError(`${field} is not a real date.`);
  return value;
}

/**
 * 'YYYY-MM-DD' → UTC-midnight Date, for Prisma client queries on @db.Date columns.
 * Raw SQL must NOT use this (a JS Date is sent as timestamptz and shifts by the session timezone);
 * raw SQL uses dateString(...) with an explicit ::date cast.
 */
export function parseDate(value: string | undefined, field = 'date'): Date {
  return new Date(dateString(value, field) + 'T00:00:00Z');
}

export interface PostVoucherArgs {
  companyId: string;
  divisionId: string;
  voucherType: VoucherType;
  date: Date;
  narration?: string;
  referenceNo?: string;
  entries: EntryInput[];
  createdById?: string;
  /** Only purchase / production / sales / opening may touch STOCK ledgers (keeps them equal to item valuation). */
  allowStockLedgers?: boolean;
  /**
   * Amount shown for the voucher (Day Book etc.). Defaults to total debits. A sales voucher shows the
   * invoice total, not invoice + cost-of-goods lines.
   */
  displayAmount?: Dec;
  idem?: Idem;
  instrumentNo?: string;
  instrumentDate?: Date;
  /** Business warnings found by the caller (duplicate bill, production cost not booked...). */
  warnings?: string[];
  /** The user has seen the warnings and wants to save anyway. */
  confirmWarnings?: boolean;
  /** Year-end close only: may post on a locked date. */
  systemPosting?: boolean;
}

/** Mutable per-transaction stock state, so an item used twice in one voucher stays consistent. */
export class StockBook {
  private readonly state = new Map<string, { item: Item; qty: Dec; value: Dec }>();
  constructor(
    private readonly tx: Tx,
    private readonly companyId: string,
  ) {}

  /** Locks the item rows (SELECT ... FOR UPDATE) so concurrent vouchers cannot oversell or corrupt averages. */
  async load(itemIds: string[], opts: { lock?: boolean } = {}) {
    const ids = [...new Set(itemIds)].filter((id) => !this.state.has(id));
    if (!ids.length) return;
    // Previews read without locking (QD-032); anything that posts locks the rows.
    if (opts.lock !== false) await this.tx.$queryRaw`SELECT id FROM items WHERE id IN (${Prisma.join(ids)}) AND "companyId" = ${this.companyId} FOR UPDATE`;
    const items = await this.tx.item.findMany({ where: { id: { in: ids }, companyId: this.companyId } });
    if (items.length !== ids.length) throw new EngineError('One or more items do not exist in this company.');
    for (const it of items) {
      if (!it.isActive) throw new EngineError(`Item ${it.name} is inactive.`);
      this.state.set(it.id, { item: it, qty: d(it.currentStock), value: d(it.stockValue) });
    }
  }

  item(id: string): Item {
    const s = this.state.get(id);
    if (!s) throw new EngineError('Item not loaded.');
    return s.item;
  }

  /**
   * Values that a sequence of outward movements would take, in order, without changing anything.
   * Used to build the voucher before the movements are written; move() then reproduces the same values.
   */
  priceOutflows(lines: { itemId: string; qty: DecInput }[]): Dec[] {
    const sim = new Map<string, { qty: Dec; value: Dec }>();
    return lines.map((l) => {
      const s = this.state.get(l.itemId)!;
      const cur = sim.get(l.itemId) ?? { qty: s.qty, value: s.value };
      const r = stockOutward(cur, l.qty, s.item.name);
      sim.set(l.itemId, r.after);
      return r.value;
    });
  }

  async move(
    id: string,
    dir: 'in' | 'out',
    q: DecInput,
    inValue: DecInput | null,
    meta: { date: Date; type: ItemMovementType; voucherId?: string; batchId?: string },
  ) {
    const s = this.state.get(id)!;
    const r =
      dir === 'in'
        ? stockInward({ qty: s.qty, value: s.value }, q, inValue ?? 0)
        : stockOutward({ qty: s.qty, value: s.value }, q, s.item.name);
    s.qty = r.after.qty;
    s.value = r.after.value;
    await this.tx.item.update({
      where: { id },
      data: { currentStock: s.qty, stockValue: s.value, avgCost: r.avgCost },
    });
    await this.tx.itemMovement.create({
      data: {
        companyId: this.companyId,
        itemId: id,
        date: meta.date,
        type: meta.type,
        qtyIn: dir === 'in' ? r.qty : 0,
        qtyOut: dir === 'out' ? r.qty : 0,
        value: r.value,
        rate: r.rate,
        balanceQty: s.qty,
        balanceValue: s.value,
        voucherId: meta.voucherId,
        batchId: meta.batchId,
      },
    });
    return r;
  }
}

@Injectable()
export class PostingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs fn in a transaction; retries once on serialization/deadlock conflicts. */
  async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(fn, { timeout: 20000, maxWait: 10000 });
      } catch (e: any) {
        const retryable = e?.code === 'P2034' || /deadlock detected/i.test(e?.message ?? '');
        if (!retryable || attempt >= 2) throw e;
      }
    }
  }

  async nextNumber(tx: Tx, companyId: string, type: string, prefix: string) {
    const seq = await tx.numberSequence.upsert({
      where: { companyId_type: { companyId, type } },
      create: { companyId, type, prefix, nextNumber: 2, padLength: 6 },
      update: { nextNumber: { increment: 1 } },
    });
    return `${seq.prefix}${String(seq.nextNumber - 1).padStart(seq.padLength, '0')}`;
  }

  async division(tx: Tx, companyId: string, idOrCode: string | undefined, fallback: DivisionCode) {
    const key = idOrCode || fallback;
    const div = await tx.division.findFirst({
      where: {
        companyId,
        OR: [{ id: key }, ...(Object.values(DivisionCode).includes(key as DivisionCode) ? [{ code: key as DivisionCode }] : [])],
      },
    });
    if (!div) throw new EngineError(`Division ${key} does not exist in this company.`);
    return div;
  }

  async ledgerByKey(tx: Tx, companyId: string, systemKey: string) {
    const l = await tx.ledger.findUnique({ where: { companyId_systemKey: { companyId, systemKey } } });
    if (!l) throw new EngineError(`Required ledger "${systemKey}" is missing in this company's chart of accounts.`);
    return l;
  }

  async ledgers(tx: Tx, companyId: string, ids: string[], allowInactive = false) {
    const unique = [...new Set(ids)];
    const rows = await tx.ledger.findMany({ where: { id: { in: unique }, companyId } });
    if (rows.length !== unique.length) throw new EngineError('One or more ledgers do not exist in this company.');
    const inactive = allowInactive ? undefined : rows.find((l) => !l.isActive);
    if (inactive) throw new EngineError(`Ledger ${inactive.name} is inactive.`);
    return new Map(rows.map((l) => [l.id, l]));
  }

  async settings(tx: Tx, companyId: string): Promise<AccountingSettings> {
    const c = await tx.company.findUnique({ where: { id: companyId }, select: { accountingSettings: true } });
    return readSettings(c?.accountingSettings);
  }

  /**
   * Period rules for a voucher date: never on/before the company's lock date, never inside a CLOSED
   * financial year, and (once any financial year exists) always inside one. Returns the year id.
   */
  async guardDate(tx: Tx, companyId: string, date: Date, opts: { cancel?: boolean; systemPosting?: boolean } = {}): Promise<string | null> {
    const c = await tx.company.findUnique({ where: { id: companyId }, select: { lockedUpTo: true } });
    const day = isoDate(date);
    if (!opts.systemPosting && c?.lockedUpTo && date.getTime() <= c.lockedUpTo.getTime()) {
      throw new PeriodLockedError(`Books are locked up to ${isoDate(c.lockedUpTo)}; ${day} cannot be ${opts.cancel ? 'changed' : 'posted'}.`);
    }
    const fy = await tx.financialYear.findFirst({ where: { companyId, startDate: { lte: date }, endDate: { gte: date } } });
    if (fy) {
      if (fy.status === 'CLOSED' && !opts.systemPosting) throw new PeriodLockedError(`Financial year ${fy.name} is closed; ${day} cannot be ${opts.cancel ? 'changed' : 'posted'}.`);
      return fy.id;
    }
    if (!opts.cancel && (await tx.financialYear.count({ where: { companyId } }))) {
      throw new EngineError(`No financial year covers ${day}. Create it in Accounts → Financial years first.`);
    }
    return null;
  }

  /** Audit trail row (who / when / what, before → after). */
  async audit(
    tx: Tx | PrismaService,
    a: { companyId: string; userId?: string | null; action: string; module: string; recordId?: string | null; oldValue?: unknown; newValue?: unknown },
  ) {
    const str = (v: unknown) => (v === undefined || v === null ? null : typeof v === 'string' ? v : JSON.stringify(v));
    await tx.auditLog.create({
      data: {
        companyId: a.companyId,
        userId: a.userId ?? null,
        action: a.action,
        module: a.module,
        recordId: a.recordId ?? null,
        oldValue: str(a.oldValue),
        newValue: str(a.newValue),
      },
    });
  }

  /**
   * Idempotent create: the same key returns the voucher already saved (double click, network retry);
   * the same key with a different body is refused. `load` turns a voucher id into the response.
   */
  async idempotent<T>(companyId: string, idem: Idem | undefined, load: (voucherId: string) => Promise<T>, create: () => Promise<T>): Promise<T> {
    if (!idem) return create();
    const replay = async () => {
      const prior = await this.prisma.voucher.findUnique({ where: { companyId_idempotencyKey: { companyId, idempotencyKey: idem.key } } });
      if (!prior) return null;
      if (prior.requestHash !== idem.hash) throw new IdempotencyConflictError();
      return load(prior.id);
    };
    const first = await replay();
    if (first !== null) return first;
    try {
      return await create();
    } catch (e: any) {
      const target = String(e?.meta?.target ?? '');
      if (e?.code === 'P2002' && target.includes('idempotencyKey')) {
        const again = await replay();
        if (again !== null) return again;
      }
      throw e;
    }
  }

  /** Signed (Dr +) balance of ledgers over all posted vouchers, including the books-beginning opening. */
  async currentBalances(tx: Tx, companyId: string, ledgerIds: string[]): Promise<Map<string, Dec>> {
    if (!ledgerIds.length) return new Map();
    const rows = await tx.$queryRaw<{ id: string; bal: any }[]>`
      SELECT l.id, l."openingBalance" + COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS bal
      FROM ledgers l
      LEFT JOIN voucher_entries e ON e."ledgerId" = l.id
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED')
      WHERE l."companyId" = ${companyId} AND l.id IN (${Prisma.join(ledgerIds)})
      GROUP BY l.id`;
    return new Map(rows.map((r) => [r.id, d(r.bal)]));
  }

  /**
   * For each ledger: the lowest closing balance on the given day or any later day (posted vouchers only).
   * Adding a new entry dated `day` changes every one of those balances by the same amount.
   */
  async lowestBalanceFrom(tx: Tx, companyId: string, ledgerIds: string[], day: string): Promise<Map<string, Dec>> {
    if (!ledgerIds.length) return new Map();
    const base = await tx.$queryRaw<{ id: string; bal: any }[]>`
      SELECT l.id, l."openingBalance" + COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS bal
      FROM ledgers l
      LEFT JOIN voucher_entries e ON e."ledgerId" = l.id AND e.date <= ${day}::date
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED')
      WHERE l."companyId" = ${companyId} AND l.id IN (${Prisma.join(ledgerIds)})
      GROUP BY l.id`;
    const later = await tx.$queryRaw<{ id: string; date: Date; net: any }[]>`
      SELECT e."ledgerId" AS id, e.date, SUM(e."debitAmount" - e."creditAmount") AS net
      FROM voucher_entries e JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED'
      WHERE e."companyId" = ${companyId} AND e."ledgerId" IN (${Prisma.join(ledgerIds)}) AND e.date > ${day}::date
      GROUP BY e."ledgerId", e.date ORDER BY e.date`;
    const out = new Map<string, Dec>();
    for (const r of base) {
      let run = d(r.bal);
      let low = run;
      for (const x of later.filter((y) => y.id === r.id)) {
        run = run.plus(d(x.net));
        if (run.lt(low)) low = run;
      }
      out.set(r.id, low);
    }
    return out;
  }

  /**
   * Cancel (never delete): the voucher stays, marked CANCELLED, and drops out of every report.
   * Stock vouchers also roll their item movements back. That is only exact when nothing moved those
   * items afterwards, so in that case the later entries must be cancelled first (latest first).
   */
  async cancelVoucher(tx: Tx, companyId: string, voucherId: string, userId: string, reason: string) {
    const v = await tx.voucher.findFirst({ where: { id: voucherId, companyId }, include: { movements: true } });
    if (!v) throw new NotFoundException('Voucher not found.');
    if (v.status === 'CANCELLED') throw new EngineError(`${v.voucherNumber} is already cancelled.`);
    if (!reason?.trim()) throw new EngineError('A reason is required to cancel a voucher.');
    if (v.voucherType === 'YEAR_CLOSE') throw new EngineError('A year-end closing entry is removed by reopening the financial year (Accounts → Financial years).');
    await this.guardDate(tx, companyId, v.date, { cancel: true });
    // Bills raised by this voucher that other posted vouchers have already settled.
    const settled = await tx.billAllocation.findFirst({
      where: { billRef: { voucherId: v.id }, voucherId: { not: v.id }, voucher: { status: 'POSTED' } },
      include: { voucher: { select: { voucherNumber: true } }, billRef: { select: { refNo: true } } },
    });
    if (settled) {
      throw new EngineError(`Bill ${settled.billRef.refNo} is already settled by ${settled.voucher.voucherNumber}. Cancel that first.`);
    }

    if (v.movements.length) {
      const itemIds = [...new Set(v.movements.map((m) => m.itemId))];
      const book = new StockBook(tx, companyId);
      await book.load(itemIds); // row locks
      const lastSeq = Math.max(...v.movements.map((m) => m.seq));
      const later = await tx.itemMovement.findFirst({
        where: {
          itemId: { in: itemIds },
          seq: { gt: lastSeq },
          OR: [{ voucherId: null }, { voucher: { status: 'POSTED', id: { not: v.id } } }],
        },
        include: { item: { select: { name: true } }, voucher: { select: { voucherNumber: true } } },
        orderBy: { seq: 'desc' },
      });
      if (later) {
        throw new EngineError(
          `${later.item.name} has a later stock entry (${later.voucher?.voucherNumber ?? 'opening'}). Cancel the later entries first, newest first.`,
        );
      }
      const items = await tx.item.findMany({ where: { id: { in: itemIds } } });
      for (const it of items) {
        let q = d(it.currentStock);
        let val = d(it.stockValue);
        for (const m of v.movements.filter((x) => x.itemId === it.id)) {
          const inbound = d(m.qtyIn).gt(0);
          q = inbound ? q.minus(d(m.qtyIn)) : q.plus(d(m.qtyOut));
          val = inbound ? val.minus(d(m.value)) : val.plus(d(m.value));
        }
        if (q.lt(0) || val.lt(0)) throw new EngineError(`Cancelling would make ${it.name} stock negative.`);
        await tx.item.update({
          where: { id: it.id },
          data: { currentStock: q, stockValue: val, avgCost: q.gt(0) ? val.dividedBy(q).toDecimalPlaces(4) : 0 },
        });
      }
    }
    const out = await tx.voucher.update({
      where: { id: v.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledById: userId, cancelReason: reason.trim() },
    });
    await this.audit(tx, {
      companyId,
      userId,
      action: 'CANCEL',
      module: 'VOUCHER',
      recordId: v.id,
      oldValue: { voucherNumber: v.voucherNumber, status: 'POSTED', totalAmount: v.totalAmount },
      newValue: { status: 'CANCELLED', reason: reason.trim() },
    });
    return out;
  }

  async postVoucher(tx: Tx, a: PostVoucherArgs) {
    const { entries, total } = validateEntries(a.entries);
    const financialYearId = await this.guardDate(tx, a.companyId, a.date, { systemPosting: a.systemPosting });
    const ledgerMap = await this.ledgers(tx, a.companyId, entries.map((e) => e.ledgerId), a.systemPosting);
    // Cost centres: explicit ones must belong to this company; a vehicle's / machine's own ledger tags itself.
    const ccIds = [...new Set(entries.map((e) => e.costCentreId).filter(Boolean) as string[])];
    if (ccIds.length) {
      const n = await tx.costCentre.count({ where: { id: { in: ccIds }, companyId: a.companyId, isActive: true } });
      if (n !== ccIds.length) throw new EngineError('A cost centre does not exist in this company or is inactive.');
    }
    const memberCc = await tx.costCentre.findMany({
      where: { companyId: a.companyId, isActive: true, member: { ledgerId: { in: [...ledgerMap.keys()] } } },
      select: { id: true, member: { select: { ledgerId: true } } },
    });
    for (const e of entries) {
      if (!e.costCentreId) e.costCentreId = memberCc.find((c) => c.member?.ledgerId === e.ledgerId)?.id;
    }
    const merged = mergeEntries(entries);
    if (!a.allowStockLedgers) {
      const stock = merged.map((e) => ledgerMap.get(e.ledgerId)!).find((l) => l.nature === LedgerNature.STOCK);
      if (stock) {
        throw new EngineError(`${stock.name} is a stock ledger; it changes only through purchase, production or sales.`);
      }
    }
    // Lines without an explicit division follow their ledger's default division (Drilling → QUARRY, …).
    const defaults = [...new Set(merged.filter((e) => !e.divisionId).map((e) => ledgerMap.get(e.ledgerId)!.defaultDivision).filter(Boolean))] as DivisionCode[];
    if (defaults.length) {
      const divs = await tx.division.findMany({ where: { companyId: a.companyId, code: { in: defaults } } });
      for (const e of merged) {
        const code = ledgerMap.get(e.ledgerId)!.defaultDivision;
        if (!e.divisionId && code) e.divisionId = divs.find((d) => d.code === code)?.id;
      }
    }
    const divIds = [...new Set(merged.map((e) => e.divisionId).filter(Boolean) as string[])];
    if (divIds.length) {
      const n = await tx.division.count({ where: { id: { in: divIds }, companyId: a.companyId } });
      if (n !== divIds.length) throw new EngineError('An entry uses a division from another company.');
    }

    // Warnings: caller's + negative cash / bank (policy switch).
    const warnings = [...(a.warnings ?? [])];
    const settings = await this.settings(tx, a.companyId);
    if (settings.warnings.negativeCash) {
      const cashLines = merged.filter((e) => ['CASH', 'BANK'].includes(ledgerMap.get(e.ledgerId)!.nature) && e.credit.gt(0));
      if (cashLines.length) {
        // Lowest balance from the voucher's date onwards (a backdated payment can overdraw an earlier day) (QD-018).
        const low = await this.lowestBalanceFrom(tx, a.companyId, [...new Set(cashLines.map((e) => e.ledgerId))], isoDate(a.date));
        for (const [id, b] of low) {
          const net = merged.filter((e) => e.ledgerId === id).reduce((acc, e) => acc.plus(e.debit).minus(e.credit), d(0));
          const after = b.plus(net);
          if (after.lt(0)) warnings.push(`${ledgerMap.get(id)!.name} will go negative (${money(after).toFixed(2)}).`);
        }
      }
    }
    if (warnings.length && !a.confirmWarnings) throw new WarningsError(warnings);

    const voucherNumber = await this.nextNumber(tx, a.companyId, `V_${a.voucherType}`, VOUCHER_PREFIX[a.voucherType]);
    const created = await tx.voucher.create({
      data: {
        idempotencyKey: a.idem?.key,
        requestHash: a.idem?.hash,
        financialYearId,
        instrumentNo: a.instrumentNo,
        instrumentDate: a.instrumentDate,
        companyId: a.companyId,
        divisionId: a.divisionId,
        voucherType: a.voucherType,
        voucherNumber,
        date: a.date,
        narration: a.narration,
        referenceNo: a.referenceNo,
        totalAmount: a.displayAmount ?? total,
        createdById: a.createdById,
        entries: {
          create: merged.map((e, i) => ({
            companyId: a.companyId,
            divisionId: e.divisionId ?? a.divisionId,
            date: a.date,
            ledgerId: e.ledgerId,
            debitAmount: e.debit,
            creditAmount: e.credit,
            lineNo: i + 1,
            costCentreId: e.costCentreId,
          })),
        },
      },
      include: { entries: { orderBy: { lineNo: 'asc' } } },
    });
    await this.audit(tx, {
      companyId: a.companyId,
      userId: a.createdById,
      action: 'CREATE',
      module: 'VOUCHER',
      recordId: created.id,
      newValue: { voucherNumber, voucherType: a.voucherType, date: isoDate(a.date), totalAmount: created.totalAmount, warningsConfirmed: warnings.length ? warnings : undefined },
    });
    return created;
  }
}
