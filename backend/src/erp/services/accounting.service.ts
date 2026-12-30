import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { CostCentreKind, Ledger, LedgerGroup } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErpUser } from '../common/erp-auth';
import { AccountingSettings, readSettings } from '../core/accounting-settings';
import { PostingService, Tx, dateString, parseDate } from '../core/posting.service';
import { yearCloseEntries } from '../engine/accounting';
import { EngineError, checkListSize, d, money, sum } from '../engine/decimal';
import { BillsService } from './bills.service';

// ---------------------------------------------------------------------------------------------
// Chart of accounts additions: Tally-style group tree + the system ledgers the new features post to.
// ---------------------------------------------------------------------------------------------

interface GroupSeed {
  key: string;
  name: string;
  primary: LedgerGroup;
  parent?: string;
}

export const GROUP_TREE: GroupSeed[] = [
  { key: 'CURRENT_ASSETS', name: 'Current Assets', primary: 'ASSET' },
  { key: 'SUNDRY_DEBTORS', name: 'Sundry Debtors', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'BANK_ACCOUNTS', name: 'Bank Accounts', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'CASH_IN_HAND', name: 'Cash-in-Hand', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'STOCK_IN_HAND', name: 'Stock-in-Hand', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'LOANS_ADVANCES', name: 'Loans & Advances (Asset)', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'INPUT_TAX', name: 'Input Tax Credit', primary: 'ASSET', parent: 'CURRENT_ASSETS' },
  { key: 'FIXED_ASSETS', name: 'Fixed Assets', primary: 'ASSET' },
  { key: 'CURRENT_LIABILITIES', name: 'Current Liabilities', primary: 'LIABILITY' },
  { key: 'SUNDRY_CREDITORS', name: 'Sundry Creditors', primary: 'LIABILITY', parent: 'CURRENT_LIABILITIES' },
  { key: 'DUTIES_TAXES', name: 'Duties & Taxes', primary: 'LIABILITY', parent: 'CURRENT_LIABILITIES' },
  { key: 'PROVISIONS', name: 'Provisions & Payables', primary: 'LIABILITY', parent: 'CURRENT_LIABILITIES' },
  { key: 'LOANS_LIABILITY', name: 'Loans (Liability)', primary: 'LIABILITY' },
  { key: 'CAPITAL_ACCOUNT', name: 'Capital Account', primary: 'EQUITY' },
  { key: 'RESERVES_SURPLUS', name: 'Reserves & Surplus', primary: 'EQUITY' },
  { key: 'SALES_ACCOUNTS', name: 'Sales Accounts', primary: 'INCOME' },
  { key: 'OTHER_INCOME', name: 'Other Income', primary: 'INCOME' },
  { key: 'DIRECT_EXPENSES', name: 'Direct Expenses', primary: 'DIRECT_EXPENSE' },
  { key: 'INDIRECT_EXPENSES', name: 'Indirect Expenses', primary: 'INDIRECT_EXPENSE' },
];

const SYSTEM_LEDGERS: { key: string; name: string; group: LedgerGroup; groupKey: string }[] = [
  { key: 'RESERVES', name: 'Reserves & Surplus', group: 'EQUITY', groupKey: 'RESERVES_SURPLUS' },
  { key: 'STOCK_ADJUSTMENT', name: 'Stock Shortage / Excess', group: 'INDIRECT_EXPENSE', groupKey: 'INDIRECT_EXPENSES' },
  { key: 'PURCHASE_DIFFERENCE', name: 'Purchase Rate Difference', group: 'DIRECT_EXPENSE', groupKey: 'DIRECT_EXPENSES' },
  { key: 'PRODUCTION_PAYABLE', name: 'Production Expenses Payable', group: 'LIABILITY', groupKey: 'PROVISIONS' },
  { key: 'BANK_CHARGES', name: 'Bank Charges', group: 'INDIRECT_EXPENSE', groupKey: 'INDIRECT_EXPENSES' },
  { key: 'OUTPUT_CGST', name: 'Output CGST', group: 'LIABILITY', groupKey: 'DUTIES_TAXES' },
  { key: 'OUTPUT_SGST', name: 'Output SGST', group: 'LIABILITY', groupKey: 'DUTIES_TAXES' },
  { key: 'OUTPUT_IGST', name: 'Output IGST', group: 'LIABILITY', groupKey: 'DUTIES_TAXES' },
  { key: 'INPUT_CGST', name: 'Input CGST', group: 'ASSET', groupKey: 'INPUT_TAX' },
  { key: 'INPUT_SGST', name: 'Input SGST', group: 'ASSET', groupKey: 'INPUT_TAX' },
  { key: 'INPUT_IGST', name: 'Input IGST', group: 'ASSET', groupKey: 'INPUT_TAX' },
];

