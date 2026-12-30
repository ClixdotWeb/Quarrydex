import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { readSettings } from '../core/accounting-settings';
import { businessToday, dateString, parseDate } from '../core/posting.service';
import { Dec, ZERO, allocate, d, money, sum } from '../engine/decimal';
import { BillsService } from './bills.service';
import { ReportsService } from './reports.service';

const iso = (dt: Date) => dt.toISOString().slice(0, 10);
const POSTED_PL = Prisma.sql`v.status = 'POSTED' AND v."voucherType" <> 'YEAR_CLOSE'`;

/** Reports added with the accounting system. All read posted vouchers only; none keeps its own totals. */
@Injectable()
export class AccountingReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportsService,
    private readonly bills: BillsService,
  ) {}

  private range(q: { from?: string; to?: string }) {
    const to = dateString(q.to ?? businessToday(), 'to');
    const from = dateString(q.from ?? to.slice(0, 8) + '01', 'from');
    return { from, to };
  }

  /**
   * Cash flow (direct method): every cash / bank movement in the period, classified by what was on the other
   * side of the voucher (customer, supplier, expense, capital...). Contra (cash ↔ bank) is internal and left out.
   * Opening + net flow = closing, checked against the ledgers.
   */
  async cashFlow(companyId: string, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const cashLedgers = await this.prisma.ledger.findMany({ where: { companyId, nature: { in: ['CASH', 'BANK'] } }, select: { id: true } });
    const ids = cashLedgers.map((l) => l.id);
    const balanceAt = async (cond: Prisma.Sql) => {
      if (!ids.length) return ZERO;
      const [r] = await this.prisma.$queryRaw<{ bal: any }[]>`
        SELECT (SELECT COALESCE(SUM("openingBalance"), 0) FROM ledgers WHERE id IN (${Prisma.join(ids)}))
          + COALESCE((SELECT SUM(e."debitAmount" - e."creditAmount") FROM voucher_entries e JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED'
              WHERE e."ledgerId" IN (${Prisma.join(ids)}) AND ${cond}), 0) AS bal`;
      return d(r.bal);
    };
    const opening = await balanceAt(Prisma.sql`e.date < ${from}::date`);
    const closing = await balanceAt(Prisma.sql`e.date <= ${to}::date`);
    const vouchers = ids.length
      ? await this.prisma.voucher.findMany({
          where: { companyId, status: 'POSTED', date: { gte: parseDate(from), lte: parseDate(to) }, entries: { some: { ledgerId: { in: ids } } } },
          include: { entries: { include: { ledger: { select: { id: true, name: true, nature: true, group: true } } } } },
        })
      : [];
    const cat = (l: { nature: string; group: string }, inflow: boolean) => {
      if (l.nature === 'CUSTOMER') return inflow ? 'Received from customers' : 'Refunds to customers';
      if (l.nature === 'SUPPLIER') return inflow ? 'Refunds from suppliers' : 'Paid to suppliers';
      if (l.nature === 'STOCK') return inflow ? 'Stock sold for cash' : 'Stock bought for cash';
      if (l.group === 'INCOME') return 'Other income received';
      if (l.group === 'DIRECT_EXPENSE' || l.group === 'INDIRECT_EXPENSE') return inflow ? 'Expense refunds' : 'Expenses paid';
      if (l.group === 'EQUITY') return inflow ? 'Capital introduced' : 'Drawings / capital withdrawn';
      if (l.group === 'LIABILITY') return inflow ? 'Loans / payables received' : 'Loans / payables / taxes paid';
      return inflow ? 'Advances / assets recovered' : 'Advances given / assets bought';
    };
    const flows = new Map<string, { category: string; inflow: boolean; amount: Dec; ledgers: Map<string, Dec> }>();
    for (const v of vouchers) {
      const cashNet = sum(v.entries.filter((e) => ids.includes(e.ledgerId)).map((e) => d(e.debitAmount).minus(d(e.creditAmount))));
      if (cashNet.eq(0)) continue; // contra / net-zero
      const inflow = cashNet.gt(0);
      // counter lines that funded / absorbed the cash: credits for an inflow, debits for an outflow
      const counter = v.entries
        .filter((e) => !ids.includes(e.ledgerId))
        .map((e) => ({ e, w: inflow ? d(e.creditAmount).minus(d(e.debitAmount)) : d(e.debitAmount).minus(d(e.creditAmount)) }))
        .filter((x) => x.w.gt(0));
      if (!counter.length) continue;
      const parts = allocate(cashNet.abs(), counter.map((c) => c.w), money);
      counter.forEach((c, i) => {
        const category = cat(c.e.ledger, inflow);
        const f = flows.get(category) ?? { category, inflow, amount: ZERO, ledgers: new Map() };
        f.amount = f.amount.plus(parts[i]);
        f.ledgers.set(c.e.ledger.name, (f.ledgers.get(c.e.ledger.name) ?? ZERO).plus(parts[i]));
        flows.set(category, f);
      });
    }
    const list = [...flows.values()].map((f) => ({
      category: f.category,
      inflow: f.inflow,
      amount: f.amount,
      ledgers: [...f.ledgers.entries()].map(([ledger, amount]) => ({ ledger, amount })).sort((a, b) => b.amount.comparedTo(a.amount)),
    }));
    const inflows = list.filter((f) => f.inflow).sort((a, b) => b.amount.comparedTo(a.amount));
    const outflows = list.filter((f) => !f.inflow).sort((a, b) => b.amount.comparedTo(a.amount));
    const totalIn = sum(inflows.map((f) => f.amount));
    const totalOut = sum(outflows.map((f) => f.amount));
    return { from, to, opening, inflows, outflows, totalIn, totalOut, netFlow: totalIn.minus(totalOut), closing, reconciles: opening.plus(totalIn).minus(totalOut).eq(closing) };
  }

  /** GST summary for a period: output tax, input tax credit, net payable; GSTR-1 style B2B / B2C / HSN lists. */
  async gstSummary(companyId: string, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { accountingSettings: true } });
    const settings = readSettings(company.accountingSettings);
    const lines = await this.prisma.$queryRaw<any[]>`
      SELECT t.direction, t.kind, t.rate, t.sign, t."hsnCode", t.taxable, t.amount, v."voucherType", v.id AS "voucherId"
      FROM voucher_tax_lines t JOIN vouchers v ON v.id = t."voucherId" AND v.status = 'POSTED'
      WHERE t."companyId" = ${companyId} AND v.date >= ${from}::date AND v.date <= ${to}::date`;
    const summarise = (dir: string) => {
      const mine = lines.filter((l) => l.direction === dir);
      const byKind = ['CGST', 'SGST', 'IGST'].map((k) => ({ kind: k, amount: sum(mine.filter((l) => l.kind === k).map((l) => d(l.amount).times(l.sign))) }));
      const byRate = new Map<string, { rate: Dec; taxable: Dec; tax: Dec }>();
      for (const l of mine) {
        const full = l.kind === 'IGST' ? d(l.rate) : d(l.rate).times(2);
        const key = full.toFixed(2);
        const r = byRate.get(key) ?? { rate: full, taxable: ZERO, tax: ZERO };
        if (l.kind !== 'SGST') r.taxable = r.taxable.plus(d(l.taxable).times(l.sign)); // taxable once per line
        r.tax = r.tax.plus(d(l.amount).times(l.sign));
        byRate.set(key, r);
      }
      return { byKind, byRate: [...byRate.values()], total: sum(byKind.map((k) => k.amount)) };
    };
    const output = summarise('OUTPUT');
    const input = summarise('INPUT');
    const invoices = await this.prisma.salesInvoice.findMany({
      where: { companyId, date: { gte: parseDate(from), lte: parseDate(to) }, voucher: { status: 'POSTED' } },
      include: { customerLedger: { select: { name: true, gstin: true, stateCode: true } } },
      orderBy: { date: 'asc' },
    });
    const b2b = invoices
      .filter((i) => i.customerLedger.gstin)
      .map((i) => ({ invoiceNumber: i.invoiceNumber, date: iso(i.date), party: i.customerLedger.name, gstin: i.customerLedger.gstin, stateCode: i.customerLedger.stateCode, taxable: d(i.totalAmount).minus(d(i.taxAmount)), tax: d(i.taxAmount), total: d(i.totalAmount) }));
    const b2cList = invoices.filter((i) => !i.customerLedger.gstin);
    const hsn = new Map<string, { hsnCode: string; taxable: Dec; tax: Dec }>();
    for (const l of lines.filter((x) => x.direction === 'OUTPUT')) {
      const k = l.hsnCode || '—';
      const h = hsn.get(k) ?? { hsnCode: k, taxable: ZERO, tax: ZERO };
      if (l.kind !== 'SGST') h.taxable = h.taxable.plus(d(l.taxable).times(l.sign));
      h.tax = h.tax.plus(d(l.amount).times(l.sign));
      hsn.set(k, h);
    }
    return {
      from,
      to,
      enabled: settings.gst.enabled,
      stateCode: settings.gst.stateCode,
      output,
      input,
      netPayable: output.total.minus(input.total),
      b2b,
      b2c: { invoices: b2cList.length, taxable: sum(b2cList.map((i) => d(i.totalAmount).minus(d(i.taxAmount)))), tax: sum(b2cList.map((i) => d(i.taxAmount))) },
      hsn: [...hsn.values()],
    };
  }

  /** Income and expense per cost centre (vehicle, machine, site): what each one earned and cost in the period. */
  async costCentrePL(companyId: string, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT cc.id, cc.name, cc.kind, l.id AS "ledgerId", l.name AS ledger, l."group",
        SUM(e."debitAmount") AS dr, SUM(e."creditAmount") AS cr
      FROM voucher_entries e
      JOIN vouchers v ON v.id = e."voucherId" AND ${POSTED_PL}
      JOIN ledgers l ON l.id = e."ledgerId"
      JOIN cost_centres cc ON cc.id = e."costCentreId"
      WHERE e."companyId" = ${companyId} AND e.date >= ${from}::date AND e.date <= ${to}::date
        AND l."group" IN ('INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE')
      GROUP BY cc.id, cc.name, cc.kind, l.id, l.name, l."group"
      ORDER BY cc.kind, cc.name, l.name`;
    const centres = await this.prisma.costCentre.findMany({ where: { companyId }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
    const out = centres
      .map((c) => {
        const mine = rows.filter((r) => r.id === c.id);
        const income = mine.filter((r) => r.group === 'INCOME').map((r) => ({ ledgerId: r.ledgerId, ledger: r.ledger, amount: d(r.cr).minus(d(r.dr)) }));
        const expenses = mine.filter((r) => r.group !== 'INCOME').map((r) => ({ ledgerId: r.ledgerId, ledger: r.ledger, amount: d(r.dr).minus(d(r.cr)) }));
        const totalIncome = sum(income.map((x) => x.amount));
        const totalExpense = sum(expenses.map((x) => x.amount));
        return { id: c.id, name: c.name, kind: c.kind, isActive: c.isActive, income, expenses, totalIncome, totalExpense, net: totalIncome.minus(totalExpense) };
      })
      .filter((c) => c.income.length || c.expenses.length || c.isActive);
    return { from, to, centres: out, totals: { income: sum(out.map((c) => c.totalIncome)), expense: sum(out.map((c) => c.totalExpense)), net: sum(out.map((c) => c.net)) } };
  }

  /**
   * Production cost check (R1): for each direct-expense ledger, what was really booked (bills / payments) vs what
   * production batches absorbed into stock. A big "absorbed but not booked" figure means stock is valued with
   * costs nobody has entered yet.
   */
  async absorbedVsIncurred(companyId: string, q: { from?: string; to?: string }) {
    const { from, to } = this.range(q);
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { accountingSettings: true } });
    const mode = readSettings(company.accountingSettings).productionCostMode;
    const incurred = await this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS amt
      FROM ledgers l
      LEFT JOIN voucher_entries e ON e."ledgerId" = l.id AND e.date >= ${from}::date AND e.date <= ${to}::date
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED' AND v."voucherType" NOT IN ('PRODUCTION', 'YEAR_CLOSE'))
      WHERE l."companyId" = ${companyId} AND l."group" = 'DIRECT_EXPENSE' AND COALESCE(l."systemKey", '') NOT IN ('COGS', 'PURCHASE_DIFFERENCE')
      GROUP BY l.id, l.name ORDER BY l.name`;
    const absorbed = await this.prisma.$queryRaw<any[]>`
      SELECT c."ledgerId" AS id, SUM(c.amount) AS amt, COUNT(DISTINCT b.id)::int AS batches
      FROM production_batch_costs c JOIN production_batches b ON b.id = c."batchId"
      JOIN vouchers v ON v.id = b."voucherId" AND v.status = 'POSTED'
      WHERE b."companyId" = ${companyId} AND b.date >= ${from}::date AND b.date <= ${to}::date
      GROUP BY c."ledgerId"`;
    const rows = incurred
      .map((r) => {
        const a = absorbed.find((x) => x.id === r.id);
        const inc = d(r.amt);
        const abs = d(a?.amt);
        return { ledgerId: r.id, ledger: r.name, incurred: inc, absorbed: abs, batches: a?.batches ?? 0, difference: inc.minus(abs) };
      })
      .filter((r) => !r.incurred.eq(0) || !r.absorbed.eq(0));
    const payable = await this.prisma.ledger.findUnique({ where: { companyId_systemKey: { companyId, systemKey: 'PRODUCTION_PAYABLE' } } });
    let payableBalance = ZERO;
    if (payable) {
      const [p] = await this.prisma.$queryRaw<{ bal: any }[]>`
        SELECT ${payable.openingBalance}::numeric + COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS bal
        FROM voucher_entries e JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED'
        WHERE e."ledgerId" = ${payable.id} AND e.date <= ${to}::date`;
      payableBalance = d(p.bal).negated();
    }
    return {
      from,
      to,
      mode,
      rows,
      totals: { incurred: sum(rows.map((r) => r.incurred)), absorbed: sum(rows.map((r) => r.absorbed)), difference: sum(rows.map((r) => r.difference)) },
      productionPayable: { ledgerId: payable?.id ?? null, outstanding: payableBalance },
      note:
        mode === 'ABSORB'
          ? 'ABSORB: batches credit the expense ledgers. Difference > 0 = booked but not yet absorbed (stays in P&L); < 0 = absorbed into stock but the bill is not entered yet.'
          : 'ACCRUE: batches credit Production Expenses Payable; pay the contractor against that ledger. Expense ledgers here should stay near zero.',
    };
  }

  /** Bill rows that disagree with the books, for one side (DR receivable / CR payable). */
  private async billProblems(companyId: string, side: 'DR' | 'CR'): Promise<string[]> {
    const out: string[] = [];
    const over = await this.prisma.$queryRaw<{ refNo: string; name: string }[]>`
      SELECT b."refNo", l.name FROM bill_refs b JOIN ledgers l ON l.id = b."ledgerId"
      WHERE b."companyId" = ${companyId} AND b.side::text = ${side}
        AND (b."voucherId" IS NULL OR EXISTS (SELECT 1 FROM vouchers v WHERE v.id = b."voucherId" AND v.status = 'POSTED'))
        AND b.amount < (SELECT COALESCE(SUM(a.amount), 0) FROM bill_allocations a JOIN vouchers v ON v.id = a."voucherId" AND v.status = 'POSTED' WHERE a."billRefId" = b.id)`;
    for (const r of over) out.push(`${r.name} bill ${r.refNo} is settled for more than its amount`);
    const raised = await this.prisma.$queryRaw<{ refNo: string; name: string; amount: any; amt: any }[]>`
      SELECT b."refNo", l.name, b.amount, x.amt FROM bill_refs b
      JOIN ledgers l ON l.id = b."ledgerId"
      JOIN vouchers v ON v.id = b."voucherId" AND v.status = 'POSTED'
      CROSS JOIN LATERAL (
        SELECT COALESCE(SUM(CASE WHEN b.side = 'DR' THEN e."debitAmount" ELSE e."creditAmount" END), 0) AS amt
        FROM voucher_entries e WHERE e."voucherId" = b."voucherId" AND e."ledgerId" = b."ledgerId") x
      WHERE b."companyId" = ${companyId} AND b.side::text = ${side} AND b."refType" = 'NEW_REF' AND b.amount <> x.amt`;
    for (const r of raised) out.push(`${r.name} bill ${r.refNo} is ${money(r.amount).toFixed(2)} but its voucher posts ${money(r.amt).toFixed(2)}`);
    const sign = side === 'DR' ? Prisma.sql`> 0` : Prisma.sql`< 0`;
    const openMissing = await this.prisma.$queryRaw<{ name: string }[]>`
      SELECT l.name FROM ledgers l
      WHERE l."companyId" = ${companyId} AND l."billWise" AND l."openingBalance" ${sign}
        AND NOT EXISTS (SELECT 1 FROM bill_refs b WHERE b."ledgerId" = l.id AND b."refType" = 'OPENING' AND b.side::text = ${side} AND b.amount = ABS(l."openingBalance"))`;
    for (const r of openMissing) out.push(`${r.name}: opening balance has no matching opening bill`);
    const openStale = await this.prisma.$queryRaw<{ name: string }[]>`
      SELECT l.name FROM bill_refs b JOIN ledgers l ON l.id = b."ledgerId"
      WHERE b."companyId" = ${companyId} AND b."refType" = 'OPENING' AND b.side::text = ${side}
        AND (NOT l."billWise" OR NOT (l."openingBalance" ${sign}) OR ABS(l."openingBalance") <> b.amount)`;
    for (const r of openStale) out.push(`${r.name}: opening bill does not match the ledger's opening balance`);
    const overAlloc = await this.prisma.$queryRaw<{ voucherNumber: string; name: string }[]>`
      SELECT v."voucherNumber", l.name FROM (
        SELECT a."voucherId", a."ledgerId", SUM(a.amount) AS s FROM bill_allocations a
        JOIN bill_refs b ON b.id = a."billRefId" JOIN vouchers v ON v.id = a."voucherId" AND v.status = 'POSTED'
        WHERE a."companyId" = ${companyId} AND b.side::text = ${side} GROUP BY a."voucherId", a."ledgerId") x
      JOIN vouchers v ON v.id = x."voucherId" JOIN ledgers l ON l.id = x."ledgerId"
      WHERE x.s > (SELECT COALESCE(SUM(${side === 'DR' ? Prisma.sql`e."creditAmount"` : Prisma.sql`e."debitAmount"`}), 0) FROM voucher_entries e WHERE e."voucherId" = x."voucherId" AND e."ledgerId" = x."ledgerId")`;
    for (const r of overAlloc) out.push(`${r.voucherNumber} settles more ${r.name} bills than it pays`);
    return out;
  }

  /** Accountant's "books health" panel: the invariants that must always hold. */
  async booksHealth(companyId: string) {
    const checks: { key: string; label: string; ok: boolean; detail: string; amount?: Dec }[] = [];
    const tb = await this.reports.trialBalance(companyId, {});
    checks.push({
      key: 'tb',
      label: 'Trial balance agrees (Dr = Cr)',
      ok: tb.balanced,
      detail: tb.balanced
        ? 'Balanced.'
        : `Opening balances differ by ${d(tb.differenceInOpeningBalances).toFixed(2)}. Opening stock entered on items adds to the stock ledger only, so enter the matching Capital opening (or fix the ledger opening balances).`,
      amount: d(tb.differenceInOpeningBalances),
    });

    const stockRows = await this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, l."openingBalance" + COALESCE((SELECT SUM(e."debitAmount" - e."creditAmount") FROM voucher_entries e
          JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED' WHERE e."ledgerId" = l.id), 0) AS ledger,
        COALESCE((SELECT SUM(i."stockValue") FROM items i WHERE i."stockLedgerId" = l.id), 0) AS items
      FROM ledgers l WHERE l."companyId" = ${companyId} AND l.nature = 'STOCK'`;
    const stockBad = stockRows.filter((r) => !money(r.ledger).eq(money(r.items)));
    checks.push({
      key: 'stock',
      label: 'Stock ledgers = item stock values',
      ok: !stockBad.length,
      detail: stockBad.length ? stockBad.map((r) => `${r.name}: ledger ${money(r.ledger).toFixed(2)} vs items ${money(r.items).toFixed(2)}`).join('; ') : `${stockRows.length} stock ledger(s) agree.`,
    });

    const taxRows = await this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, l."systemKey",
        COALESCE((SELECT SUM(t.amount * t.sign) FROM voucher_tax_lines t JOIN vouchers v ON v.id = t."voucherId" AND v.status = 'POSTED' WHERE t."ledgerId" = l.id), 0) AS lines
      FROM ledgers l WHERE l."companyId" = ${companyId} AND (l."systemKey" LIKE 'OUTPUT\\_%' OR l."systemKey" LIKE 'INPUT\\_%')`;
    // Output tax is a credit balance, input tax a debit balance. Payments of GST (journal / payment) also move these
    // ledgers, so only the tax raised on documents is compared: ledger movement from documents = tax lines.
    const taxDocs = await this.prisma.$queryRaw<any[]>`
      SELECT e."ledgerId" AS id, SUM(e."debitAmount" - e."creditAmount") AS amt FROM voucher_entries e
      JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED' AND v."voucherType" IN ('SALES', 'PURCHASE', 'CREDIT_NOTE', 'DEBIT_NOTE')
      WHERE e."companyId" = ${companyId} GROUP BY e."ledgerId"`;
    const taxBad = taxRows.filter((r) => {
      const docs = d(taxDocs.find((x) => x.id === r.id)?.amt);
      const expected = String(r.systemKey).startsWith('OUTPUT_') ? d(r.lines).negated() : d(r.lines);
      return !money(docs).eq(money(expected));
    });
    checks.push({ key: 'tax', label: 'GST ledgers = GST on documents', ok: !taxBad.length, detail: taxBad.length ? taxBad.map((r) => r.name).join(', ') : 'Agree.' });

    // Bills against the books (QD-006): checks that CAN fail, unlike "bills + On Account = balance", which is
    // true by definition. On Account is still shown as information.
    for (const side of ['DR', 'CR'] as const) {
      const problems = await this.billProblems(companyId, side);
      const o = await this.bills.outstanding(companyId, { side });
      checks.push({
        key: `bills-${side}`,
        label: side === 'DR' ? 'Receivable bills agree with the ledgers' : 'Payable bills agree with the ledgers',
        ok: problems.length === 0,
        detail: problems.length
          ? problems.slice(0, 8).join('; ') + (problems.length > 8 ? ` … and ${problems.length - 8} more` : '')
          : `Every bill matches its voucher / opening and no bill is over-settled. Open bills ${o.totals.outstanding.toFixed(2)}, On Account ${o.totals.onAccount.toFixed(2)}.`,
        amount: o.totals.onAccount,
      });
    }

    // Income / expense ledgers start at zero; otherwise the P&L, the Balance Sheet and the year-end close disagree (QD-002).
    const plOpen = await this.prisma.ledger.findMany({
      where: { companyId, group: { in: ['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'] }, NOT: { openingBalance: 0 } },
      select: { name: true, openingBalance: true },
    });
    checks.push({
      key: 'pl-openings',
      label: 'Income and expense ledgers have no opening balance',
      ok: plOpen.length === 0,
      detail: plOpen.length ? `${plOpen.map((l) => `${l.name} (${money(l.openingBalance).toFixed(2)})`).join(', ')}: move these to Capital or Reserves & Surplus.` : 'None.',
    });
    const [bs, pl] = await Promise.all([this.reports.balanceSheet(companyId, {}), this.reports.profitLoss(companyId, {})]);
    const bsProfit = d(bs.equity.find((e) => e.nature === 'PL')?.amount ?? 0);
    checks.push({
      key: 'profit',
      label: 'Balance Sheet profit = Profit & Loss (current period)',
      ok: bsProfit.eq(d(pl.netProfit)),
      detail: `Balance Sheet ${bsProfit.toFixed(2)}, P&L ${d(pl.netProfit).toFixed(2)}${pl.from ? ` (from ${pl.from})` : ''}.`,
    });

    const fyCount = await this.prisma.financialYear.count({ where: { companyId } });
    const outside = fyCount ? await this.prisma.voucher.count({ where: { companyId, status: 'POSTED', financialYearId: null } }) : 0;
    checks.push({
      key: 'fy',
      label: 'Every voucher is inside a financial year',
      ok: !fyCount || outside === 0,
      detail: !fyCount ? 'No financial years defined yet (Accounts → Financial years).' : outside ? `${outside} posted voucher(s) fall outside every financial year.` : 'All inside.',
    });
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { lockedUpTo: true } });
    return { checkedAt: new Date(), lockedUpTo: company.lockedUpTo ? iso(company.lockedUpTo) : null, healthy: checks.every((c) => c.ok), checks };
  }
}
