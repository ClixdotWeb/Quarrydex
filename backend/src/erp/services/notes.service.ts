import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReturnNoteKind } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErpUser } from '../common/erp-auth';
import { PostingService, StockBook, businessToday, dateString, makeIdem, parseDate } from '../core/posting.service';
import { CreateNoteDto, StockAdjustmentDto } from '../dto';
import { Dec, EngineError, ZERO, checkListSize, d, money, qty, rate, sum } from '../engine/decimal';
import { EntryInput } from '../engine/posting';
import { BillsService } from './bills.service';
import { TaxService } from './tax.service';
import { VouchersService } from './vouchers.service';

/**
 * Credit notes (sales return / allowance), debit notes (purchase return / claim) and stock adjustments.
 * All post through the same engine as every other voucher, move stock through StockBook and settle bills
 * through BillsService.
 */
@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
    private readonly bills: BillsService,
    private readonly tax: TaxService,
    private readonly vouchers: VouchersService,
  ) {}

  /**
   * Credit note to a customer.
   * With goods: Dr Sales (value) [+ Dr Output GST] / Cr Customer; Dr Stock / Cr Cost of Goods Sold at the cost the
   * goods left at (the original invoice's cost when given, else today's average), so stock and COGS reverse exactly.
   * Without goods (rate difference, discount): Dr Sales [+ Dr Output GST] / Cr Customer.
   */
  async createCreditNote(u: ErpUser, dto: CreateNoteDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (vid) => this.noteByVoucher(u.companyId, vid), () =>
      this.posting.run(async (tx) => {
        const date = parseDate(dto.date);
        const settings = await this.posting.settings(tx, u.companyId);
        const salesDiv = await this.posting.division(tx, u.companyId, 'SALES', 'SALES');
        const party = (await this.posting.ledgers(tx, u.companyId, [dto.partyLedgerId])).get(dto.partyLedgerId)!;
        if (!['CUSTOMER', 'CASH', 'BANK'].includes(party.nature)) throw new EngineError('A credit note is for a customer (or a cash / bank refund).');
        const salesLedger = await this.posting.ledgerByKey(tx, u.companyId, 'SALES');
        const cogsLedger = await this.posting.ledgerByKey(tx, u.companyId, 'COGS');
        const withGoods = dto.withGoods !== false;
        const book = new StockBook(tx, u.companyId);

        let lines: { itemId: string; qty: Dec; rate: Dec; amount: Dec; gstRate: Dec; hsn: string | null; costValue: Dec }[] = [];
        let taxable: Dec;
        if (withGoods) {
          if (!dto.lines?.length) throw new EngineError('Enter the items coming back.');
          await book.load(dto.lines.map((l) => l.itemId));
          const invoice = dto.againstInvoiceId
            ? await tx.salesInvoice.findFirst({ where: { id: dto.againstInvoiceId, companyId: u.companyId, voucher: { status: 'POSTED' } }, include: { items: true } })
            : null;
          if (dto.againstInvoiceId && !invoice) throw new EngineError('That sales invoice does not exist or is cancelled.');
          if (invoice && invoice.customerLedgerId !== party.id) throw new EngineError('That invoice belongs to another customer.');
          // One return at a time per invoice, and never more than sold − already returned (QD-001).
          if (invoice) await tx.$queryRaw`SELECT id FROM sales_invoices WHERE id = ${invoice.id} FOR UPDATE`;
          const returned = invoice ? await this.returnedQty(tx, 'invoice', invoice.id) : new Map<string, Dec>();
          const inThisNote = new Map<string, Dec>();
          lines = dto.lines.map((l) => {
            const item = book.item(l.itemId);
            if (item.category !== 'FINISHED_GOOD') throw new EngineError(`${item.name} is not a sold item.`);
            const q = qty(l.qty);
            const r = d(l.rate);
            if (q.lte(0) || r.lt(0)) throw new EngineError('Return quantity must be > 0 and rate ≥ 0.');
            let costRate = d(item.avgCost);
            if (invoice) {
              const sold = invoice.items.filter((x) => x.itemId === l.itemId);
              const soldQty = sum(sold.map((x) => d(x.qty)));
              if (!sold.length) throw new EngineError(`${item.name} is not on invoice ${invoice.invoiceNumber}.`);
              const before = (returned.get(l.itemId) ?? ZERO).plus(inThisNote.get(l.itemId) ?? ZERO);
              const left = soldQty.minus(before);
              if (q.gt(left)) {
                throw new EngineError(
                  `Only ${left} ${item.unit} of ${item.name} can still be returned on ${invoice.invoiceNumber} (billed ${soldQty}, already returned ${before}).`,
                );
              }
              inThisNote.set(l.itemId, (inThisNote.get(l.itemId) ?? ZERO).plus(q));
              costRate = rate(sum(sold.map((x) => d(x.costValue))).dividedBy(soldQty));
            }
            return { itemId: l.itemId, qty: q, rate: r, amount: money(q.times(r)), gstRate: this.tax.lineRate(settings, l.gstRate, item.gstRate), hsn: item.hsnCode, costValue: money(q.times(costRate)) };
          });
          taxable = sum(lines.map((l) => l.amount));
        } else {
          taxable = money(dto.amount ?? 0);
        }
        if (taxable.lte(0)) throw new EngineError('Credit note value must be greater than 0.');
        const taxLinesIn = withGoods
          ? lines.map((l) => ({ taxable: l.amount, rate: l.gstRate, hsnCode: l.hsn }))
          : [{ taxable, rate: this.tax.lineRate(settings, dto.gstRate, 0), hsnCode: null }];
        const tax = await this.tax.build(tx, u.companyId, settings, 'OUTPUT', party, taxLinesIn, -1);
        const grand = taxable.plus(tax.total);
        const entries: EntryInput[] = [
          { ledgerId: salesLedger.id, debit: taxable, divisionId: salesDiv.id },
          ...tax.entries,
          { ledgerId: party.id, credit: grand },
          ...lines
            .filter((l) => l.costValue.gt(0))
            .flatMap((l) => [
              { ledgerId: book.item(l.itemId).stockLedgerId, debit: l.costValue },
              { ledgerId: cogsLedger.id, credit: l.costValue, divisionId: salesDiv.id },
            ]),
        ];
        const voucher = await this.posting.postVoucher(tx, {
          companyId: u.companyId,
          divisionId: salesDiv.id,
          voucherType: 'CREDIT_NOTE',
          date,
          narration: `${withGoods ? 'Sales return' : 'Credit note'}${dto.againstRef ? ` against ${dto.againstRef}` : ''}: ${dto.reason}`,
          referenceNo: dto.againstRef,
          entries,
          createdById: u.userId,
          allowStockLedgers: withGoods,
          displayAmount: grand,
          idem,
          confirmWarnings: dto.confirmWarnings,
        });
        for (const l of lines) await book.move(l.itemId, 'in', l.qty, l.costValue, { date, type: 'SALES_RETURN', voucherId: voucher.id });
        await this.tax.save(tx, u.companyId, voucher.id, tax.taxLines);
        if (dto.againstBillRefId) await this.bills.allocate(tx, u.companyId, voucher, [{ ledgerId: party.id, billRefId: dto.againstBillRefId, amount: grand.toFixed(2) }]);
        await this.saveNote(tx, u.companyId, 'CREDIT', voucher, dto, withGoods, taxable, tax.total, grand, lines, tax.perLine, { againstInvoiceId: withGoods && dto.againstInvoiceId ? dto.againstInvoiceId : null });
        return this.noteByVoucherTx(tx, u.companyId, voucher.id);
      }),
    );
  }

  /**
   * Debit note to a supplier.
   * With goods: Dr Supplier / Cr Stock at today's average cost [/ Cr Input GST]; any gap between the value agreed
   * with the supplier and the stock value goes to Purchase Rate Difference. Without goods: Dr Supplier /
   * Cr Purchase Rate Difference [/ Cr Input GST].
   */
  async createDebitNote(u: ErpUser, dto: CreateNoteDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (vid) => this.noteByVoucher(u.companyId, vid), () =>
      this.posting.run(async (tx) => {
        const date = parseDate(dto.date);
        const settings = await this.posting.settings(tx, u.companyId);
        const division = await this.posting.division(tx, u.companyId, 'ADMIN', 'ADMIN');
        const party = (await this.posting.ledgers(tx, u.companyId, [dto.partyLedgerId])).get(dto.partyLedgerId)!;
        if (!['SUPPLIER', 'CASH', 'BANK'].includes(party.nature)) throw new EngineError('A debit note is for a supplier (or a cash / bank refund).');
        const diffLedger = await this.posting.ledgerByKey(tx, u.companyId, 'PURCHASE_DIFFERENCE');
        const withGoods = dto.withGoods !== false;
        const book = new StockBook(tx, u.companyId);

        let lines: { itemId: string; qty: Dec; rate: Dec; amount: Dec; gstRate: Dec; hsn: string | null; costValue: Dec }[] = [];
        let taxable: Dec;
        if (withGoods) {
          if (!dto.lines?.length) throw new EngineError('Enter the items going back.');
          await book.load(dto.lines.map((l) => l.itemId));
          // Optional: the purchase the goods go back to. Then never more than bought − already returned (QD-029).
          let bought: Map<string, Dec> | null = null;
          let returned = new Map<string, Dec>();
          let purchaseNo = '';
          if (dto.againstPurchaseId) {
            const pur = await tx.voucher.findFirst({
              where: { id: dto.againstPurchaseId, companyId: u.companyId, voucherType: 'PURCHASE', status: 'POSTED' },
              include: { movements: true, entries: true },
            });
            if (!pur) throw new EngineError('That purchase does not exist or is cancelled.');
            if (!pur.entries.some((e) => e.ledgerId === party.id && d(e.creditAmount).gt(0))) throw new EngineError('That purchase belongs to another supplier.');
            await tx.$queryRaw`SELECT id FROM vouchers WHERE id = ${pur.id} FOR UPDATE`;
            bought = new Map();
            for (const m of pur.movements) if (d(m.qtyIn).gt(0)) bought.set(m.itemId, (bought.get(m.itemId) ?? ZERO).plus(d(m.qtyIn)));
            returned = await this.returnedQty(tx, 'purchase', pur.id);
            purchaseNo = pur.referenceNo || pur.voucherNumber;
          }
          const inThisNote = new Map<string, Dec>();
          const raw = dto.lines.map((l) => {
            const item = book.item(l.itemId);
            const q = qty(l.qty);
            const r = d(l.rate);
            if (q.lte(0) || r.lt(0)) throw new EngineError('Return quantity must be > 0 and rate ≥ 0.');
            if (bought) {
              const b = bought.get(l.itemId);
              if (!b) throw new EngineError(`${item.name} is not on purchase ${purchaseNo}.`);
              const before = (returned.get(l.itemId) ?? ZERO).plus(inThisNote.get(l.itemId) ?? ZERO);
              const left = b.minus(before);
              if (q.gt(left)) throw new EngineError(`Only ${left} ${item.unit} of ${item.name} can still be returned on ${purchaseNo} (bought ${b}, already returned ${before}).`);
              inThisNote.set(l.itemId, (inThisNote.get(l.itemId) ?? ZERO).plus(q));
            }
            return { itemId: l.itemId, qty: q, rate: r, amount: money(q.times(r)), gstRate: this.tax.lineRate(settings, l.gstRate, item.gstRate), hsn: item.hsnCode };
          });
          const costs = book.priceOutflows(raw);
          lines = raw.map((l, i) => ({ ...l, costValue: costs[i] }));
          taxable = sum(lines.map((l) => l.amount));
        } else {
          taxable = money(dto.amount ?? 0);
        }
        if (taxable.lte(0)) throw new EngineError('Debit note value must be greater than 0.');
        const taxLinesIn = withGoods
          ? lines.map((l) => ({ taxable: l.amount, rate: l.gstRate, hsnCode: l.hsn }))
          : [{ taxable, rate: this.tax.lineRate(settings, dto.gstRate, 0), hsnCode: null }];
        const tax = await this.tax.build(tx, u.companyId, settings, 'INPUT', party, taxLinesIn, -1);
        const grand = taxable.plus(tax.total);
        const stockOut = sum(lines.map((l) => l.costValue));
        const diff = withGoods ? taxable.minus(stockOut) : taxable; // >0: supplier gives back more than the stock was worth
        const entries: EntryInput[] = [
          { ledgerId: party.id, debit: grand },
          ...lines.filter((l) => l.costValue.gt(0)).map((l) => ({ ledgerId: book.item(l.itemId).stockLedgerId, credit: l.costValue })),
          ...tax.entries,
          ...(diff.gt(0) ? [{ ledgerId: diffLedger.id, credit: diff }] : diff.lt(0) ? [{ ledgerId: diffLedger.id, debit: diff.negated() }] : []),
        ];
        const voucher = await this.posting.postVoucher(tx, {
          companyId: u.companyId,
          divisionId: division.id,
          voucherType: 'DEBIT_NOTE',
          date,
          narration: `${withGoods ? 'Purchase return' : 'Debit note'}${dto.againstRef ? ` against ${dto.againstRef}` : ''}: ${dto.reason}`,
          referenceNo: dto.againstRef,
          entries,
          createdById: u.userId,
          allowStockLedgers: withGoods,
          displayAmount: grand,
          idem,
          confirmWarnings: dto.confirmWarnings,
        });
        for (const [i, l] of lines.entries()) {
          const r = await book.move(l.itemId, 'out', l.qty, null, { date, type: 'PURCHASE_RETURN', voucherId: voucher.id });
          if (!r.value.eq(lines[i].costValue)) throw new Error('Return pricing drifted from stock valuation.');
        }
        await this.tax.save(tx, u.companyId, voucher.id, tax.taxLines);
        if (dto.againstBillRefId) await this.bills.allocate(tx, u.companyId, voucher, [{ ledgerId: party.id, billRefId: dto.againstBillRefId, amount: grand.toFixed(2) }]);
        await this.saveNote(tx, u.companyId, 'DEBIT', voucher, dto, withGoods, taxable, tax.total, grand, lines, tax.perLine, { againstPurchaseId: withGoods && dto.againstPurchaseId ? dto.againstPurchaseId : null });
        return this.noteByVoucherTx(tx, u.companyId, voucher.id);
      }),
    );
  }

  /** Quantity per item already returned (POSTED notes) against one sales invoice or one purchase voucher. */
  private async returnedQty(tx: any, kind: 'invoice' | 'purchase', id: string): Promise<Map<string, Dec>> {
    const col = kind === 'invoice' ? Prisma.sql`n."againstInvoiceId"` : Prisma.sql`n."againstPurchaseId"`;
    const rows = await tx.$queryRaw<{ itemId: string; q: any }[]>`
      SELECT ri."itemId", SUM(ri.qty) AS q FROM return_note_items ri
      JOIN return_notes n ON n.id = ri."noteId"
      JOIN vouchers v ON v.id = n."voucherId" AND v.status = 'POSTED'
      WHERE ${col} = ${id}
      GROUP BY ri."itemId"`;
    return new Map(rows.map((r) => [r.itemId, d(r.q)]));
  }

  private async saveNote(tx: any, companyId: string, kind: ReturnNoteKind, voucher: { id: string; voucherNumber: string; date: Date }, dto: CreateNoteDto, withGoods: boolean, taxable: Dec, taxAmt: Dec, grand: Dec, lines: any[], perLineTax: Dec[], link: { againstInvoiceId?: string | null; againstPurchaseId?: string | null }) {
    await tx.returnNote.create({
      data: {
        companyId,
        againstInvoiceId: link.againstInvoiceId ?? null,
        againstPurchaseId: link.againstPurchaseId ?? null,
        kind,
        noteNumber: voucher.voucherNumber,
        date: voucher.date,
        partyLedgerId: dto.partyLedgerId,
        againstRef: dto.againstRef,
        withGoods,
        reason: dto.reason,
        taxableAmount: taxable,
        taxAmount: taxAmt,
        totalAmount: grand,
        voucherId: voucher.id,
        items: { create: lines.map((l, i) => ({ itemId: l.itemId, qty: l.qty, rate: l.rate, amount: l.amount, costValue: l.costValue, taxRate: l.gstRate, taxAmount: perLineTax[i] ?? ZERO })) },
      },
    });
  }

  /**
   * Physical stock count: book stock is brought to the counted quantity. Shortage leaves at the average cost
   * (Dr Stock Shortage / Excess, Cr Stock); excess comes in at the average cost, or the rate given when the
   * item has none (Dr Stock, Cr Stock Shortage / Excess).
   */
  async createStockAdjustment(u: ErpUser, dto: StockAdjustmentDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (vid) => this.vouchers.getVoucher(u.companyId, vid), async () => {
      // The count is compared with the CURRENT book stock, so it can only be dated today (QD-016).
      if (dateString(dto.date) !== businessToday()) {
        throw new EngineError("A stock count is compared with today's book stock, so it must be dated today. Count again and enter it on the day of the count.");
      }
      const id = await this.posting.run(async (tx) => {
        const date = parseDate(dto.date);
        const division = await this.posting.division(tx, u.companyId, dto.division, 'PLANT');
        const adj = await this.posting.ledgerByKey(tx, u.companyId, 'STOCK_ADJUSTMENT');
        const book = new StockBook(tx, u.companyId);
        await book.load(dto.lines.map((l) => l.itemId));
        if (new Set(dto.lines.map((l) => l.itemId)).size !== dto.lines.length) throw new EngineError('Each item once per adjustment.');
        const moves = dto.lines
          .map((l) => {
            const item = book.item(l.itemId);
            const counted = qty(l.countedQty);
            if (counted.lt(0)) throw new EngineError('Counted quantity cannot be negative.');
            const diff = counted.minus(d(item.currentStock));
            return { item, diff, rate: l.rate };
          })
          .filter((m) => !m.diff.eq(0));
        if (!moves.length) throw new EngineError('Counted stock equals book stock for every item; nothing to adjust.');
        const outs = moves.filter((m) => m.diff.lt(0));
        const outValues = book.priceOutflows(outs.map((m) => ({ itemId: m.item.id, qty: m.diff.negated() })));
        const ins = moves
          .filter((m) => m.diff.gt(0))
          .map((m) => {
            const r = d(m.item.avgCost).gt(0) ? d(m.item.avgCost) : d(m.rate ?? 0);
            if (r.lte(0)) throw new EngineError(`${m.item.name} has no average cost yet; enter a rate for the excess.`);
            return { ...m, value: money(m.diff.times(r)) };
          });
        const entries: EntryInput[] = ([
          ...outs.map((m, i) => ({ ledgerId: m.item.stockLedgerId, credit: outValues[i] })),
          ...(sum(outValues).gt(0) ? [{ ledgerId: adj.id, debit: sum(outValues) }] : []),
          ...ins.map((m) => ({ ledgerId: m.item.stockLedgerId, debit: m.value })),
          ...(sum(ins.map((m) => m.value)).gt(0) ? [{ ledgerId: adj.id, credit: sum(ins.map((m) => m.value)) }] : []),
        ] as EntryInput[]).filter((e) => d(e.debit ?? e.credit).gt(0));
        if (entries.length < 2) throw new EngineError('The difference has no value (items at zero cost); nothing to post.');
        const voucher = await this.posting.postVoucher(tx, {
          companyId: u.companyId,
          divisionId: division.id,
          voucherType: 'STOCK_ADJUSTMENT',
          date,
          narration: `Stock count: ${dto.reason}`,
          entries,
          createdById: u.userId,
          allowStockLedgers: true,
          idem,
        });
        for (const m of outs) await book.move(m.item.id, 'out', m.diff.negated(), null, { date, type: 'ADJUSTMENT_OUT', voucherId: voucher.id });
        for (const m of ins) await book.move(m.item.id, 'in', m.diff, m.value, { date, type: 'ADJUSTMENT_IN', voucherId: voucher.id });
        return voucher.id;
      });
      return this.vouchers.getVoucher(u.companyId, id);
    });
  }

  async listNotes(companyId: string, q: { kind?: string; from?: string; to?: string }) {
    const where = {
      companyId,
      ...(q.kind ? { kind: q.kind as ReturnNoteKind } : {}),
      ...(q.from || q.to ? { date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), ...(q.to ? { lte: parseDate(q.to, 'to') } : {}) } } : {}),
    };
    checkListSize(await this.prisma.returnNote.count({ where }), 'notes');
    const rows = await this.prisma.returnNote.findMany({
      where,
      include: { partyLedger: { select: { name: true } }, voucher: { select: { status: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((n) => ({
      id: n.id,
      kind: n.kind,
      noteNumber: n.noteNumber,
      date: n.date,
      party: n.partyLedger.name,
      againstRef: n.againstRef,
      withGoods: n.withGoods,
      reason: n.reason,
      taxableAmount: n.taxableAmount,
      taxAmount: n.taxAmount,
      totalAmount: n.totalAmount,
      voucherId: n.voucherId,
      status: n.voucher.status,
    }));
  }

  private noteByVoucher(companyId: string, voucherId: string) {
    return this.noteByVoucherTx(this.prisma, companyId, voucherId);
  }

  private async noteByVoucherTx(db: any, companyId: string, voucherId: string) {
    const n = await db.returnNote.findFirst({ where: { voucherId, companyId } });
    if (!n) throw new NotFoundException('Note not found.');
    return this.getNoteTx(db, companyId, n.id);
  }

  getNote(companyId: string, id: string) {
    return this.getNoteTx(this.prisma, companyId, id);
  }

  private async getNoteTx(db: any, companyId: string, id: string) {
    const n = await db.returnNote.findFirst({
      where: { id, companyId },
      include: {
        partyLedger: { select: { name: true, gstin: true } },
        items: { include: { item: { select: { name: true, unit: true } } } },
        voucher: { select: { voucherNumber: true, status: true, cancelReason: true, entries: { orderBy: { lineNo: 'asc' }, include: { ledger: { select: { name: true } } } } } },
      },
    });
    if (!n) throw new NotFoundException('Note not found.');
    return n;
  }
}