/** Group a ledger sits in when none was chosen (by nature, system key, then primary group). */
export function defaultGroupKey(l: Pick<Ledger, 'nature' | 'group' | 'systemKey'>): string {
  const byNature: Record<string, string> = { CUSTOMER: 'SUNDRY_DEBTORS', SUPPLIER: 'SUNDRY_CREDITORS', BANK: 'BANK_ACCOUNTS', CASH: 'CASH_IN_HAND', STOCK: 'STOCK_IN_HAND' };
  if (byNature[l.nature]) return byNature[l.nature];
  const sys = SYSTEM_LEDGERS.find((s) => s.key === l.systemKey);
  if (sys) return sys.groupKey;
  switch (l.group) {
    case 'ASSET':
      return 'CURRENT_ASSETS';
    case 'LIABILITY':
      return 'CURRENT_LIABILITIES';
    case 'EQUITY':
      return 'CAPITAL_ACCOUNT';
    case 'INCOME':
      return ['SALES', 'TRANSPORT_INCOME'].includes(l.systemKey ?? '') ? 'SALES_ACCOUNTS' : 'OTHER_INCOME';
    case 'DIRECT_EXPENSE':
      return 'DIRECT_EXPENSES';
    default:
      return 'INDIRECT_EXPENSES';
  }
}

const iso = (dt: Date) => dt.toISOString().slice(0, 10);

