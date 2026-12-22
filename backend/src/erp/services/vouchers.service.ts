import { Injectable, NotFoundException } from '@nestjs/common';
import { VoucherType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErpUser } from '../common/erp-auth';
import { PostingService, StockBook, parseDate } from '../core/posting.service';
import { CreatePurchaseDto, CreateSalesInvoiceDto, CreateVoucherDto } from '../dto';
import { computeSalesLine } from '../engine/costing';
import { EngineError, ZERO, d, money, qty, sum } from '../engine/decimal';
import { EntryInput, validateEntries } from '../engine/posting';

const CASH_BANK = new Set(['CASH', 'BANK']);

@Injectable()
export class VouchersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
  ) {}

  /** Payment / Receipt / Journal / Contra, entered line by line (Tally F5 / F6 / F7 / F4). */
  async createVoucher(u: ErpUser, dto: CreateVoucherDto) {
    const { entries } = validateEntries(dto.entries);
    return this.posting.run(async (tx) => {
      const division = await this.posting.division(tx, u.companyId, dto.division, 'ADMIN');
      const ledgers = await this.posting.ledgers(tx, u.companyId, entries.map((e) => e.ledgerId));
      const isCashBank = (id: string) => CASH_BANK.has(ledgers.get(id)!.nature);
      const dr = entries.filter((e) => e.debit.gt(0));
      const cr = entries.filter((e) => e.credit.gt(0));
      switch (dto.voucherType) {
        case 'CONTRA':
          if (!entries.every((e) => isCashBank(e.ledgerId))) throw new EngineError('Contra moves money between cash and bank ledgers only.');
          break;
        case 'PAYMENT':
          if (!cr.some((e) => isCashBank(e.ledgerId))) throw new EngineError('A payment must credit a cash or bank ledger.');
          break;
        case 'RECEIPT':
          if (!dr.some((e) => isCashBank(e.ledgerId))) throw new EngineError('A receipt must debit a cash or bank ledger.');
          break;
      }
      const voucher = await this.posting.postVoucher(tx, {
        companyId: u.companyId,
        divisionId: division.id,
        voucherType: dto.voucherType as VoucherType,
        date: parseDate(dto.date),
        narration: dto.narration,
        referenceNo: dto.referenceNo,
        entries: dto.entries as EntryInput[],
        createdById: u.userId,
      });
      return this.getVoucherTx(tx, u.companyId, voucher.id);
    });
  }

  /** Stock purchase (F9): Dr item stock ledger(s), Cr supplier / cash / bank. Raises weighted average. */
  async createPurchase(u: ErpUser, dto: CreatePurchaseDto) {
    return this.posting.run(async (tx) => {
      const date = parseDate(dto.date);
      const division = await this.posting.division(tx, u.companyId, dto.division, 'ADMIN');
      const party = (await this.posting.ledgers(tx, u.companyId, [dto.partyLedgerId])).get(dto.partyLedgerId)!;
      if (!['SUPPLIER', 'CASH', 'BANK'].includes(party.nature)) throw new EngineError('Purchase must be against a supplier, cash or bank ledger.');

      const book = new StockBook(tx, u.companyId);
      await book.load(dto.lines.map((l) => l.itemId));
      const lines = dto.lines.map((l) => {
        const entered = qty(l.qty);
        const r = d(l.rate);
        if (entered.lte(0) || r.lt(0)) throw new EngineError('Purchase quantity must be > 0 and rate ≥ 0.');
        const value = money(entered.times(r)); // e.g. 6 Load × ₹4,500 = ₹27,000, whatever the CFT works out to
        if (!l.inAltUnit) return { itemId: l.itemId, qty: entered, value };
        // Bought in the second unit (Load): stock is kept in the main unit (CFT), so convert the quantity.
        const item = book.item(l.itemId);
        const factor = d(l.altFactor ?? item.altFactor ?? 0);
        if (!item.altUnit || factor.lte(0)) {
          throw new EngineError(`Set how many ${item.unit} make one Load for ${item.name} (Items → edit) before buying it by the load.`);
        }
        return { itemId: l.itemId, qty: qty(entered.times(factor)), value };
      });
      const total = sum(lines.map((l) => l.value));
      if (total.lte(0)) throw new EngineError('Purchase total must be greater than 0.');

      const entries: EntryInput[] = [
        ...lines.filter((l) => l.value.gt(0)).map((l) => ({ ledgerId: book.item(l.itemId).stockLedgerId, debit: l.value })),
        { ledgerId: party.id, credit: total },
      ];
      const voucher = await this.posting.postVoucher(tx, {
        companyId: u.companyId,
        divisionId: division.id,
        voucherType: 'PURCHASE',
        date,
        narration: dto.narration,
        referenceNo: dto.supplierInvoiceNo,
        entries,
        createdById: u.userId,
        allowStockLedgers: true,
      });
      for (const l of lines) await book.move(l.itemId, 'in', l.qty, l.value, { date, type: 'PURCHASE', voucherId: voucher.id });
      return this.getVoucherTx(tx, u.companyId, voucher.id);
    });
  }

  /**
   * Sales invoice (F8). The customer sees one rate per line: base + transport.
   * Dr customer (total) / Cr Sales (base part, SALES division) / Cr Transport Income (transport part, VEHICLE division),
   * and Dr Cost of Goods Sold / Cr stock at weighted average.
   */
  async createSalesInvoice(u: ErpUser, dto: CreateSalesInvoiceDto) {
    return this.posting.run(async (tx) => {
      const date = parseDate(dto.date);
      const salesDiv = await this.posting.division(tx, u.companyId, dto.division, 'SALES');
      const vehicleDiv = await this.posting.division(tx, u.companyId, 'VEHICLE', 'VEHICLE');
      const customer = (await this.posting.ledgers(tx, u.companyId, [dto.customerLedgerId])).get(dto.customerLedgerId)!;
      if (!['CUSTOMER', 'CASH', 'BANK'].includes(customer.nature)) throw new EngineError('Bill to a customer, cash or bank ledger.');
      const salesLedger = await this.posting.ledgerByKey(tx, u.companyId, 'SALES');
      const transportLedger = await this.posting.ledgerByKey(tx, u.companyId, 'TRANSPORT_INCOME');
      const cogsLedger = await this.posting.ledgerByKey(tx, u.companyId, 'COGS');

      const book = new StockBook(tx, u.companyId);
      await book.load(dto.lines.map((l) => l.itemId));
      const lines = dto.lines.map((l) => {
        const item = book.item(l.itemId);
        if (item.category !== 'FINISHED_GOOD') throw new EngineError(`${item.name} is not a finished good and cannot be sold.`);
        return { itemId: l.itemId, ...computeSalesLine(l) };
      });

      // Price the cost of goods sold now, in line order, so repeated items take the right average.
      const costs = book.priceOutflows(lines);

      const split = dto.splitTransport !== false;
      const total = sum(lines.map((l) => l.lineTotal));
      const transport = split ? sum(lines.map((l) => l.transportAmount)) : ZERO;
      const entries: EntryInput[] = [
        { ledgerId: customer.id, debit: total },
        { ledgerId: salesLedger.id, credit: total.minus(transport), divisionId: salesDiv.id },
        ...(transport.gt(0) ? [{ ledgerId: transportLedger.id, credit: transport, divisionId: vehicleDiv.id }] : []),
        ...lines
          .map((l, i) => ({ l, cost: costs[i] }))
          .filter((x) => x.cost.gt(0))
          .flatMap(({ l, cost }) => [
            { ledgerId: cogsLedger.id, debit: cost, divisionId: salesDiv.id },
            { ledgerId: book.item(l.itemId).stockLedgerId, credit: cost },
          ]),
      ].filter((e) => d(e.debit ?? e.credit).gt(0));

      const voucher = await this.posting.postVoucher(tx, {
        companyId: u.companyId,
        divisionId: salesDiv.id,
        voucherType: 'SALES',
        date,
        narration: dto.narration,
        entries,
        createdById: u.userId,
        allowStockLedgers: true,
        displayAmount: total,
      });
      for (const [i, l] of lines.entries()) {
        const r = await book.move(l.itemId, 'out', l.qty, null, { date, type: 'SALE', voucherId: voucher.id });
        if (!r.value.eq(costs[i])) throw new Error('COGS pricing drifted from stock valuation.'); // invariant
      }

      const invoiceNumber = await this.posting.nextNumber(tx, u.companyId, 'SALES_INVOICE', 'INV-');
      const invoice = await tx.salesInvoice.create({
        data: {
          companyId: u.companyId,
          invoiceNumber,
          date,
          customerLedgerId: customer.id,
          vehicleNo: dto.vehicleNo,
          totalAmount: total,
          voucherId: voucher.id,
          items: {
            create: lines.map((l, i) => ({
              itemId: l.itemId,
              qty: l.qty,
              baseRate: l.baseRate,
              transportRate: l.transportRate,
              billedRate: l.billedRate,
              lineTotal: l.lineTotal,
              costValue: costs[i],
            })),
          },
        },
      });
      return this.getInvoiceTx(tx, u.companyId, invoice.id, false);
    });
  }

  /** Cancels any voucher (incl. purchase / sales / production): kept on record, excluded from reports, stock rolled back. */
  async cancel(u: ErpUser, id: string, reason: string) {
    return this.posting.run(async (tx) => {
      await this.posting.cancelVoucher(tx, u.companyId, id, u.userId, reason);
      return this.getVoucherTx(tx, u.companyId, id);
    });
  }

  /** Customer-facing invoice: only billedRate per line. internal=true adds the base/transport split and cost. */
  async getInvoice(companyId: string, id: string, internal: boolean) {
    return this.getInvoiceTx(this.prisma, companyId, id, internal);
  }

  private async getInvoiceTx(db: any, companyId: string, id: string, internal: boolean) {
    const inv = await db.salesInvoice.findFirst({
      where: { id, companyId },
      include: {
        items: { include: { item: { select: { name: true, unit: true } } } },
        customerLedger: { select: { name: true } },
        voucher: { select: { voucherNumber: true, status: true, cancelReason: true } },
        company: { select: { name: true, address: true, taxNumber: true } },
      },
    });
    if (!inv) throw new NotFoundException('Invoice not found.');
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      voucherNumber: inv.voucher.voucherNumber,
      status: inv.voucher.status,
      cancelReason: inv.voucher.cancelReason,
      date: inv.date,
      company: inv.company,
      customer: inv.customerLedger.name,
      vehicleNo: inv.vehicleNo,
      totalAmount: inv.totalAmount,
      lines: inv.items.map((li: any) => ({
        item: li.item.name,
        unit: li.item.unit,
        qty: li.qty,
        rate: li.billedRate,
        amount: li.lineTotal,
        ...(internal ? { baseRate: li.baseRate, transportRate: li.transportRate, costValue: li.costValue } : {}),
      })),
    };
  }

  async listVouchers(companyId: string, q: { from?: string; to?: string; type?: string; status?: string; take?: number }) {
    return this.prisma.voucher.findMany({
      where: {
        companyId,
        ...(q.type ? { voucherType: q.type as VoucherType } : {}),
        ...(q.status ? { status: q.status as any } : {}),
        ...(q.from || q.to ? { date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), ...(q.to ? { lte: parseDate(q.to, 'to') } : {}) } } : {}),
      },
      include: {
        division: { select: { code: true } },
        salesInvoice: { select: { id: true, invoiceNumber: true } },
        batch: { select: { id: true, batchNumber: true } },
        createdBy: { select: { fullName: true, username: true } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(q.take ?? 100, 500),
    });
  }

  async getVoucher(companyId: string, id: string) {
    return this.getVoucherTx(this.prisma, companyId, id);
  }

  private async getVoucherTx(db: any, companyId: string, id: string) {
    const v = await db.voucher.findFirst({
      where: { id, companyId },
      include: {
        division: { select: { code: true, name: true } },
        salesInvoice: { select: { id: true, invoiceNumber: true } },
        batch: { select: { id: true, batchNumber: true } },
        createdBy: { select: { username: true } },
        entries: { orderBy: { lineNo: 'asc' }, include: { ledger: { select: { name: true } }, division: { select: { code: true } } } },
      },
    });
    if (!v) throw new NotFoundException('Voucher not found.');
    return v;
  }
}
