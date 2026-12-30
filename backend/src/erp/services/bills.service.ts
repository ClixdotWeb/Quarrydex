import { Injectable, NotFoundException } from '@nestjs/common';
import { BillSide, Ledger, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PostingService, Tx, businessToday, dateString } from '../core/posting.service';
import { addDays, ageingBucket, checkAllocation, daysBetween } from '../engine/accounting';
import { Dec, EngineError, ZERO, d, money, sum } from '../engine/decimal';

export interface AllocationInput {
  ledgerId: string;
  billRefId: string;
  amount: string | number;
}

const iso = (dt: Date) => dt.toISOString().slice(0, 10);

/**
 * Bill-by-bill outstanding. A sales invoice / purchase bill / opening balance raises a bill (BillRef) on a
 * bill-wise party ledger; receipts, payments, journals and notes settle it (BillAllocation). Only POSTED
 * vouchers count, so cancelling a receipt re-opens its bills automatically. Whatever part of a party's
 * balance is not tied to a bill is "On Account".
 */
@Injectable()
export class BillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
  ) {}

  /** Raises a bill for a voucher on a bill-wise ledger (no-op for other ledgers). */
  async raise(tx: Tx, a: { companyId: string; ledger: Ledger; voucherId: string; refNo: string; date: Date; side: BillSide; amount: Dec }) {
    if (!a.ledger.billWise || a.amount.lte(0)) return null;
    const due = a.ledger.creditDays ? new Date(addDays(iso(a.date), a.ledger.creditDays) + 'T00:00:00Z') : null;
    return tx.billRef.create({
      data: { companyId: a.companyId, ledgerId: a.ledger.id, voucherId: a.voucherId, refType: 'NEW_REF', refNo: a.refNo, date: a.date, dueDate: due, side: a.side, amount: money(a.amount) },
    });
  }

  /** Amount settled on each bill by posted vouchers (optionally up to a date). */
  async allocatedOn(db: Tx | PrismaService, refIds: string[], asOf?: string): Promise<Map<string, Dec>> {
    if (!refIds.length) return new Map();
    const dateFilter = asOf ? Prisma.sql`AND a.date <= ${asOf}::date` : Prisma.empty;
    const rows = await db.$queryRaw<{ id: string; amt: any }[]>`
      SELECT a."billRefId" AS id, SUM(a.amount) AS amt FROM bill_allocations a
      JOIN vouchers v ON v.id = a."voucherId" AND v.status = 'POSTED'
      WHERE a."billRefId" IN (${Prisma.join(refIds)}) ${dateFilter}
      GROUP BY a."billRefId"`;
    return new Map(rows.map((r) => [r.id, d(r.amt)]));
  }

  /**
   * Settles bills from a voucher being posted. Each allocation must be on a ledger this voucher moves, on the
   * opposite side of the bill (a receivable is settled by a credit to the customer), and never more than is
   * open. Bill rows are locked so two receipts cannot both take the last rupee.
   */
  async allocate(
    tx: Tx,
    companyId: string,
    voucher: { id: string; date: Date; entries: { ledgerId: string; debitAmount: any; creditAmount: any }[] },
    allocations: AllocationInput[] | undefined,
  ) {
    if (!allocations?.length) return;
    const refIds = [...new Set(allocations.map((a) => a.billRefId))];
    await tx.$queryRaw`SELECT id FROM bill_refs WHERE id IN (${Prisma.join(refIds)}) FOR UPDATE`;
    const refs = await tx.billRef.findMany({ where: { id: { in: refIds }, companyId }, include: { voucher: { select: { status: true } } } });
    if (refs.length !== refIds.length) throw new EngineError('A bill to settle does not exist in this company.');
    const already = await this.allocatedOn(tx, refIds);
    const usedPerRef = new Map<string, Dec>();
    const usedPerLedgerSide = new Map<string, Dec>();

    for (const a of allocations) {
      const ref = refs.find((r) => r.id === a.billRefId)!;
      if (ref.ledgerId !== a.ledgerId) throw new EngineError(`Bill ${ref.refNo} belongs to another ledger.`);
      if (ref.voucher && ref.voucher.status !== 'POSTED') throw new EngineError(`Bill ${ref.refNo} was cancelled.`);
      const lines = voucher.entries.filter((e) => e.ledgerId === a.ledgerId);
      if (!lines.length) throw new EngineError(`Bill ${ref.refNo}: this entry does not touch that party.`);
      // DR bill (receivable) is settled by a credit on the party; CR bill (payable) by a debit.
      const available = ref.side === 'DR' ? sum(lines.map((e) => d(e.creditAmount))) : sum(lines.map((e) => d(e.debitAmount)));
      if (available.lte(0)) {
        throw new EngineError(`Bill ${ref.refNo} is ${ref.side === 'DR' ? 'receivable' : 'payable'}; this entry must ${ref.side === 'DR' ? 'credit' : 'debit'} the party to settle it.`);
      }
      const amt = money(a.amount);
      const prev = (already.get(ref.id) ?? ZERO).plus(usedPerRef.get(ref.id) ?? ZERO);
      checkAllocation({ billAmount: ref.amount, allocated: prev, requested: amt }, ref.refNo);
      usedPerRef.set(ref.id, (usedPerRef.get(ref.id) ?? ZERO).plus(amt));
      const k = `${a.ledgerId}|${ref.side}`;
      const used = (usedPerLedgerSide.get(k) ?? ZERO).plus(amt);
      if (used.gt(available)) throw new EngineError(`Bills settled (${used.toFixed(2)}) exceed the amount of this entry for the party (${available.toFixed(2)}).`);
      usedPerLedgerSide.set(k, used);
      await tx.billAllocation.create({ data: { companyId, billRefId: ref.id, voucherId: voucher.id, ledgerId: a.ledgerId, amount: amt, date: voucher.date } });
    }
  }

  /**
   * Keeps one OPENING bill per bill-wise ledger equal to its opening balance. Refuses to shrink it below
   * what receipts / payments have already settled against it.
   */
  async syncOpening(tx: Tx, ledger: Ledger) {
    const existing = await tx.billRef.findFirst({ where: { ledgerId: ledger.id, refType: 'OPENING' } });
    const bal = money(ledger.openingBalance);
    const settled = existing ? ((await this.allocatedOn(tx, [existing.id])).get(existing.id) ?? ZERO) : ZERO;
    const side: BillSide = bal.gte(0) ? 'DR' : 'CR';
    if (!ledger.billWise || bal.eq(0)) {
      if (existing && settled.gt(0)) throw new EngineError(`The opening bill of ${ledger.name} is already settled by ${settled.toFixed(2)}; it cannot be removed.`);
      if (existing) await tx.billRef.delete({ where: { id: existing.id } });
      return;
    }
    if (existing) {
      if (existing.side !== side && settled.gt(0)) throw new EngineError(`The opening bill of ${ledger.name} is already settled; its Dr/Cr side cannot change.`);
      if (bal.abs().lt(settled)) throw new EngineError(`${settled.toFixed(2)} of the opening balance of ${ledger.name} is already settled; it cannot go below that.`);
      await tx.billRef.update({ where: { id: existing.id }, data: { amount: bal.abs(), side, date: await this.booksStart(tx, ledger) } });
      return;
    }
    await tx.billRef.create({
      data: { companyId: ledger.companyId, ledgerId: ledger.id, refType: 'OPENING', refNo: 'Opening balance', date: await this.booksStart(tx, ledger), side, amount: bal.abs() },
    });
  }

  /**
   * Date an opening balance belongs to (QD-019): the start of the first financial year; without years, the
   * earliest voucher or the day the ledger was created, whichever is earlier. Ageing of old dues then counts
   * from the start of the books, not from the day the ledger was typed in.
   */
  private async booksStart(tx: Tx, ledger: Ledger): Promise<Date> {
    const fy = await tx.financialYear.findFirst({ where: { companyId: ledger.companyId }, orderBy: { startDate: 'asc' }, select: { startDate: true } });
    if (fy) return fy.startDate;
    const first = await tx.voucher.findFirst({ where: { companyId: ledger.companyId }, orderBy: { date: 'asc' }, select: { date: true } });
    const created = new Date(iso(ledger.createdAt) + 'T00:00:00Z');
    return first && first.date < created ? first.date : created;
  }

  /** Open bills of one party (for the allocation panel), oldest first. */
  async openBills(companyId: string, ledgerId: string) {
    const ledger = await this.prisma.ledger.findFirst({ where: { id: ledgerId, companyId } });
    if (!ledger) throw new NotFoundException('Ledger not found.');
    const refs = await this.prisma.billRef.findMany({
      where: { companyId, ledgerId, OR: [{ voucherId: null }, { voucher: { status: 'POSTED' } }] },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
      include: { voucher: { select: { voucherNumber: true } } },
    });
    const alloc = await this.allocatedOn(this.prisma, refs.map((r) => r.id));
    const t = businessToday();
    return {
      ledgerId,
      ledger: ledger.name,
      billWise: ledger.billWise,
      bills: refs
        .map((r) => {
          const settled = alloc.get(r.id) ?? ZERO;
          return {
            id: r.id,
            refNo: r.refNo,
            refType: r.refType,
            voucherNumber: r.voucher?.voucherNumber ?? null,
            date: iso(r.date),
            dueDate: r.dueDate ? iso(r.dueDate) : null,
            side: r.side,
            amount: money(r.amount),
            settled,
            outstanding: money(r.amount).minus(settled),
            overdueDays: daysBetween(iso(r.dueDate ?? r.date), t),
          };
        })
        .filter((b) => b.outstanding.gt(0)),
    };
  }

  /**
   * Outstanding report: per bill-wise party, the open bills with ageing, plus "On Account" = the part of
   * the ledger balance not tied to an open bill (old receipts, advances). Bills + On Account = ledger balance.
   */
  async outstanding(companyId: string, q: { side?: string; asOf?: string }) {
    const side: BillSide = q.side === 'CR' ? 'CR' : 'DR';
    const asOf = dateString(q.asOf ?? businessToday(), 'asOf');
    const ledgers = await this.prisma.ledger.findMany({
      where: { companyId, billWise: true, nature: side === 'DR' ? 'CUSTOMER' : 'SUPPLIER' },
      orderBy: { name: 'asc' },
    });
    if (!ledgers.length) return { side, asOf, parties: [], totals: { outstanding: ZERO, onAccount: ZERO, balance: ZERO, buckets: {} } };
    const balRows = await this.prisma.$queryRaw<{ id: string; bal: any }[]>`
      SELECT l.id, l."openingBalance" + COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS bal
      FROM ledgers l
      LEFT JOIN voucher_entries e ON e."ledgerId" = l.id AND e.date <= ${asOf}::date
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED')
      WHERE l.id IN (${Prisma.join(ledgers.map((l) => l.id))})
      GROUP BY l.id`;
    const bal = new Map(balRows.map((r) => [r.id, d(r.bal)]));
    const refs = await this.prisma.billRef.findMany({
      where: { companyId, ledgerId: { in: ledgers.map((l) => l.id) }, date: { lte: new Date(asOf + 'T00:00:00Z') }, OR: [{ voucherId: null }, { voucher: { status: 'POSTED' } }] },
      orderBy: { date: 'asc' },
    });
    const alloc = await this.allocatedOn(this.prisma, refs.map((r) => r.id), asOf);
    const sign = side === 'DR' ? 1 : -1; // receivables are Dr balances, payables Cr
    const emptyBuckets = () => ({ '0-30': ZERO, '31-60': ZERO, '61-90': ZERO, '90+': ZERO }) as Record<string, Dec>;
    const totals = { outstanding: ZERO, onAccount: ZERO, balance: ZERO, buckets: emptyBuckets() };
    const parties = ledgers
      .map((l) => {
        const buckets = emptyBuckets();
        const bills = refs
          .filter((r) => r.ledgerId === l.id)
          .map((r) => {
            const open = money(r.amount).minus(alloc.get(r.id) ?? ZERO);
            const signed = r.side === side ? open : open.negated(); // a payable bill on a customer reduces what they owe
            const days = daysBetween(iso(r.dueDate ?? r.date), asOf);
            const bucket = ageingBucket(days);
            return { id: r.id, refNo: r.refNo, date: iso(r.date), dueDate: r.dueDate ? iso(r.dueDate) : null, amount: money(r.amount), outstanding: signed, overdueDays: days, bucket };
          })
          .filter((b) => !b.outstanding.eq(0));
        for (const b of bills) buckets[b.bucket] = buckets[b.bucket].plus(b.outstanding);
        const balance = (bal.get(l.id) ?? ZERO).times(sign);
        const outstanding = sum(bills.map((b) => b.outstanding));
        const onAccount = balance.minus(outstanding);
        return { ledgerId: l.id, ledger: l.name, creditDays: l.creditDays, balance, outstanding, onAccount, buckets, bills };
      })
      .filter((p) => !p.balance.eq(0) || p.bills.length);
    for (const p of parties) {
      totals.outstanding = totals.outstanding.plus(p.outstanding);
      totals.onAccount = totals.onAccount.plus(p.onAccount);
      totals.balance = totals.balance.plus(p.balance);
      for (const k of Object.keys(p.buckets)) totals.buckets[k] = totals.buckets[k].plus(p.buckets[k]);
    }
    return { side, asOf, parties, totals };
  }

  /**
   * One-time setup for data entered before bill-wise existed: an OPENING bill per party opening balance, and a
   * bill for every posted sales invoice / purchase. Old receipts and payments are NOT matched to bills
   * (that needs the client's decision); they show as On Account and can be matched later.
   */
  async backfill(tx: Tx, companyId: string) {
    const ledgers = await tx.ledger.findMany({ where: { companyId, billWise: true } });
    for (const l of ledgers) if (!money(l.openingBalance).eq(0)) await this.syncOpening(tx, l);
    const invoices = await tx.salesInvoice.findMany({
      where: { companyId, voucher: { status: 'POSTED', billRefs: { none: {} } } },
      include: { customerLedger: true },
    });
    for (const inv of invoices) {
      await this.raise(tx, { companyId, ledger: inv.customerLedger, voucherId: inv.voucherId, refNo: inv.invoiceNumber, date: inv.date, side: 'DR', amount: d(inv.totalAmount) });
    }
    const purchases = await tx.voucher.findMany({
      where: { companyId, voucherType: 'PURCHASE', status: 'POSTED', billRefs: { none: {} } },
      include: { entries: { include: { ledger: true } } },
    });
    for (const p of purchases) {
      const sup = p.entries.find((e) => e.ledger.nature === 'SUPPLIER' && d(e.creditAmount).gt(0));
      if (sup) await this.raise(tx, { companyId, ledger: sup.ledger, voucherId: p.id, refNo: p.referenceNo || p.voucherNumber, date: p.date, side: 'CR', amount: d(sup.creditAmount) });
    }
  }
}
