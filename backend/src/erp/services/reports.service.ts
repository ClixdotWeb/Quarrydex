import { Injectable, NotFoundException } from '@nestjs/common';
import { BatchType, DivisionCode, LedgerGroup, LedgerNature, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { businessToday, dateString, parseDate } from '../core/posting.service';
import { monthlyAverageCost } from '../engine/costing';
import { Dec, ZERO, checkListSize, d, money, qty, rate, sum } from '../engine/decimal';

const FAR_PAST = '1900-01-01';
const today = businessToday;

interface TbRow {
  id: string;
  name: string;
  group: LedgerGroup;
  nature: string;
  groupName: string | null;
  opening: Dec; // signed, Dr +
  debit: Dec;
  credit: Dec;
  closing: Dec; // signed, Dr +
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dashboard numbers, all from posted vouchers (cancelled ones excluded). Money figures are only
   * included when the user may see financial reports; production figures need production.read.
   */
  async dashboard(companyId: string, opts: { days: number; financial: boolean; production: boolean }) {
    const t = today();
    const shift = (iso: string, n: number) => {
      const dt = new Date(iso + 'T00:00:00Z');
      dt.setUTCDate(dt.getUTCDate() + n);
      return dt.toISOString().slice(0, 10);
    };
    const yesterday = shift(t, -1);
    const monthStart = t.slice(0, 8) + '01';
    const days = [7, 14, 30].includes(opts.days) ? opts.days : 7;
    const trendFrom = shift(t, -(days - 1));
    const out: any = { today: t };

    if (opts.financial) {
      const salesDay = await this.prisma.$queryRaw<any[]>`
        SELECT si.date::text AS day, COUNT(*)::int AS count, COALESCE(SUM(si."totalAmount"), 0) AS amount
        FROM sales_invoices si JOIN vouchers v ON v.id = si."voucherId" AND v.status = 'POSTED'
        WHERE si."companyId" = ${companyId} AND si.date >= LEAST(${trendFrom}::date, ${monthStart}::date, ${yesterday}::date) AND si.date <= ${t}::date
        GROUP BY si.date`;
      const byDay = new Map(salesDay.map((r) => [r.day, { amount: d(r.amount), count: r.count }]));
      const pick = (day: string) => byDay.get(day) ?? { amount: ZERO, count: 0 };
      const mtd = salesDay.filter((r) => r.day >= monthStart).reduce((s, r) => s.plus(d(r.amount)), ZERO);
      const todayS = pick(t);
      const yest = pick(yesterday);

      // Opening and movements over the SAME ledgers (active or not), so the card equals the TB (QD-015);
      // only the count shows active ledgers.
      const cb = await this.prisma.$queryRaw<any[]>`
        SELECT l.nature, COUNT(DISTINCT l.id) FILTER (WHERE l."isActive")::int AS n,
          COALESCE(SUM(l."openingBalance"), 0) + COALESCE((
            SELECT SUM(e."debitAmount" - e."creditAmount") FROM voucher_entries e
            JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED'
            JOIN ledgers l2 ON l2.id = e."ledgerId"
            WHERE e."companyId" = ${companyId} AND l2.nature = l.nature AND e.date <= ${t}::date), 0) AS balance
        FROM ledgers l
        WHERE l."companyId" = ${companyId} AND l.nature IN ('CASH', 'BANK')
        GROUP BY l.nature`;
      const bal = (n: string) => cb.find((r) => r.nature === n);

      const top = await this.prisma.$queryRaw<any[]>`
        SELECT i.name, i.unit, SUM(it.qty) AS qty, SUM(it."lineTotal") AS amount
        FROM sales_invoice_items it
        JOIN sales_invoices si ON si.id = it."invoiceId"
        JOIN vouchers v ON v.id = si."voucherId" AND v.status = 'POSTED'
        JOIN items i ON i.id = it."itemId"
        WHERE si."companyId" = ${companyId} AND si.date >= ${monthStart}::date AND si.date <= ${t}::date
        GROUP BY i.id, i.name, i.unit ORDER BY SUM(it."lineTotal") DESC LIMIT 5`;
      const topMax = top.length ? d(top[0].amount) : ZERO;

      const recent = await this.prisma.salesInvoice.findMany({
        where: { companyId },
        include: { customerLedger: { select: { name: true, nature: true } }, voucher: { select: { status: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 6,
      });

      const receivables = (await this.ledgerBalances(companyId, FAR_PAST, t, undefined, ['CUSTOMER']))
        .filter((r) => r.nature === 'CUSTOMER' && r.closing.gt(0))
        .sort((a, b) => b.closing.comparedTo(a.closing))
        .slice(0, 5)
        .map((r) => ({ ledgerId: r.id, name: r.name, amount: r.closing }));

      const trend: { day: string; amount: Dec; count: number }[] = [];
      for (let i = 0; i < days; i++) {
        const day = shift(trendFrom, i);
        trend.push({ day, ...pick(day) });
      }

      out.sales = {
        today: todayS.amount,
        todayBills: todayS.count,
        yesterday: yest.amount,
        changePct: yest.amount.gt(0) ? rate(todayS.amount.minus(yest.amount).dividedBy(yest.amount).times(100)) : null,
        monthToDate: mtd,
        trend,
        topProducts: top.map((r) => ({
          name: r.name,
          unit: r.unit,
          qty: d(r.qty),
          amount: d(r.amount),
          sharePercent: topMax.gt(0) ? Math.round(d(r.amount).dividedBy(topMax).times(100).toNumber()) : 0,
        })),
        recent: recent.map((s) => ({
          id: s.id,
          invoiceNumber: s.invoiceNumber,
          customerName: s.customerLedger.name,
          date: s.date.toISOString().slice(0, 10),
          amount: s.totalAmount,
          paidBy: s.customerLedger.nature === 'CUSTOMER' ? 'CREDIT' : s.customerLedger.nature,
          status: s.voucher.status,
        })),
      };
      // Break-downs behind the cards.
      const todayRows = await this.ledgerBalances(companyId, t, t, undefined, ['CASH', 'BANK']); // opening = up to yesterday, debit/credit = today
      const cashBank = (nature: string) =>
        todayRows
          .filter((r) => r.nature === nature)
          .map((r) => ({ ledgerId: r.id, ledger: r.name, openingToday: r.opening, inToday: r.debit, outToday: r.credit, balance: r.closing }));
      const movesToday = await this.prisma.voucherEntry.findMany({
        where: { companyId, date: parseDate(t), voucher: { status: 'POSTED' }, ledger: { nature: { in: ['CASH', 'BANK'] } } },
        include: {
          ledger: { select: { name: true, nature: true } },
          voucher: { select: { id: true, voucherNumber: true, voucherType: true, narration: true, entries: { select: { ledgerId: true, debitAmount: true, ledger: { select: { name: true } } } } } },
        },
        orderBy: { voucher: { createdAt: 'asc' } },
      });
      const moveLines = (nature: string) =>
        movesToday
          .filter((m) => m.ledger.nature === nature)
          .map((m) => ({
            voucherId: m.voucher.id,
            voucherNumber: m.voucher.voucherNumber,
            voucherType: m.voucher.voucherType,
            ledger: m.ledger.name,
            // The other side of the entry, e.g. "Drilling Charges" for a payment.
            against: m.voucher.entries.filter((e) => e.ledgerId !== m.ledgerId).map((e) => e.ledger.name).join(', '),
            narration: m.voucher.narration,
            in: m.debitAmount,
            out: m.creditAmount,
          }));
      const billsToday = await this.prisma.salesInvoice.findMany({
        where: { companyId, date: parseDate(t), voucher: { status: 'POSTED' } },
        include: { customerLedger: { select: { name: true, nature: true } }, items: { include: { item: { select: { name: true, unit: true } } } } },
        orderBy: { createdAt: 'asc' },
      });

      out.sales.todayBillsList = billsToday.map((b) => ({
        id: b.id,
        invoiceNumber: b.invoiceNumber,
        customerName: b.customerLedger.name,
        paidBy: b.customerLedger.nature === 'CUSTOMER' ? 'CREDIT' : b.customerLedger.nature,
        vehicleNo: b.vehicleNo,
        amount: b.totalAmount,
        lines: b.items.map((i) => ({ item: i.item.name, unit: i.item.unit, qty: i.qty, rate: i.billedRate, amount: i.lineTotal })),
      }));
      out.cash = { balance: d(bal('CASH')?.balance), ledgers: bal('CASH')?.n ?? 0, accounts: cashBank('CASH'), today: moveLines('CASH') };
      out.bank = { balance: d(bal('BANK')?.balance), ledgers: bal('BANK')?.n ?? 0, accounts: cashBank('BANK'), today: moveLines('BANK') };
      out.receivables = receivables;
    }

    if (opts.production) {
      const batches = await this.prisma.productionBatch.findMany({
        where: { companyId, voucher: { status: 'POSTED' }, date: { gte: parseDate(monthStart), lte: parseDate(t) } },
        select: {
          batchType: true,
          date: true,
          outputQty: true,
          totalCost: true,
          inputs: { select: { qty: true, value: true, item: { select: { name: true, unit: true } } } },
          directCosts: { select: { amount: true, ledger: { select: { name: true } } } },
        },
      });
      const types = [...new Set(batches.map((b) => b.batchType))];
      out.production = types.map((type) => {
        const mine = batches.filter((b) => b.batchType === type);
        const todays = mine.filter((b) => b.date.toISOString().slice(0, 10) === t);
        const avg = monthlyAverageCost(mine.map((b) => ({ totalCost: b.totalCost, outputQty: b.outputQty })));
        // What the month's cost is made of, and what each part adds per output unit.
        const parts = new Map<string, { label: string; kind: 'material' | 'direct'; qty: Dec | null; unit: string | null; value: Dec }>();
        for (const b of mine) {
          for (const i of b.inputs) {
            const p = parts.get('i:' + i.item.name) ?? { label: i.item.name, kind: 'material' as const, qty: ZERO, unit: i.item.unit, value: ZERO };
            p.qty = (p.qty ?? ZERO).plus(d(i.qty));
            p.value = p.value.plus(d(i.value));
            parts.set('i:' + i.item.name, p);
          }
          for (const c of b.directCosts) {
            const p = parts.get('c:' + c.ledger.name) ?? { label: c.ledger.name, kind: 'direct' as const, qty: null, unit: null, value: ZERO };
            p.value = p.value.plus(d(c.amount));
            parts.set('c:' + c.ledger.name, p);
          }
        }
        return {
          batchType: type,
          todayBatches: todays.length,
          todayOutput: qty(sum(todays.map((b) => b.outputQty))),
          monthBatches: mine.length,
          monthOutput: avg.totalOutput,
          monthCost: avg.totalCost,
          monthAvgCostPerUnit: avg.avgCostPerUnit,
          costParts: [...parts.values()].map((p) => ({
            ...p,
            perUnit: avg.totalOutput.gt(0) ? rate(p.value.dividedBy(avg.totalOutput)) : ZERO,
          })),
        };
      });
    }
    return out;
  }

  private async divisionId(companyId: string, division?: string) {
    if (!division) return undefined;
    // Only pass a real division code to the enum column; anything else is looked up as an id (QD-009).
    const isCode = (Object.values(DivisionCode) as string[]).includes(division);
    const div = await this.prisma.division.findFirst({
      where: { companyId, OR: [{ id: division }, ...(isCode ? [{ code: division as DivisionCode }] : [])] },
    });
    if (!div) throw new NotFoundException(`Division ${division} not found.`);
    return div.id;
  }

  /** Per-ledger opening / period Dr / period Cr / closing. Cancelled vouchers are excluded. */
  private async ledgerBalances(companyId: string, from: string, to: string, divisionId?: string, natures?: LedgerNature[]): Promise<TbRow[]> {
    const fromD = dateString(from, 'from');
    const toD = dateString(to, 'to');
    const divFilter = divisionId ? Prisma.sql`AND e."divisionId" = ${divisionId}` : Prisma.empty;
    const natureFilter = natures?.length ? Prisma.sql`AND l.nature::text IN (${Prisma.join(natures)})` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, l."group", l.nature, l."openingBalance", g.name AS "groupName",
        COALESCE(SUM(CASE WHEN e.date < ${fromD}::date THEN e."debitAmount" - e."creditAmount" END), 0) AS pre,
        COALESCE(SUM(CASE WHEN e.date >= ${fromD}::date THEN e."debitAmount" END), 0) AS dr,
        COALESCE(SUM(CASE WHEN e.date >= ${fromD}::date THEN e."creditAmount" END), 0) AS cr
      FROM ledgers l
      LEFT JOIN ledger_groups g ON g.id = l."groupId"
      LEFT JOIN voucher_entries e
        ON e."ledgerId" = l.id AND e."companyId" = l."companyId" AND e.date <= ${toD}::date ${divFilter}
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED')
      WHERE l."companyId" = ${companyId} ${natureFilter}
      GROUP BY l.id, g.name
      ORDER BY l."group", l.name`;
    return rows.map((r) => {
      // Ledger opening balances are company-wide, so they are left out of a division-filtered view.
      const opening = (divisionId ? ZERO : d(r.openingBalance)).plus(d(r.pre));
      const debit = d(r.dr);
      const credit = d(r.cr);
      return { id: r.id, name: r.name, group: r.group, nature: r.nature, groupName: r.groupName ?? null, opening, debit, credit, closing: opening.plus(debit).minus(credit) };
    });
  }

  async trialBalance(companyId: string, q: { from?: string; to?: string; division?: string }) {
    const from = q.from ?? FAR_PAST;
    const to = q.to ?? today();
    const divisionId = await this.divisionId(companyId, q.division);
    const rows = (await this.ledgerBalances(companyId, from, to, divisionId)).filter(
      (r) => !r.opening.eq(0) || !r.debit.eq(0) || !r.credit.eq(0),
    );
    const out = rows.map((r) => ({
      ledgerId: r.id,
      ledger: r.name,
      group: r.group,
      groupName: r.groupName,
      openingDr: r.opening.gt(0) ? r.opening : ZERO,
      openingCr: r.opening.lt(0) ? r.opening.negated() : ZERO,
      periodDr: r.debit,
      periodCr: r.credit,
      closingDr: r.closing.gt(0) ? r.closing : ZERO,
      closingCr: r.closing.lt(0) ? r.closing.negated() : ZERO,
    }));
    const totals = {
      openingDr: sum(out.map((r) => r.openingDr)),
      openingCr: sum(out.map((r) => r.openingCr)),
      periodDr: sum(out.map((r) => r.periodDr)),
      periodCr: sum(out.map((r) => r.periodCr)),
      closingDr: sum(out.map((r) => r.closingDr)),
      closingCr: sum(out.map((r) => r.closingCr)),
    };
    // Tally-style group rollup (Sundry Debtors, Duties & Taxes...), net closing per group.
    const groupNames = [...new Set(out.map((r) => `${r.group}|${r.groupName ?? 'Ungrouped'}`))];
    const groups = groupNames.map((k) => {
      const [primary, name] = k.split('|');
      const mine = out.filter((r) => r.group === primary && (r.groupName ?? 'Ungrouped') === name);
      const net = sum(mine.map((r) => r.closingDr.minus(r.closingCr)));
      return { primary, name, ledgers: mine.length, closingDr: net.gt(0) ? net : ZERO, closingCr: net.lt(0) ? net.negated() : ZERO };
    });
    // Every posted voucher balances, so any closing difference can only come from unmatched opening balances.
    const difference = totals.closingDr.minus(totals.closingCr);
    return {
      from: q.from ?? null,
      to,
      division: q.division ?? null,
      note: divisionId ? 'Division view: ledger opening balances are company-wide and are not included.' : undefined,
      rows: out,
      groups,
      totals,
      differenceInOpeningBalances: difference,
      balanced: difference.eq(0) && totals.periodDr.eq(totals.periodCr),
    };
  }

  async balanceSheet(companyId: string, q: { asOf?: string }) {
    const asOf = q.asOf ?? today();
    const rows = await this.ledgerBalances(companyId, FAR_PAST, asOf);
    const section = (group: LedgerGroup, sign: 1 | -1) =>
      rows
        .filter((r) => r.group === group && !r.closing.eq(0))
        .map((r) => ({ ledgerId: r.id, ledger: r.name, nature: r.nature, amount: sign === 1 ? r.closing : r.closing.negated() }));
    const assets = section('ASSET', 1);
    const liabilities = section('LIABILITY', -1);
    const equity = section('EQUITY', -1);
    const income = sum(rows.filter((r) => r.group === 'INCOME').map((r) => r.closing.negated()));
    const expenses = sum(rows.filter((r) => r.group === 'DIRECT_EXPENSE' || r.group === 'INDIRECT_EXPENSE').map((r) => r.closing));
    const profit = income.minus(expenses);

    const totalAssets = sum(assets.map((a) => a.amount));
    const totalLiabilities = sum(liabilities.map((a) => a.amount));
    const totalEquity = sum(equity.map((a) => a.amount)).plus(profit);
    const difference = totalAssets.minus(totalLiabilities).minus(totalEquity);

    // Tally-style groups, with the stock broken down item by item.
    const stock = (await this.stockSummary(companyId, { to: asOf })).items.filter((i) => !i.closing.qty.eq(0) || !i.closing.value.eq(0));
    const group = (lines: { ledgerId: string | null; ledger: string; nature: string; amount: Dec }[], order: [string, (n: string) => boolean][]) =>
      order
        .map(([name, test]) => {
          const mine = lines.filter((l) => test(l.nature));
          return {
            name,
            total: sum(mine.map((l) => l.amount)),
            ledgers: mine,
            ...(name === 'Stock-in-hand'
              ? { items: stock.map((i) => ({ item: i.item, unit: i.unit, qty: i.closing.qty, rate: i.closing.avgRate, value: i.closing.value })) }
              : {}),
          };
        })
        .filter((g) => g.ledgers.length);
    const groups = {
      capital: [
        { name: 'Capital Account', total: sum(equity.map((l) => l.amount)), ledgers: equity },
        { name: 'Profit & Loss A/c', total: profit, ledgers: [{ ledgerId: null, ledger: 'Current period profit / (loss)', nature: 'PL', amount: profit }] },
      ].filter((g) => g.ledgers.length && (g.name !== 'Capital Account' || equity.length)),
      liabilities: group(liabilities, [
        ['Sundry Creditors', (n) => n === 'SUPPLIER'],
        ['Loans & Other Liabilities', (n) => n !== 'SUPPLIER'],
      ]),
      assets: group(assets, [
        ['Stock-in-hand', (n) => n === 'STOCK'],
        ['Sundry Debtors', (n) => n === 'CUSTOMER'],
        ['Bank Accounts', (n) => n === 'BANK'],
        ['Cash-in-hand', (n) => n === 'CASH'],
        ['Other Assets', (n) => !['STOCK', 'CUSTOMER', 'BANK', 'CASH'].includes(n)],
      ]),
    };
    return {
      asOf,
      groups,
      assets,
      liabilities,
      equity: [...equity, { ledgerId: null, ledger: 'Profit & Loss A/c (current)', nature: 'PL', amount: profit }],
      totals: {
        assets: totalAssets,
        liabilities: totalLiabilities,
        equity: totalEquity,
        liabilitiesAndEquity: totalLiabilities.plus(totalEquity),
      },
      differenceInOpeningBalances: difference,
      balanced: difference.eq(0),
    };
  }

  /** Per-ledger period figures for P&L ledgers: debit, credit, and credits that came from production absorption. */
  private async plLedgers(companyId: string, from: string, to: string, divisionId?: string) {
    const divFilter = divisionId ? Prisma.sql`AND e."divisionId" = ${divisionId}` : Prisma.empty;
    return this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, l."group", l."systemKey",
        COALESCE(SUM(e."debitAmount"), 0) AS dr,
        COALESCE(SUM(e."creditAmount"), 0) AS cr,
        COALESCE(SUM(CASE WHEN v."voucherType" = 'PRODUCTION' THEN e."creditAmount" ELSE 0 END), 0) AS absorbed
      FROM ledgers l
      JOIN voucher_entries e ON e."ledgerId" = l.id AND e.date >= ${from}::date AND e.date <= ${to}::date ${divFilter}
      JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED' AND v."voucherType" <> 'YEAR_CLOSE'
      WHERE l."companyId" = ${companyId} AND l."group" IN ('INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE')
      GROUP BY l.id
      ORDER BY l."group", l.name`;
  }

  /**
   * Detailed Profit & Loss (Tally style):
   * Sales & other income − Cost of goods sold − Direct expenses (net of what was absorbed into stock)
   * = Gross profit; − each indirect expense = Net profit.
   */
  /** Default start of "this period" for P&L: the day after the last closed financial year (else the beginning). */
  private async openPeriodStart(companyId: string) {
    const last = await this.prisma.financialYear.findFirst({ where: { companyId, status: 'CLOSED' }, orderBy: { endDate: 'desc' } });
    if (!last) return FAR_PAST;
    const dt = new Date(last.endDate);
    dt.setUTCDate(dt.getUTCDate() + 1);
    return dt.toISOString().slice(0, 10);
  }

  async profitLoss(companyId: string, q: { from?: string; to?: string; division?: string }) {
    const from = dateString(q.from ?? (await this.openPeriodStart(companyId)), 'from');
    const to = dateString(q.to ?? today(), 'to');
    const divisionId = await this.divisionId(companyId, q.division);
    const rows = await this.plLedgers(companyId, from, to, divisionId);
    const line = (r: any, amount: Dec) => ({ ledgerId: r.id, ledger: r.name, amount });
    const income = rows.filter((r) => r.group === 'INCOME').map((r) => line(r, d(r.cr).minus(d(r.dr))));
    const cogsRow = rows.find((r) => r.systemKey === 'COGS');
    const cogs = cogsRow ? d(cogsRow.dr).minus(d(cogsRow.cr)) : ZERO;
    const direct = rows
      .filter((r) => r.group === 'DIRECT_EXPENSE' && r.systemKey !== 'COGS')
      .map((r) => {
        const absorbed = d(r.absorbed);
        const otherCredits = d(r.cr).minus(absorbed);
        const incurred = d(r.dr).minus(otherCredits);
        return { ledgerId: r.id, ledger: r.name, incurred, absorbedIntoStock: absorbed, amount: incurred.minus(absorbed) };
      });
    const indirect = rows.filter((r) => r.group === 'INDIRECT_EXPENSE').map((r) => line(r, d(r.dr).minus(d(r.cr))));
    const totalIncome = sum(income.map((l) => l.amount));
    const totalDirect = sum(direct.map((l) => l.amount));
    const totalIndirect = sum(indirect.map((l) => l.amount));
    const grossProfit = totalIncome.minus(cogs).minus(totalDirect);
    return {
      from: q.from ?? (from === FAR_PAST ? null : from),
      to,
      division: q.division ?? null,
      income,
      totalIncome,
      costOfGoodsSold: { ledgerId: cogsRow?.id ?? null, amount: cogs },
      directExpenses: direct,
      totalDirect,
      grossProfit,
      indirectExpenses: indirect,
      totalIndirect,
      netProfit: grossProfit.minus(totalIndirect),
    };
  }

  /**
   * Expense analysis: money actually spent per expense ledger (production absorption excluded),
   * month by month and division by division, with each ledger's share of the total.
   */
  async expenseAnalysis(companyId: string, q: { from?: string; to?: string }) {
    const from = dateString(q.from ?? today().slice(0, 8) + '01', 'from');
    const to = dateString(q.to ?? today(), 'to');
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT l.id, l.name, l."group", to_char(e.date, 'YYYY-MM') AS month, dv.code AS division,
        SUM(e."debitAmount" - e."creditAmount") AS amount, COUNT(*)::int AS entries
      FROM voucher_entries e
      JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED' AND v."voucherType" NOT IN ('PRODUCTION', 'YEAR_CLOSE')
      JOIN ledgers l ON l.id = e."ledgerId"
      JOIN divisions dv ON dv.id = e."divisionId"
      WHERE e."companyId" = ${companyId} AND e.date >= ${from}::date AND e.date <= ${to}::date
        AND l."group" IN ('DIRECT_EXPENSE', 'INDIRECT_EXPENSE') AND COALESCE(l."systemKey", '') <> 'COGS'
      GROUP BY l.id, l.name, l."group", month, dv.code`;
    const months = [...new Set(rows.map((r) => r.month))].sort();
    const divisions = [...new Set(rows.map((r) => r.division))].sort();
    const byLedger = new Map<string, any>();
    for (const r of rows) {
      const e = byLedger.get(r.id) ?? { ledgerId: r.id, ledger: r.name, group: r.group, total: ZERO, entries: 0, byMonth: {} as Record<string, Dec>, byDivision: {} as Record<string, Dec> };
      const a = d(r.amount);
      e.total = e.total.plus(a);
      e.entries += r.entries;
      e.byMonth[r.month] = (e.byMonth[r.month] ?? ZERO).plus(a);
      e.byDivision[r.division] = (e.byDivision[r.division] ?? ZERO).plus(a);
      byLedger.set(r.id, e);
    }
    const ledgers = [...byLedger.values()].sort((a, b) => b.total.comparedTo(a.total));
    const total = sum(ledgers.map((l) => l.total));
    return {
      from,
      to,
      months,
      divisions,
      ledgers: ledgers.map((l) => ({ ...l, sharePct: total.gt(0) ? rate(l.total.dividedBy(total).times(100)) : ZERO })),
      monthTotals: Object.fromEntries(months.map((m) => [m, sum(ledgers.map((l) => l.byMonth[m] ?? ZERO))])),
      divisionTotals: Object.fromEntries(divisions.map((dv) => [dv, sum(ledgers.map((l) => l.byDivision[dv] ?? ZERO))])),
      total,
    };
  }

  /**
   * Division-wise P&L. Direct expenses are shown gross, then the part absorbed into stock by production
   * batches (that cost reaches P&L later as Cost of Goods Sold when the stock is sold).
   */
  async divisionPL(companyId: string, q: { from?: string; to?: string }) {
    const fromD = dateString(q.from ?? (await this.openPeriodStart(companyId)), 'from');
    const toD = dateString(q.to ?? today(), 'to');
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT dv.id AS "divisionId", dv.code, l.id AS "ledgerId", l.name, l."group",
        SUM(e."debitAmount") AS dr, SUM(e."creditAmount") AS cr,
        SUM(CASE WHEN v."voucherType" = 'PRODUCTION' THEN e."creditAmount" ELSE 0 END) AS absorbed
      FROM voucher_entries e
      JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED' AND v."voucherType" <> 'YEAR_CLOSE'
      JOIN ledgers l ON l.id = e."ledgerId"
      JOIN divisions dv ON dv.id = e."divisionId"
      WHERE e."companyId" = ${companyId} AND e.date >= ${fromD}::date AND e.date <= ${toD}::date
        AND l."group" IN ('INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE')
      GROUP BY dv.id, dv.code, l.id, l.name, l."group"
      ORDER BY dv.code, l."group", l.name`;
    const divisions = await this.prisma.division.findMany({ where: { companyId }, orderBy: { code: 'asc' } });
    const result = divisions.map((dv) => {
      const mine = rows.filter((r) => r.divisionId === dv.id);
      const lines = mine.map((r) => ({
        ledger: r.name,
        group: r.group as LedgerGroup,
        amount: r.group === 'INCOME' ? d(r.cr).minus(d(r.dr)) : d(r.dr).minus(d(r.cr)),
        absorbedIntoStock: r.group === 'DIRECT_EXPENSE' ? d(r.absorbed) : ZERO,
      }));
      const tot = (g: LedgerGroup) => sum(lines.filter((l) => l.group === g).map((l) => l.amount));
      const income = tot('INCOME');
      const direct = tot('DIRECT_EXPENSE');
      const indirect = tot('INDIRECT_EXPENSE');
      return {
        division: dv.code,
        income,
        directExpenses: direct,
        directAbsorbedIntoStock: sum(lines.map((l) => l.absorbedIntoStock)),
        grossProfit: income.minus(direct),
        indirectExpenses: indirect,
        netProfit: income.minus(direct).minus(indirect),
        lines,
      };
    });
    const total = {
      income: sum(result.map((r) => r.income)),
      directExpenses: sum(result.map((r) => r.directExpenses)),
      indirectExpenses: sum(result.map((r) => r.indirectExpenses)),
      netProfit: sum(result.map((r) => r.netProfit)),
    };
    return { from: q.from ?? null, to: q.to ?? today(), divisions: result, total };
  }

  async yieldReport(companyId: string, q: { from?: string; to?: string; type?: string }) {
    const batches = await this.prisma.productionBatch.findMany({
      where: {
        companyId,
        voucher: { status: 'POSTED' },
        ...(q.type ? { batchType: q.type as BatchType } : {}),
        date: { gte: parseDate(q.from ?? FAR_PAST, 'from'), lte: parseDate(q.to ?? today(), 'to') },
      },
      include: { outputs: { include: { item: { select: { name: true } } } }, inputs: { include: { item: { select: { name: true } } } } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    const daily = batches.map((b) => ({
      batchNumber: b.batchNumber,
      batchType: b.batchType,
      date: b.date.toISOString().slice(0, 10),
      holesDrilled: b.holesDrilled,
      inputQty: b.inputQty,
      wastagePct: b.wastagePct,
      wastageQty: b.wastageQty,
      yieldRatioPct: b.yieldRatioPct,
      estimatedOutputQty: b.estimatedOutputQty,
      outputQty: b.outputQty,
      // Blasting: how far the counted loads were from the estimate.
      outputVariancePct:
        b.estimatedOutputQty && d(b.estimatedOutputQty).gt(0)
          ? rate(d(b.outputQty).minus(d(b.estimatedOutputQty)).dividedBy(d(b.estimatedOutputQty)).times(100))
          : null,
      totalCost: b.totalCost,
      unitCost: b.unitCost,
      inputs: b.inputs.map((i) => ({ item: i.item.name, qty: i.qty, value: i.value })),
      outputs: b.outputs.map((o) => ({ item: o.item.name, qty: o.qty, value: o.value })),
    }));

    const groups = new Map<string, typeof batches>();
    for (const b of batches) {
      const key = `${b.batchType}|${b.date.toISOString().slice(0, 7)}`;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    const monthly = [...groups.entries()].map(([key, list]) => {
      const [batchType, month] = key.split('|');
      const avg = monthlyAverageCost(list.map((b) => ({ totalCost: b.totalCost, outputQty: b.outputQty })));
      const inputQty = qty(sum(list.map((b) => b.inputQty)));
      const wastageQty = qty(sum(list.map((b) => b.wastageQty)));
      const holes = list.reduce((n, b) => n + (b.holesDrilled ?? 0), 0);
      const estimated = qty(sum(list.map((b) => b.estimatedOutputQty ?? 0)));
      return {
        month,
        batchType,
        batches: avg.batchCount,
        holesDrilled: holes || null,
        inputQty,
        wastageQty,
        actualWastagePct: inputQty.gt(0) ? rate(wastageQty.dividedBy(inputQty).times(100)) : null,
        outputQty: avg.totalOutput,
        actualYieldPerHundredHoles: holes ? rate(avg.totalOutput.dividedBy(holes).times(100)) : null,
        estimatedOutputQty: holes ? estimated : null,
        totalCost: avg.totalCost,
        avgCostPerUnit: avg.avgCostPerUnit,
      };
    });
    return { from: q.from ?? null, to: q.to ?? today(), daily, monthly };
  }

  async stockSummary(companyId: string, q: { from?: string; to?: string }) {
    const fromD = dateString(q.from ?? FAR_PAST, 'from');
    const toD = dateString(q.to ?? today(), 'to');
    const rows = await this.prisma.$queryRaw<any[]>`
      SELECT i.id, i.code, i.name, i.unit, i.category,
        COALESCE(SUM(CASE WHEN m.date < ${fromD}::date THEN m."qtyIn" - m."qtyOut" END), 0) AS "openQty",
        COALESCE(SUM(CASE WHEN m.date < ${fromD}::date THEN CASE WHEN m."qtyIn" > 0 THEN m.value ELSE -m.value END END), 0) AS "openVal",
        -- inward: purchase, production, opening, sales returns, count excess (every movement that adds stock)
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m."qtyIn" > 0 THEN m."qtyIn" END), 0) AS "inQty",
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m."qtyIn" > 0 THEN m.value END), 0) AS "inVal",
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m.type = 'PRODUCTION_OUT' THEN m."qtyOut" END), 0) AS "useQty",
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m.type = 'PRODUCTION_OUT' THEN m.value END), 0) AS "useVal",
        -- outward: sales, purchase returns, count shortage (every other movement that takes stock out)
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m."qtyOut" > 0 AND m.type <> 'PRODUCTION_OUT' THEN m."qtyOut" END), 0) AS "outQty",
        COALESCE(SUM(CASE WHEN m.date >= ${fromD}::date AND m."qtyOut" > 0 AND m.type <> 'PRODUCTION_OUT' THEN m.value END), 0) AS "outVal"
      FROM items i
      LEFT JOIN item_movements m ON m."itemId" = i.id AND m.date <= ${toD}::date
        AND (m."voucherId" IS NULL OR EXISTS (SELECT 1 FROM vouchers v WHERE v.id = m."voucherId" AND v.status = 'POSTED'))
      WHERE i."companyId" = ${companyId}
      GROUP BY i.id
      ORDER BY i.category, i.name`;
    const wastage = await this.prisma.$queryRaw<any[]>`
      SELECT bi."itemId", SUM(b."wastageQty") AS w
      FROM production_batches b JOIN production_batch_inputs bi ON bi."batchId" = b.id
      WHERE b."companyId" = ${companyId} AND b.date >= ${fromD}::date AND b.date <= ${toD}::date AND b."batchType" <> 'BLASTING'
        AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = b."voucherId" AND v.status = 'POSTED')
      GROUP BY bi."itemId"`;
    const w = new Map(wastage.map((r) => [r.itemId, d(r.w)]));
    const items = rows.map((r) => {
      const opening = { qty: d(r.openQty), value: d(r.openVal) };
      const inward = { qty: d(r.inQty), value: d(r.inVal) };
      const consumed = { qty: d(r.useQty), value: d(r.useVal) };
      const outward = { qty: d(r.outQty), value: d(r.outVal) };
      const closingQty = opening.qty.plus(inward.qty).minus(consumed.qty).minus(outward.qty);
      const closingValue = opening.value.plus(inward.value).minus(consumed.value).minus(outward.value);
      return {
        itemId: r.id,
        code: r.code,
        item: r.name,
        unit: r.unit,
        category: r.category,
        opening,
        inward,
        consumed,
        wastageQty: w.get(r.id) ?? ZERO,
        outward,
        closing: { qty: closingQty, value: closingValue, avgRate: closingQty.gt(0) ? rate(closingValue.dividedBy(closingQty)) : ZERO },
      };
    });
    return { from: q.from ?? null, to: q.to ?? today(), valuation: 'Weighted average', items, totalClosingValue: money(sum(items.map((i) => i.closing.value))) };
  }

  async ledgerStatement(companyId: string, ledgerId: string, q: { from?: string; to?: string }) {
    const ledger = await this.prisma.ledger.findFirst({ where: { id: ledgerId, companyId } });
    if (!ledger) throw new NotFoundException('Ledger not found.');
    const fromD = parseDate(q.from ?? FAR_PAST, 'from');
    const toD = parseDate(q.to ?? today(), 'to');
    const before = await this.prisma.voucherEntry.aggregate({
      where: { ledgerId, companyId, date: { lt: fromD }, voucher: { status: 'POSTED' } },
      _sum: { debitAmount: true, creditAmount: true },
    });
    let balance = d(ledger.openingBalance).plus(d(before._sum.debitAmount)).minus(d(before._sum.creditAmount));
    const opening = balance;
    const entries = await this.prisma.voucherEntry.findMany({
      where: { ledgerId, companyId, date: { gte: fromD, lte: toD }, voucher: { status: 'POSTED' } },
      include: { voucher: { select: { id: true, voucherType: true, voucherNumber: true, narration: true } }, division: { select: { code: true } } },
      orderBy: [{ date: 'asc' }, { voucher: { createdAt: 'asc' } }, { lineNo: 'asc' }],
    });
    const lines = entries.map((e) => {
      balance = balance.plus(d(e.debitAmount)).minus(d(e.creditAmount));
      return {
        date: e.date.toISOString().slice(0, 10),
        voucherId: e.voucher.id,
        voucherType: e.voucher.voucherType,
        voucherNumber: e.voucher.voucherNumber,
        narration: e.voucher.narration,
        division: e.division.code,
        debit: e.debitAmount,
        credit: e.creditAmount,
        balance,
      };
    });
    return { ledger: { id: ledger.id, name: ledger.name, group: ledger.group }, opening, lines, closing: balance };
  }

  /** Super admin: the same report for every company side by side, plus combined totals where they add up. */
  async consolidated<T>(fn: (companyId: string) => Promise<T>) {
    const companies = await this.prisma.company.findMany({ where: { businessType: { not: null } }, orderBy: { name: 'asc' } });
    const reports = [];
    for (const c of companies) reports.push({ company: { id: c.id, name: c.name }, report: await fn(c.id) });
    return reports;
  }

  /** Every ledger of the given natures / groups (zero balances included) — Parties, Bank, Accounts screens. */
  async balances(companyId: string, q: { from?: string; to?: string; nature?: string; group?: string }) {
    const to = q.to ?? today();
    const from = q.from ?? FAR_PAST;
    const natures = q.nature ? q.nature.split(',').map((x) => x.trim().toUpperCase()) : null;
    const groups = q.group ? q.group.split(',').map((x) => x.trim().toUpperCase()) : null;
    const meta = new Map(
      (await this.prisma.ledger.findMany({ where: { companyId }, select: { id: true, isActive: true, systemKey: true, defaultDivision: true } })).map((l) => [l.id, l]),
    );
    const rows = (await this.ledgerBalances(companyId, from, to))
      .filter((r) => (!natures || natures.includes(r.nature)) && (!groups || groups.includes(r.group)))
      .map((r) => ({
        ledgerId: r.id,
        name: r.name,
        group: r.group,
        nature: r.nature,
        isActive: meta.get(r.id)?.isActive ?? true,
        system: !!meta.get(r.id)?.systemKey,
        opening: r.opening,
        debit: r.debit,
        credit: r.credit,
        closing: r.closing, // signed: + Dr, − Cr
      }));
    return { from: q.from ?? null, to, rows };
  }

  /** Sale bills (sales invoices) with customer, items and status. */
  async salesRegister(companyId: string, q: { from?: string; to?: string }) {
    const to = q.to ?? today();
    const where = { companyId, date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), lte: parseDate(to, 'to') } };
    checkListSize(await this.prisma.salesInvoice.count({ where }), 'sales bills');
    const invoices = await this.prisma.salesInvoice.findMany({
      where,
      include: {
        customerLedger: { select: { id: true, name: true, nature: true } },
        voucher: { select: { id: true, status: true, voucherNumber: true } },
        items: { include: { item: { select: { name: true, unit: true } } } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    return invoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      date: i.date,
      customerId: i.customerLedger.id,
      customer: i.customerLedger.name,
      paidNow: i.customerLedger.nature !== 'CUSTOMER', // billed straight to cash / bank
      vehicleNo: i.vehicleNo,
      total: i.totalAmount,
      status: i.voucher.status,
      voucherId: i.voucher.id,
      lines: i.items.map((l: any) => ({ item: l.item.name, unit: l.item.unit, qty: l.qty })),
    }));
  }

  /** Purchase bills: supplier (the credited ledger), items bought and amount. */
  async purchaseRegister(companyId: string, q: { from?: string; to?: string }) {
    const to = q.to ?? today();
    const where = { companyId, voucherType: 'PURCHASE' as const, date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), lte: parseDate(to, 'to') } };
    checkListSize(await this.prisma.voucher.count({ where }), 'purchases');
    const vouchers = await this.prisma.voucher.findMany({
      where,
      include: {
        entries: { where: { creditAmount: { gt: 0 } }, include: { ledger: { select: { id: true, name: true, nature: true } } } },
        movements: { where: { qtyIn: { gt: 0 } }, include: { item: { select: { name: true, unit: true } } } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    return vouchers.map((v) => {
      const party = v.entries[0]?.ledger;
      return {
        id: v.id,
        voucherNumber: v.voucherNumber,
        date: v.date,
        supplierInvoiceNo: v.referenceNo,
        supplierId: party?.id ?? null,
        supplier: party?.name ?? '—',
        paidNow: party ? party.nature !== 'SUPPLIER' : false,
        total: v.totalAmount,
        status: v.status,
        narration: v.narration,
        lines: v.movements.map((m) => ({ item: m.item.name, unit: m.item.unit, qty: m.qtyIn, value: m.value })),
      };
    });
  }
}

