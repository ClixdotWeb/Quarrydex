import { Injectable, NotFoundException } from '@nestjs/common';
import { VoucherType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErpUser } from '../common/erp-auth';
import { PostingService, StockBook, Tx, makeIdem, parseDate } from '../core/posting.service';
import { BillsService } from './bills.service';
import { TaxService } from './tax.service';
import { CreatePurchaseDto, CreateSalesInvoiceDto, CreateVoucherDto } from '../dto';
import { computeSalesLine } from '../engine/costing';
import { EngineError, ZERO, checkListSize, d, money, qty, sum } from '../engine/decimal';
import { EntryInput, validateEntries } from '../engine/posting';

const CASH_BANK = new Set(['CASH', 'BANK']);

@Injectable()
export class VouchersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
    private readonly bills: BillsService,
    private readonly tax: TaxService,
  ) {}

  /** Payment / Receipt / Journal / Contra, entered line by line (Tally F5 / F6 / F7 / F4). Can settle open bills. */
  async createVoucher(u: ErpUser, dto: CreateVoucherDto, idemKey?: string) {
    const { entries } = validateEntries(dto.entries);
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (id) => this.getVoucher(u.companyId, id), () =>
      this.posting.run(async (tx) => {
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
        // ACCRUE mode: production batches already put their direct costs into stock (credited to Production
        // Expenses Payable). Debiting the same expense ledger again counts that cost twice (QD-007).
        const warnings: string[] = [];
        const settings = await this.posting.settings(tx, u.companyId);
        if (settings.productionCostMode === 'ACCRUE') {
          const directDr = dr.map((e) => ledgers.get(e.ledgerId)!).filter((l) => l.group === 'DIRECT_EXPENSE' && !['COGS', 'PURCHASE_DIFFERENCE'].includes(l.systemKey ?? ''));
          if (directDr.length) {
            const absorbed = await tx.productionBatchCost.findMany({ where: { ledgerId: { in: directDr.map((l) => l.id) }, batch: { companyId: u.companyId } }, select: { ledgerId: true }, distinct: ['ledgerId'] });
            for (const l of directDr.filter((x) => absorbed.some((a) => a.ledgerId === x.id))) {
              warnings.push(`Production cost mode is ACCRUE: ${l.name} is already put into stock by production batches. Debit "Production Expenses Payable" for this bill, otherwise the cost is counted twice.`);
            }
          }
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
          idem,
          instrumentNo: dto.instrumentNo?.trim() || undefined,
          instrumentDate: dto.instrumentDate ? parseDate(dto.instrumentDate, 'instrumentDate') : undefined,
          warnings,
          confirmWarnings: dto.confirmWarnings,
        });
        await this.bills.allocate(tx, u.companyId, voucher, dto.allocations);
        return this.getVoucherTx(tx, u.companyId, voucher.id);
      }),
    );
  }

  /**
   * Stock purchase (F9): Dr item stock ledger(s) [+ Dr Input GST], Cr supplier / cash / bank. Raises the
   * weighted average and, for a bill-wise supplier, opens a payable bill.
   */
  async createPurchase(u: ErpUser, dto: CreatePurchaseDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (id) => this.getVoucher(u.companyId, id), () =>
      this.posting.run(async (tx) => {
        const date = parseDate(dto.date);
        const settings = await this.posting.settings(tx, u.companyId);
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
          const item = book.item(l.itemId);
          const gstRate = this.tax.lineRate(settings, l.gstRate, item.gstRate);
          if (!l.inAltUnit) return { itemId: l.itemId, qty: entered, value, gstRate, hsn: item.hsnCode };
          // Bought in the second unit (Load): stock is kept in the main unit (CFT), so convert the quantity.
          const factor = d(l.altFactor ?? item.altFactor ?? 0);
          if (!item.altUnit || factor.lte(0)) {
            throw new EngineError(`Set how many ${item.unit} make one Load for ${item.name} (Items → edit) before buying it by the load.`);
          }
          return { itemId: l.itemId, qty: qty(entered.times(factor)), value, gstRate, hsn: item.hsnCode };
        });
        const total = sum(lines.map((l) => l.value));
        if (total.lte(0)) throw new EngineError('Purchase total must be greater than 0.');
        const tax = await this.tax.build(tx, u.companyId, settings, 'INPUT', party, lines.map((l) => ({ taxable: l.value, rate: l.gstRate, hsnCode: l.hsn })));
        const grand = total.plus(tax.total);

        const warnings: string[] = [];
        const billNo = dto.supplierInvoiceNo?.trim();
        if (settings.warnings.duplicateSupplierBill && billNo) {
          const dup = await tx.voucher.findFirst({
            where: { companyId: u.companyId, voucherType: 'PURCHASE', status: 'POSTED', referenceNo: billNo, entries: { some: { ledgerId: party.id } } },
            select: { voucherNumber: true },
          });
          if (dup) warnings.push(`${party.name} bill ${billNo} is already entered (${dup.voucherNumber}).`);
        }

        const entries: EntryInput[] = [
          ...lines.filter((l) => l.value.gt(0)).map((l) => ({ ledgerId: book.item(l.itemId).stockLedgerId, debit: l.value })),
          ...tax.entries,
          { ledgerId: party.id, credit: grand },
        ];
        const voucher = await this.posting.postVoucher(tx, {
          companyId: u.companyId,
          divisionId: division.id,
          voucherType: 'PURCHASE',
          date,
          narration: dto.narration,
          referenceNo: billNo || undefined,
          entries,
          createdById: u.userId,
          allowStockLedgers: true,
          idem,
          warnings,
          confirmWarnings: dto.confirmWarnings,
        });
        for (const l of lines) await book.move(l.itemId, 'in', l.qty, l.value, { date, type: 'PURCHASE', voucherId: voucher.id });
        await this.tax.save(tx, u.companyId, voucher.id, tax.taxLines);
        await this.bills.raise(tx, { companyId: u.companyId, ledger: party, voucherId: voucher.id, refNo: billNo || voucher.voucherNumber, date, side: 'CR', amount: grand });
        return this.getVoucherTx(tx, u.companyId, voucher.id);
      }),
    );
  }

  /**
   * Sales invoice (F8). The customer sees one rate per line: base + transport.
   * Dr customer (total) / Cr Sales (base part, SALES division) / Cr Transport Income (transport part, VEHICLE division,
   * tagged to the vehicle's cost centre when the vehicle number is known) [/ Cr Output GST],
   * and Dr Cost of Goods Sold / Cr stock at weighted average. A bill-wise customer gets a receivable bill.
   */
  async createSalesInvoice(u: ErpUser, dto: CreateSalesInvoiceDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(
      u.companyId,
      idem,
      async (voucherId) => {
        const inv = await this.prisma.salesInvoice.findUnique({ where: { voucherId } });
        return this.getInvoice(u.companyId, inv!.id, false);
      },
      () =>
        this.posting.run(async (tx) => {
          const date = parseDate(dto.date);
          const settings = await this.posting.settings(tx, u.companyId);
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
            return { itemId: l.itemId, ...computeSalesLine(l), gstRate: this.tax.lineRate(settings, undefined, item.gstRate), hsn: item.hsnCode };
          });

          // Price the cost of goods sold now, in line order, so repeated items take the right average.
          const costs = book.priceOutflows(lines);

          const split = dto.splitTransport !== false;
          const total = sum(lines.map((l) => l.lineTotal));
          const transport = split ? sum(lines.map((l) => l.transportAmount)) : ZERO;
          // [CONFIRM G-transport] GST is charged on the billed line amount (base + transport), as the customer sees one rate.
          const tax = await this.tax.build(tx, u.companyId, settings, 'OUTPUT', customer, lines.map((l) => ({ taxable: l.lineTotal, rate: l.gstRate, hsnCode: l.hsn })));
          const grand = total.plus(tax.total);
          const vehicleCc = await this.vehicleCostCentre(tx, u.companyId, dto.vehicleNo);
          const entries: EntryInput[] = [
            { ledgerId: customer.id, debit: grand },
            { ledgerId: salesLedger.id, credit: total.minus(transport), divisionId: salesDiv.id },
            ...(transport.gt(0) ? [{ ledgerId: transportLedger.id, credit: transport, divisionId: vehicleDiv.id, costCentreId: vehicleCc }] : []),
            ...tax.entries,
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
            displayAmount: grand,
            idem,
            confirmWarnings: dto.confirmWarnings,
          });
          for (const [i, l] of lines.entries()) {
            const r = await book.move(l.itemId, 'out', l.qty, null, { date, type: 'SALE', voucherId: voucher.id });
            if (!r.value.eq(costs[i])) throw new Error('COGS pricing drifted from stock valuation.'); // invariant
          }
          await this.tax.save(tx, u.companyId, voucher.id, tax.taxLines);

          const invoiceNumber = await this.posting.nextNumber(tx, u.companyId, 'SALES_INVOICE', 'INV-');
          const invoice = await tx.salesInvoice.create({
            data: {
              companyId: u.companyId,
              invoiceNumber,
              date,
              customerLedgerId: customer.id,
              vehicleNo: dto.vehicleNo,
              totalAmount: grand,
              taxAmount: tax.total,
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
                  taxRate: l.gstRate,
                  taxAmount: tax.perLine[i],
                })),
              },
            },
          });
          await this.bills.raise(tx, { companyId: u.companyId, ledger: customer, voucherId: voucher.id, refNo: invoiceNumber, date, side: 'DR', amount: grand });
          return this.getInvoiceTx(tx, u.companyId, invoice.id, false);
        }),
    );
  }

  /** Cost centre of the vehicle whose registration matches the invoice's vehicle number (spaces/dashes ignored). */
  private async vehicleCostCentre(tx: Tx, companyId: string, vehicleNo?: string) {
    const norm = (v: string) => v.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (!vehicleNo || !norm(vehicleNo)) return undefined;
    const ccs = await tx.costCentre.findMany({ where: { companyId, kind: 'VEHICLE', isActive: true, member: { isNot: null } }, include: { member: { select: { code: true } } } });
    return ccs.find((c) => c.member?.code && norm(c.member.code) === norm(vehicleNo))?.id;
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
        customerLedger: { select: { name: true, gstin: true, stateCode: true, address: true } },
        voucher: { select: { voucherNumber: true, status: true, cancelReason: true, taxLines: { select: { kind: true, rate: true, amount: true } } } },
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
      customerGstin: inv.customerLedger.gstin,
      customerAddress: inv.customerLedger.address,
      taxes: Object.values(
        (inv.voucher.taxLines as { kind: string; rate: any; amount: any }[]).reduce<Record<string, { kind: string; rate: any; amount: any }>>((acc, t) => {
          const k = `${t.kind}@${d(t.rate).toFixed(2)}`;
          acc[k] = { kind: t.kind, rate: d(t.rate), amount: d(acc[k]?.amount ?? 0).plus(d(t.amount)) };
          return acc;
        }, {}),
      ),
      vehicleNo: inv.vehicleNo,
      totalAmount: inv.totalAmount,
      taxAmount: inv.taxAmount,
      taxableAmount: d(inv.totalAmount).minus(d(inv.taxAmount)),
      lines: inv.items.map((li: any) => ({
        item: li.item.name,
        unit: li.item.unit,
        qty: li.qty,
        rate: li.billedRate,
        amount: li.lineTotal,
        taxRate: li.taxRate,
        taxAmount: li.taxAmount,
        ...(internal ? { baseRate: li.baseRate, transportRate: li.transportRate, costValue: li.costValue } : {}),
      })),
    };
  }

  /**
   * With a period (from and/or to) and no `take`: every voucher of the period (Day Book, Activities), refused
   * above MAX_LIST_ROWS rather than cut short. With `take`: the newest N (1–500), as before.
   */
  async listVouchers(companyId: string, q: { from?: string; to?: string; type?: string; status?: string; take?: number }) {
    const where = {
      companyId,
      ...(q.type ? { voucherType: q.type as VoucherType } : {}),
      ...(q.status ? { status: q.status as any } : {}),
      ...(q.from || q.to ? { date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), ...(q.to ? { lte: parseDate(q.to, 'to') } : {}) } } : {}),
    };
    const wholePeriod = !q.take && !!(q.from || q.to);
    if (wholePeriod) checkListSize(await this.prisma.voucher.count({ where }), 'vouchers');
    return this.prisma.voucher.findMany({
      where,
      include: {
        division: { select: { code: true } },
        salesInvoice: { select: { id: true, invoiceNumber: true } },
        batch: { select: { id: true, batchNumber: true } },
        createdBy: { select: { fullName: true, username: true } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: wholePeriod ? undefined : Math.min(Math.max(q.take ?? 100, 1), 500),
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