@Injectable()
export class AccountingService implements OnModuleInit {
  private readonly log = new Logger('Accounting');

  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
    private readonly bills: BillsService,
  ) {}

  /** Brings every company's chart of accounts up to date (idempotent; safe on every start). */
  async onModuleInit() {
    if (process.env.ERP_SKIP_ACCOUNTING_SETUP === '1') return;
    try {
      const companies = await this.prisma.company.findMany({ select: { id: true } });
      for (const c of companies) await this.ensure(c.id);
    } catch (e: any) {
      this.log.error(`Accounting setup skipped: ${e?.message ?? e}`);
    }
  }

  async ensure(companyId: string) {
    await this.posting.run(async (tx) => {
      // 1. group tree
      const existing = await tx.ledgerGroupNode.findMany({ where: { companyId } });
      const byKey = new Map(existing.filter((g) => g.systemKey).map((g) => [g.systemKey!, g]));
      for (const g of GROUP_TREE) {
        if (byKey.has(g.key)) continue;
        const parentId = g.parent ? byKey.get(g.parent)?.id : undefined;
        const clash = existing.find((x) => x.name === g.name);
        const node = clash
          ? await tx.ledgerGroupNode.update({ where: { id: clash.id }, data: { systemKey: g.key, isSystem: true } })
          : await tx.ledgerGroupNode.create({ data: { companyId, name: g.name, primary: g.primary, parentId, systemKey: g.key, isSystem: true } });
        byKey.set(g.key, node);
      }
      // 2. system ledgers
      for (const s of SYSTEM_LEDGERS) {
        const have = await tx.ledger.findUnique({ where: { companyId_systemKey: { companyId, systemKey: s.key } } });
        if (have) continue;
        const sameName = await tx.ledger.findUnique({ where: { companyId_name: { companyId, name: s.name } } });
        if (sameName && !sameName.systemKey && sameName.group === s.group) {
          await tx.ledger.update({ where: { id: sameName.id }, data: { systemKey: s.key } });
        } else {
          await tx.ledger.create({
            data: { companyId, name: sameName ? `${s.name} (system)` : s.name, group: s.group, systemKey: s.key, groupId: byKey.get(s.groupKey)?.id },
          });
        }
      }
      // 3. every ledger without a group goes to its default group
      const loose = await tx.ledger.findMany({ where: { companyId, groupId: null } });
      for (const l of loose) {
        const g = byKey.get(defaultGroupKey(l));
        if (g) await tx.ledger.update({ where: { id: l.id }, data: { groupId: g.id } });
      }
      // 4. cost centres for vehicles and machines
      const members = await tx.erpMember.findMany({ where: { companyId, kind: { in: ['VEHICLE', 'MACHINERY'] }, costCentre: null } });
      for (const m of members) await this.costCentreForMember(tx, m);
      // 5. bill refs for data entered before bill-wise (once)
      const company = await tx.company.findUniqueOrThrow({ where: { id: companyId } });
      const settings = readSettings(company.accountingSettings);
      if (!settings.billRefsBackfilled) {
        await this.bills.backfill(tx, companyId);
        await tx.company.update({ where: { id: companyId }, data: { accountingSettings: { ...(company.accountingSettings as object | null ?? {}), billRefsBackfilled: true } } });
      }
    });
  }

  async costCentreForMember(tx: Tx, m: { id: string; companyId: string; kind: string; name: string; code: string | null }) {
    if (m.kind !== 'VEHICLE' && m.kind !== 'MACHINERY') return null;
    const base = m.kind === 'VEHICLE' ? `Vehicle ${m.code || m.name}` : `Machine ${m.name}`;
    let name = base;
    for (let i = 2; await tx.costCentre.findUnique({ where: { companyId_name: { companyId: m.companyId, name } } }); i++) name = `${base} (${i})`;
    return tx.costCentre.create({ data: { companyId: m.companyId, name, kind: m.kind === 'VEHICLE' ? 'VEHICLE' : 'MACHINE', memberId: m.id } });
  }

  // ------------------------------------------------------------------ settings & period lock

  async getSettings(companyId: string) {
    const c = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { accountingSettings: true, lockedUpTo: true, state: true, taxNumber: true } });
    const s = readSettings(c.accountingSettings);
    delete s.billRefsBackfilled;
    return { ...s, lockedUpTo: c.lockedUpTo ? iso(c.lockedUpTo) : null };
  }

  async updateSettings(u: ErpUser, dto: { warnings?: Partial<AccountingSettings['warnings']>; productionCostMode?: string; gst?: Partial<AccountingSettings['gst']>; lockedUpTo?: string | null }) {
    return this.posting.run(async (tx) => {
      const c = await tx.company.findUniqueOrThrow({ where: { id: u.companyId } });
      const before = { ...readSettings(c.accountingSettings), lockedUpTo: c.lockedUpTo ? iso(c.lockedUpTo) : null };
      const next: AccountingSettings = {
        ...before,
        warnings: { ...before.warnings, ...pickBools(dto.warnings) },
        productionCostMode: dto.productionCostMode === 'ACCRUE' ? 'ACCRUE' : dto.productionCostMode === 'ABSORB' ? 'ABSORB' : before.productionCostMode,
        gst: { ...before.gst, ...pickGst(dto.gst) },
      };
      if (next.gst.stateCode && !/^\d{2}$/.test(next.gst.stateCode)) throw new EngineError('GST state code is 2 digits (e.g. 32 for Kerala).');
      if (next.gst.gstin && !/^[0-9A-Z]{15}$/.test(next.gst.gstin)) throw new EngineError('GSTIN must be 15 letters/digits.');
      if (next.gst.enabled && !next.gst.stateCode) throw new EngineError('Enter the company GST state code before turning GST on.');
      let lockedUpTo = c.lockedUpTo;
      if (dto.lockedUpTo !== undefined) lockedUpTo = dto.lockedUpTo ? parseDate(dto.lockedUpTo, 'lockedUpTo') : null;
      const { lockedUpTo: _l, ...stored } = next as any;
      await tx.company.update({ where: { id: u.companyId }, data: { accountingSettings: stored, lockedUpTo } });
      const after = { ...next, lockedUpTo: lockedUpTo ? iso(lockedUpTo) : null };
      await this.posting.audit(tx, { companyId: u.companyId, userId: u.userId, action: dto.lockedUpTo !== undefined ? 'LOCK' : 'UPDATE', module: 'SETTINGS', oldValue: before, newValue: after });
      return this.getSettings(u.companyId);
    });
  }

  // ------------------------------------------------------------------ financial years

  async financialYears(companyId: string) {
    const rows = await this.prisma.financialYear.findMany({ where: { companyId }, orderBy: { startDate: 'asc' } });
    const counts = await this.prisma.voucher.groupBy({ by: ['financialYearId'], where: { companyId, status: 'POSTED' }, _count: { _all: true } });
    const outside = counts.find((c) => c.financialYearId === null)?._count._all ?? 0;
    return {
      years: rows.map((f) => ({
        id: f.id,
        name: f.name,
        startDate: iso(f.startDate),
        endDate: iso(f.endDate),
        status: f.status,
        closedAt: f.closedAt,
        closeVoucherId: f.closeVoucherId,
        vouchers: counts.find((c) => c.financialYearId === f.id)?._count._all ?? 0,
      })),
      vouchersOutsideAnyYear: rows.length ? outside : 0,
    };
  }

  async createFinancialYear(u: ErpUser, dto: { name: string; startDate: string; endDate: string }) {
    const start = parseDate(dto.startDate, 'startDate');
    const end = parseDate(dto.endDate, 'endDate');
    if (end <= start) throw new EngineError('The year must end after it starts.');
    if ((end.getTime() - start.getTime()) / 86400000 > 550) throw new EngineError('A financial year cannot be longer than 18 months.');
    return this.posting.run(async (tx) => {
      const overlap = await tx.financialYear.findFirst({ where: { companyId: u.companyId, startDate: { lte: end }, endDate: { gte: start } } });
      if (overlap) throw new EngineError(`Overlaps financial year ${overlap.name}.`);
      const fy = await tx.financialYear.create({ data: { companyId: u.companyId, name: dto.name.trim(), startDate: start, endDate: end } });
      await tx.voucher.updateMany({ where: { companyId: u.companyId, date: { gte: start, lte: end } }, data: { financialYearId: fy.id } });
      await this.posting.audit(tx, { companyId: u.companyId, userId: u.userId, action: 'CREATE', module: 'FINANCIAL_YEAR', recordId: fy.id, newValue: { name: fy.name, startDate: dto.startDate, endDate: dto.endDate } });
      return fy;
    });
  }

  /**
   * Year-end close: every income and expense ledger is brought to zero on the last day of the year and the
   * net profit / loss is carried to Reserves & Surplus (one YEAR_CLOSE voucher). The year is then CLOSED:
   * nothing dated inside it can be posted or cancelled. P&L reports leave the closing voucher out.
   */
  async closeFinancialYear(u: ErpUser, id: string) {
    return this.posting.run(async (tx) => {
      await tx.$queryRaw`SELECT id FROM financial_years WHERE id = ${id} FOR UPDATE`;
      const fy = await tx.financialYear.findFirst({ where: { id, companyId: u.companyId } });
      if (!fy) throw new NotFoundException('Financial year not found.');
      if (fy.status === 'CLOSED') throw new EngineError(`${fy.name} is already closed.`);
      const earlierOpen = await tx.financialYear.findFirst({ where: { companyId: u.companyId, status: 'OPEN', startDate: { lt: fy.startDate } } });
      if (earlierOpen) throw new EngineError(`Close ${earlierOpen.name} first.`);
      // The close must carry exactly this year's profit (the P&L for the year). Two things would add other
      // amounts to it, so both are refused (QD-002 / QD-005):
      const before = await tx.voucher.count({ where: { companyId: u.companyId, status: 'POSTED', financialYearId: null, date: { lt: fy.startDate } } });
      if (before) {
        throw new EngineError(
          `${before} posted voucher(s) dated before ${fy.name} are outside every financial year. Create the earlier year and close it first, so this close carries only ${fy.name}'s profit.`,
        );
      }
      const plOpenings = await tx.ledger.findMany({
        where: { companyId: u.companyId, group: { in: ['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'] }, NOT: { openingBalance: 0 } },
        select: { name: true },
      });
      if (plOpenings.length) {
        throw new EngineError(
          `Income / expense ledgers must start at zero, but these have an opening balance: ${plOpenings.map((l) => l.name).join(', ')}. Move it to Capital or Reserves & Surplus (set the opening to 0 and add it there), then close.`,
        );
      }
      const end = iso(fy.endDate);
      const rows = await tx.$queryRaw<{ id: string; bal: any }[]>`
        SELECT l.id, l."openingBalance" + COALESCE(SUM(e."debitAmount" - e."creditAmount"), 0) AS bal
        FROM ledgers l
        LEFT JOIN voucher_entries e ON e."ledgerId" = l.id AND e.date <= ${end}::date
          AND EXISTS (SELECT 1 FROM vouchers v WHERE v.id = e."voucherId" AND v.status = 'POSTED')
        WHERE l."companyId" = ${u.companyId} AND l."group" IN ('INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE')
        GROUP BY l.id`;
      const reserves = await this.posting.ledgerByKey(tx, u.companyId, 'RESERVES');
      const { lines, profit } = yearCloseEntries(rows.map((r) => ({ ledgerId: r.id, balance: d(r.bal) })), reserves.id);
      let voucherId: string | null = null;
      if (lines.length >= 2) {
        const admin = await this.posting.division(tx, u.companyId, 'ADMIN', 'ADMIN');
        const v = await this.posting.postVoucher(tx, {
          companyId: u.companyId,
          divisionId: admin.id,
          voucherType: 'YEAR_CLOSE',
          date: fy.endDate,
          narration: `Year-end close ${fy.name}: ${profit.gte(0) ? 'profit' : 'loss'} ${profit.abs().toFixed(2)} to Reserves & Surplus`,
          entries: lines,
          createdById: u.userId,
          systemPosting: true,
        });
        voucherId = v.id;
      }
      await tx.financialYear.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), closedById: u.userId, closeVoucherId: voucherId } });
      await this.posting.audit(tx, { companyId: u.companyId, userId: u.userId, action: 'CLOSE', module: 'FINANCIAL_YEAR', recordId: id, newValue: { name: fy.name, profit, closeVoucherId: voucherId } });
      return { id, name: fy.name, status: 'CLOSED', profit, closeVoucherId: voucherId };
    });
  }

  /** Reopens the most recently closed year: its closing voucher is cancelled and posting is allowed again. */
  async reopenFinancialYear(u: ErpUser, id: string, reason: string) {
    if (!reason?.trim()) throw new EngineError('A reason is required to reopen a year.');
    return this.posting.run(async (tx) => {
      const fy = await tx.financialYear.findFirst({ where: { id, companyId: u.companyId } });
      if (!fy) throw new NotFoundException('Financial year not found.');
      if (fy.status !== 'CLOSED') throw new EngineError(`${fy.name} is not closed.`);
      const later = await tx.financialYear.findFirst({ where: { companyId: u.companyId, status: 'CLOSED', startDate: { gt: fy.startDate } } });
      if (later) throw new EngineError(`Reopen ${later.name} first (latest year first).`);
      if (fy.closeVoucherId) {
        await tx.voucher.update({ where: { id: fy.closeVoucherId }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledById: u.userId, cancelReason: `Year reopened: ${reason.trim()}` } });
      }
      await tx.financialYear.update({ where: { id }, data: { status: 'OPEN', closedAt: null, closedById: null, closeVoucherId: null } });
      await this.posting.audit(tx, { companyId: u.companyId, userId: u.userId, action: 'REOPEN', module: 'FINANCIAL_YEAR', recordId: id, oldValue: { status: 'CLOSED', closeVoucherId: fy.closeVoucherId }, newValue: { status: 'OPEN', reason: reason.trim() } });
      return { id, name: fy.name, status: 'OPEN' };
    });
  }

  // ------------------------------------------------------------------ ledger groups

  async groups(companyId: string) {
    const [nodes, counts] = await Promise.all([
      this.prisma.ledgerGroupNode.findMany({ where: { companyId }, orderBy: [{ primary: 'asc' }, { name: 'asc' }] }),
      this.prisma.ledger.groupBy({ by: ['groupId'], where: { companyId }, _count: { _all: true } }),
    ]);
    return nodes.map((n) => ({ ...n, ledgers: counts.find((c) => c.groupId === n.id)?._count._all ?? 0 }));
  }

  async createGroup(u: ErpUser, dto: { name: string; parentId: string }) {
    const parent = await this.prisma.ledgerGroupNode.findFirst({ where: { id: dto.parentId, companyId: u.companyId } });
    if (!parent) throw new EngineError('Choose the parent group.');
    const g = await this.prisma.ledgerGroupNode.create({ data: { companyId: u.companyId, name: dto.name.trim(), primary: parent.primary, parentId: parent.id } });
    await this.posting.audit(this.prisma, { companyId: u.companyId, userId: u.userId, action: 'CREATE', module: 'LEDGER_GROUP', recordId: g.id, newValue: { name: g.name, parent: parent.name } });
    return g;
  }

  // ------------------------------------------------------------------ cost centres

  costCentres(companyId: string) {
    return this.prisma.costCentre.findMany({ where: { companyId }, orderBy: [{ kind: 'asc' }, { name: 'asc' }], include: { member: { select: { id: true, kind: true, code: true } } } });
  }

  async createCostCentre(u: ErpUser, dto: { name: string; kind: string }) {
    if (!['VEHICLE', 'MACHINE', 'SITE', 'OTHER'].includes(dto.kind)) throw new EngineError('Kind is VEHICLE, MACHINE, SITE or OTHER.');
    const cc = await this.prisma.costCentre.create({ data: { companyId: u.companyId, name: dto.name.trim(), kind: dto.kind as CostCentreKind } });
    await this.posting.audit(this.prisma, { companyId: u.companyId, userId: u.userId, action: 'CREATE', module: 'COST_CENTRE', recordId: cc.id, newValue: { name: cc.name, kind: cc.kind } });
    return cc;
  }

  async updateCostCentre(u: ErpUser, id: string, dto: { name?: string; isActive?: boolean }) {
    const cc = await this.prisma.costCentre.findFirst({ where: { id, companyId: u.companyId } });
    if (!cc) throw new NotFoundException('Cost centre not found.');
    const out = await this.prisma.costCentre.update({ where: { id }, data: { ...(dto.name ? { name: dto.name.trim() } : {}), ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}) } });
    await this.posting.audit(this.prisma, { companyId: u.companyId, userId: u.userId, action: 'UPDATE', module: 'COST_CENTRE', recordId: id, oldValue: { name: cc.name, isActive: cc.isActive }, newValue: { name: out.name, isActive: out.isActive } });
    return out;
  }

  // ------------------------------------------------------------------ bank reconciliation

  /**
   * Bank reconciliation as on `to`: balance as per books, entries the bank has not cleared yet (no bank date,
   * or a bank date after `to`), and the balance the bank statement should show.
   */
  async bankReco(companyId: string, q: { ledgerId: string; from?: string; to?: string; show?: string }) {
    const ledger = await this.prisma.ledger.findFirst({ where: { id: q.ledgerId, companyId } });
    if (!ledger) throw new NotFoundException('Ledger not found.');
    if (ledger.nature !== 'BANK') throw new EngineError('Bank reconciliation is for bank ledgers.');
    const to = dateString(q.to, 'to');
    const from = q.from ? dateString(q.from, 'from') : to.slice(0, 8) + '01';
    const toD = parseDate(to);
    const entries = await this.prisma.voucherEntry.findMany({
      where: { companyId, ledgerId: ledger.id, voucher: { status: 'POSTED' }, date: { lte: toD } },
      include: { voucher: { select: { id: true, voucherNumber: true, voucherType: true, narration: true, instrumentNo: true, instrumentDate: true, entries: { select: { ledgerId: true, ledger: { select: { name: true } } } } } } },
      orderBy: [{ date: 'asc' }, { lineNo: 'asc' }],
    });
    const uncleared = (e: (typeof entries)[number]) => !e.bankDate || e.bankDate.getTime() > toD.getTime();
    const book = d(ledger.openingBalance).plus(sum(entries.map((e) => d(e.debitAmount).minus(d(e.creditAmount)))));
    const unDr = sum(entries.filter(uncleared).map((e) => d(e.debitAmount)));
    const unCr = sum(entries.filter(uncleared).map((e) => d(e.creditAmount)));
    const rows = entries
      .filter((e) => (q.show === 'all' ? iso(e.date) >= from : uncleared(e) || iso(e.date) >= from))
      .map((e) => ({
        entryId: e.id,
        date: iso(e.date),
        voucherId: e.voucher.id,
        voucherNumber: e.voucher.voucherNumber,
        voucherType: e.voucher.voucherType,
        particulars: e.voucher.entries.filter((x) => x.ledgerId !== ledger.id).map((x) => x.ledger.name).join(', ') || e.voucher.narration,
        instrumentNo: e.voucher.instrumentNo,
        deposit: d(e.debitAmount),
        withdrawal: d(e.creditAmount),
        bankDate: e.bankDate ? iso(e.bankDate) : null,
        cleared: !uncleared(e),
      }));
    return {
      ledgerId: ledger.id,
      ledger: ledger.name,
      from,
      to,
      balanceAsPerBooks: money(book),
      depositsNotCleared: unDr,
      paymentsNotCleared: unCr,
      balanceAsPerBank: money(book.minus(unDr).plus(unCr)),
      rows,
    };
  }

  async setBankDates(u: ErpUser, lines: { entryId: string; bankDate: string | null }[]) {
    return this.posting.run(async (tx) => {
      const ids = lines.map((l) => l.entryId);
      const entries = await tx.voucherEntry.findMany({ where: { id: { in: ids }, companyId: u.companyId }, include: { ledger: true, voucher: { select: { status: true, voucherNumber: true } } } });
      if (entries.length !== new Set(ids).size) throw new EngineError('An entry does not exist in this company.');
      for (const l of lines) {
        const e = entries.find((x) => x.id === l.entryId)!;
        if (e.ledger.nature !== 'BANK') throw new EngineError('Only bank entries carry a bank date.');
        if (e.voucher.status !== 'POSTED') throw new EngineError(`${e.voucher.voucherNumber} is cancelled.`);
        const bd = l.bankDate ? parseDate(l.bankDate, 'bankDate') : null;
        if (bd && bd < e.date) throw new EngineError(`${e.voucher.voucherNumber}: bank date cannot be before the voucher date.`);
        await tx.voucherEntry.update({ where: { id: e.id }, data: { bankDate: bd } });
        await this.posting.audit(tx, { companyId: u.companyId, userId: u.userId, action: 'UPDATE', module: 'BANK_RECO', recordId: e.id, oldValue: { voucher: e.voucher.voucherNumber, bankDate: e.bankDate ? iso(e.bankDate) : null }, newValue: { bankDate: l.bankDate } });
      }
      return { updated: lines.length };
    });
  }

  // ------------------------------------------------------------------ audit trail

  async auditTrail(companyId: string, q: { from?: string; to?: string; module?: string; take?: number }) {
    const where = {
      companyId,
      ...(q.module ? { module: q.module } : {}),
      ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: new Date(dateString(q.from) + 'T00:00:00+05:30') } : {}), ...(q.to ? { lt: new Date(new Date(dateString(q.to) + 'T00:00:00+05:30').getTime() + 86400000) } : {}) } } : {}),
    };
    // A period without `take` shows the whole period (never a silent first 200).
    const wholePeriod = !q.take && !!(q.from || q.to);
    if (wholePeriod) checkListSize(await this.prisma.auditLog.count({ where }), 'audit records');
    const rows = await this.prisma.auditLog.findMany({
      where,
      include: { user: { select: { fullName: true, username: true } } },
      orderBy: { createdAt: 'desc' },
      take: wholePeriod ? undefined : Math.min(Math.max(q.take ?? 200, 1), 1000),
    });
    const parse = (s: string | null) => {
      if (!s) return null;
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    };
    return rows.map((r) => ({ id: r.id, at: r.createdAt, user: r.user?.fullName ?? r.user?.username ?? null, action: r.action, module: r.module, recordId: r.recordId, oldValue: parse(r.oldValue), newValue: parse(r.newValue) }));
  }
}

/** Only the known GST settings are stored (QD-022). */
function pickGst(o?: Record<string, any>) {
  const out: Partial<AccountingSettings['gst']> = {};
  if (!o) return out;
  if (typeof o.enabled === 'boolean') out.enabled = o.enabled;
  if ('stateCode' in o) out.stateCode = o.stateCode ? String(o.stateCode).trim() : null;
  if ('gstin' in o) out.gstin = o.gstin ? String(o.gstin).trim().toUpperCase() : null;
  return out;
}

function pickBools(o?: Record<string, any>) {
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(o ?? {})) if (typeof v === 'boolean' && ['negativeCash', 'duplicateSupplierBill', 'productionCost'].includes(k)) out[k] = v;
  return out;
}

