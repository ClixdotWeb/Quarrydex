import { Injectable } from '@nestjs/common';
import { DivisionCode, Item, ItemMovementType, LedgerNature, Prisma, VoucherType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { stockInward, stockOutward } from '../engine/costing';
import { Dec, DecInput, EngineError, d } from '../engine/decimal';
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
};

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
}

/** Mutable per-transaction stock state, so an item used twice in one voucher stays consistent. */
export class StockBook {
  private readonly state = new Map<string, { item: Item; qty: Dec; value: Dec }>();
  constructor(
    private readonly tx: Tx,
    private readonly companyId: string,
  ) {}

  /** Locks the item rows (SELECT ... FOR UPDATE) so concurrent vouchers cannot oversell or corrupt averages. */
  async load(itemIds: string[]) {
    const ids = [...new Set(itemIds)].filter((id) => !this.state.has(id));
    if (!ids.length) return;
    await this.tx.$queryRaw`SELECT id FROM items WHERE id IN (${Prisma.join(ids)}) AND "companyId" = ${this.companyId} FOR UPDATE`;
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

  async ledgers(tx: Tx, companyId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = await tx.ledger.findMany({ where: { id: { in: unique }, companyId } });
    if (rows.length !== unique.length) throw new EngineError('One or more ledgers do not exist in this company.');
    const inactive = rows.find((l) => !l.isActive);
    if (inactive) throw new EngineError(`Ledger ${inactive.name} is inactive.`);
    return new Map(rows.map((l) => [l.id, l]));
  }

  /**
   * Cancel (never delete): the voucher stays, marked CANCELLED, and drops out of every report.
   * Stock vouchers also roll their item movements back. That is only exact when nothing moved those
   * items afterwards, so in that case the later entries must be cancelled first (latest first).
   */
  async cancelVoucher(tx: Tx, companyId: string, voucherId: string, userId: string, reason: string) {
    const v = await tx.voucher.findFirst({ where: { id: voucherId, companyId }, include: { movements: true } });
    if (!v) throw new EngineError('Voucher not found.');
    if (v.status === 'CANCELLED') throw new EngineError(`${v.voucherNumber} is already cancelled.`);
    if (!reason?.trim()) throw new EngineError('A reason is required to cancel a voucher.');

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
    return tx.voucher.update({
      where: { id: v.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledById: userId, cancelReason: reason.trim() },
    });
  }

  async postVoucher(tx: Tx, a: PostVoucherArgs) {
    const { entries, total } = validateEntries(a.entries);
    const merged = mergeEntries(entries);
    const ledgerMap = await this.ledgers(tx, a.companyId, merged.map((e) => e.ledgerId));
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

    const voucherNumber = await this.nextNumber(tx, a.companyId, `V_${a.voucherType}`, VOUCHER_PREFIX[a.voucherType]);
    return tx.voucher.create({
      data: {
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
          })),
        },
      },
      include: { entries: { orderBy: { lineNo: 'asc' } } },
    });
  }
}
