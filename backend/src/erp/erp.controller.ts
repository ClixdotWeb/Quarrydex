import {
  BadRequestException,
  Body,
  CallHandler,
  ConflictException,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Headers,
  HttpException,
  Injectable,
  NestInterceptor,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable, catchError, throwError } from 'rxjs';
import { Response } from 'express';
import { CurrentErpUser, ErpAuthGuard, ErpPublic, ErpUser, RequirePermission, SESSION_COOKIE, hasPermission } from './common/erp-auth';
import {
  BlastingBatchDto,
  CancelDto,
  ChangePasswordDto,
  CreateItemDto,
  CreateLedgerDto,
  CreatePurchaseDto,
  CreateSalesInvoiceDto,
  CreateUserDto,
  CreateVoucherDto,
  DateRangeQuery,
  DevLoginDto,
  ItemOpeningDto,
  LoginDto,
  ProcessingBatchDto,
  ProductionDefaultsDto,
  SwitchCompanyDto,
  UpdateItemDto,
  UpdateLedgerDto,
  UpdateMemberDto,
  CreateMemberDto,
  BalancesQuery,
  UpdateUserDto,
} from './dto';
import { EngineError, IdempotencyConflictError, PeriodLockedError, WarningsError } from './engine/decimal';
import {
  AccountingSettingsDto,
  BankDatesDto,
  CostCentreDto,
  CreateNoteDto,
  FinancialYearDto,
  LedgerGroupDto,
  ReasonDto,
  StockAdjustmentDto,
  UpdateCostCentreDto,
} from './dto';
import { AccountingReportsService } from './services/accounting-reports.service';
import { AccountingService } from './services/accounting.service';
import { BillsService } from './services/bills.service';
import { NotesService } from './services/notes.service';
import { ErpAuthService, MastersService } from './services/auth-masters.service';
import { MembersService } from './services/members.service';
import { ProductionService } from './services/production.service';
import { ReportsService } from './services/reports.service';
import { VouchersService } from './services/vouchers.service';

/** Business-rule errors → 400, unique clashes → 409, missing rows → 404. */
@Injectable()
export class ErpErrorInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      catchError((e) => {
        if (e instanceof PeriodLockedError) return throwError(() => new HttpException({ message: e.message }, 423));
        if (e instanceof WarningsError) return throwError(() => new ConflictException({ message: e.message, errors: { warnings: e.warnings } }));
        if (e instanceof IdempotencyConflictError) return throwError(() => new ConflictException(e.message));
        if (e instanceof EngineError) return throwError(() => new BadRequestException(e.message));
        // A number too large for its column (Decimal(14,2) money etc.) is the user's input, not a server fault (QD-008).
        if ((e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2020') || /numeric field overflow|out of range/i.test(String(e?.message ?? ''))) {
          return throwError(() => new BadRequestException('A number is too large. Amounts can have at most 12 digits before the decimal point.'));
        }
        if (e instanceof Prisma.PrismaClientKnownRequestError) {
          if (e.code === 'P2002') {
            const target = (e.meta?.target as string[] | undefined)?.filter((t) => t !== 'companyId').join(', ');
            return throwError(() => new ConflictException(`That ${target || 'value'} already exists.`));
          }
          if (e.code === 'P2025') return throwError(() => new NotFoundException('Record not found.'));
        }
        return throwError(() => e);
      }),
    );
  }
}

/** Lifetime like "12h", "30d", "45m" or seconds → milliseconds (matches ERP_JWT_EXPIRES_IN). */
function lifetimeMs(v: string | undefined): number {
  const m = /^(\d+)\s*([smhd]?)$/.exec((v || '12h').trim());
  if (!m) return 12 * 3600 * 1000;
  const n = Number(m[1]);
  return n * ({ s: 1000, m: 60000, h: 3600000, d: 86400000, '': 1000 } as Record<string, number>)[m[2]];
}

/**
 * The browser keeps the session in an httpOnly cookie, so page scripts (and any XSS) cannot read it (QD-013).
 * The token is still returned in the body for API clients and scripts that use a Bearer header.
 * COOKIE_SECURE=1 adds the Secure flag (set it when the site is served over https).
 */
function withSessionCookie<T extends { accessToken: string }>(res: Response, session: T): T {
  res.cookie(SESSION_COOKIE, session.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1',
    path: '/',
    maxAge: lifetimeMs(process.env.ERP_JWT_EXPIRES_IN),
  });
  return session;
}

const wantsConsolidated = (u: ErpUser, flag?: string) => {
  if (flag !== 'true') return false;
  if (u.role !== 'SUPER_ADMIN') throw new ForbiddenException('Consolidated reports are for the super admin.');
  return true;
};

@Controller('erp')
@UseGuards(ErpAuthGuard)
@UseInterceptors(ErpErrorInterceptor)
export class ErpController {
  constructor(
    private readonly auth: ErpAuthService,
    private readonly masters: MastersService,
    private readonly vouchers: VouchersService,
    private readonly production: ProductionService,
    private readonly reports: ReportsService,
    private readonly membersSvc: MembersService,
    private readonly accounting: AccountingService,
    private readonly accReports: AccountingReportsService,
    private readonly bills: BillsService,
    private readonly notes: NotesService,
  ) {}

  // ---------- auth ----------
  @ErpPublic()
  @Post('auth/login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return withSessionCookie(res, await this.auth.login(dto.username, dto.password));
  }

  /** Ends the browser session (clears the httpOnly cookie). */
  @ErpPublic()
  @Post('auth/logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { loggedOut: true };
  }

  /** Development only (ERP_DEV_LOGIN=1): list users to log in as / log in without a password. 404 otherwise. */
  @ErpPublic()
  @Get('auth/dev-users')
  devUsers() {
    return this.auth.devUsers();
  }

  @ErpPublic()
  @Post('auth/dev-login')
  async devLogin(@Body() dto: DevLoginDto, @Res({ passthrough: true }) res: Response) {
    return withSessionCookie(res, await this.auth.devLogin(dto.username));
  }

  @Get('auth/me')
  me(@CurrentErpUser() u: ErpUser) {
    return this.auth.me(u.userId, u.companyId);
  }

  @Post('auth/switch-company')
  async switchCompany(@CurrentErpUser() u: ErpUser, @Body() dto: SwitchCompanyDto, @Res({ passthrough: true }) res: Response) {
    return withSessionCookie(res, await this.auth.switchCompany(u, dto.companyId));
  }

  @Post('auth/change-password')
  changePassword(@CurrentErpUser() u: ErpUser, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(u, dto);
  }

  @Patch('users/:id')
  @RequirePermission('users.manage')
  updateUser(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.auth.updateUser(u, id, dto);
  }

  @Get('users')
  @RequirePermission('users.manage')
  users(@CurrentErpUser() u: ErpUser) {
    return this.auth.listUsers(u);
  }

  @Post('users')
  @RequirePermission('users.manage')
  createUser(@CurrentErpUser() u: ErpUser, @Body() dto: CreateUserDto) {
    return this.auth.createUser(u, dto);
  }

  // ---------- masters ----------
  @Get('divisions')
  @RequirePermission('masters.read')
  divisions(@CurrentErpUser() u: ErpUser) {
    return this.masters.divisions(u.companyId);
  }

  @Get('ledgers')
  @RequirePermission('masters.read')
  async ledgers(@CurrentErpUser() u: ErpUser, @Query('search') search?: string, @Query('group') group?: string, @Query('nature') nature?: string) {
    const rows = await this.masters.ledgers(u.companyId, { search, group, nature });
    if (hasPermission(u, 'reports.financial')) return rows;
    // Operators pick ledgers but see no money: no balances or bank details (QD-011).
    return rows.map(({ openingBalance, bankName, bankAccountNo, ifsc, ...rest }) => rest);
  }

  @Post('ledgers')
  @RequirePermission('masters.write')
  createLedger(@CurrentErpUser() u: ErpUser, @Body() dto: CreateLedgerDto) {
    return this.masters.createLedger(u.companyId, dto, u.userId);
  }

  @Patch('ledgers/:id')
  @RequirePermission('masters.write')
  updateLedger(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateLedgerDto) {
    return this.masters.updateLedger(u.companyId, id, dto, u.userId);
  }

  @Get('items')
  @RequirePermission('masters.read')
  items(@CurrentErpUser() u: ErpUser, @Query('category') category?: string) {
    return this.masters.items(u.companyId, category);
  }

  @Post('items')
  @RequirePermission('masters.write')
  createItem(@CurrentErpUser() u: ErpUser, @Body() dto: CreateItemDto) {
    return this.masters.createItem(u.companyId, dto, u.userId);
  }

  @Patch('items/:id')
  @RequirePermission('masters.write')
  updateItem(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateItemDto) {
    return this.masters.updateItem(u.companyId, id, dto, u.userId);
  }

  // ---------- employees / vehicles / machineries ----------
  @Get('members')
  @RequirePermission('masters.read')
  members(@CurrentErpUser() u: ErpUser, @Query('kind') kind: string, @Query() q: DateRangeQuery) {
    return this.membersSvc.list(u.companyId, kind, q);
  }

  @Post('members')
  @RequirePermission('masters.write')
  createMember(@CurrentErpUser() u: ErpUser, @Body() dto: CreateMemberDto) {
    return this.membersSvc.create(u.companyId, dto, u.userId);
  }

  @Patch('members/:id')
  @RequirePermission('masters.write')
  updateMember(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateMemberDto) {
    return this.membersSvc.update(u.companyId, id, dto, u.userId);
  }

  @Post('items/:id/opening')
  @RequirePermission('masters.write')
  itemOpening(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: ItemOpeningDto) {
    return this.masters.itemOpening(u.companyId, id, dto, u.userId);
  }

  // ---------- vouchers ----------
  @Get('vouchers')
  @RequirePermission('vouchers.read')
  listVouchers(
    @CurrentErpUser() u: ErpUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('take') take?: string,
  ) {
    return this.vouchers.listVouchers(u.companyId, { from, to, type, status, take: Number(take) || undefined });
  }

  @Post('vouchers/:id/cancel')
  @RequirePermission('vouchers.write')
  cancelVoucher(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.vouchers.cancel(u, id, dto.reason);
  }

  @Get('vouchers/:id')
  @RequirePermission('vouchers.read')
  getVoucher(@CurrentErpUser() u: ErpUser, @Param('id') id: string) {
    return this.vouchers.getVoucher(u.companyId, id);
  }

  @Post('vouchers')
  @RequirePermission('vouchers.write')
  createVoucher(@CurrentErpUser() u: ErpUser, @Body() dto: CreateVoucherDto, @Headers('idempotency-key') idem?: string) {
    return this.vouchers.createVoucher(u, dto, idem);
  }

  @Get('purchases')
  @RequirePermission('vouchers.read')
  purchaseRegister(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.reports.purchaseRegister(u.companyId, q);
  }

  @Get('sales-invoices')
  @RequirePermission('vouchers.read')
  salesRegister(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.reports.salesRegister(u.companyId, q);
  }

  @Post('purchases')
  @RequirePermission('vouchers.write')
  createPurchase(@CurrentErpUser() u: ErpUser, @Body() dto: CreatePurchaseDto, @Headers('idempotency-key') idem?: string) {
    return this.vouchers.createPurchase(u, dto, idem);
  }

  @Post('sales-invoices')
  @RequirePermission('vouchers.write')
  createSalesInvoice(@CurrentErpUser() u: ErpUser, @Body() dto: CreateSalesInvoiceDto, @Headers('idempotency-key') idem?: string) {
    return this.vouchers.createSalesInvoice(u, dto, idem);
  }

  /** ?internal=true shows the base / transport split and cost (accounts only); default is the customer copy. */
  @Get('sales-invoices/:id')
  @RequirePermission('vouchers.read')
  getInvoice(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Query('internal') internal?: string) {
    return this.vouchers.getInvoice(u.companyId, id, internal === 'true');
  }

  // ---------- production ----------
  @Get('production/config')
  @RequirePermission('production.read')
  productionConfig(@CurrentErpUser() u: ErpUser) {
    return this.production.config(u.companyId);
  }

  @Patch('production/config')
  @RequirePermission('masters.write')
  updateProductionDefaults(@CurrentErpUser() u: ErpUser, @Body() dto: ProductionDefaultsDto) {
    return this.production.updateDefaults(u.companyId, dto.defaults);
  }

  @Post('production/processing/preview')
  @RequirePermission('production.write')
  previewProcessing(@CurrentErpUser() u: ErpUser, @Body() dto: ProcessingBatchDto) {
    return this.production.previewProcessing(u, dto);
  }

  @Post('production/processing')
  @RequirePermission('production.write')
  createProcessing(@CurrentErpUser() u: ErpUser, @Body() dto: ProcessingBatchDto, @Headers('idempotency-key') idem?: string) {
    return this.production.createProcessing(u, dto, idem);
  }

  @Post('production/blasting/preview')
  @RequirePermission('production.write')
  previewBlasting(@CurrentErpUser() u: ErpUser, @Body() dto: BlastingBatchDto) {
    return this.production.previewBlasting(u, dto);
  }

  @Post('production/blasting')
  @RequirePermission('production.write')
  createBlasting(@CurrentErpUser() u: ErpUser, @Body() dto: BlastingBatchDto, @Headers('idempotency-key') idem?: string) {
    return this.production.createBlasting(u, dto, idem);
  }

  @Get('production/batches')
  @RequirePermission('production.read')
  batches(@CurrentErpUser() u: ErpUser, @Query('type') type?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.production.listBatches(u.companyId, { type, from, to });
  }

  @Get('production/batches/:id')
  @RequirePermission('production.read')
  batch(@CurrentErpUser() u: ErpUser, @Param('id') id: string) {
    return this.production.getBatch(u.companyId, id);
  }

  // ---------- dashboard ----------
  /** Any logged-in user; money figures only with reports.financial, production with production.read. */
  @Get('dashboard')
  dashboard(@CurrentErpUser() u: ErpUser, @Query('days') days?: string) {
    return this.reports.dashboard(u.companyId, {
      days: Number(days) || 7,
      financial: hasPermission(u, 'reports.financial'),
      production: hasPermission(u, 'production.read'),
    });
  }

  // ---------- reports ----------
  @Get('reports/trial-balance')
  @RequirePermission('reports.financial')
  trialBalance(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery, @Query('consolidated') c?: string) {
    if (wantsConsolidated(u, c)) return this.reports.consolidated((id) => this.reports.trialBalance(id, { from: q.from, to: q.to }));
    return this.reports.trialBalance(u.companyId, q);
  }

  @Get('reports/balance-sheet')
  @RequirePermission('reports.financial')
  balanceSheet(@CurrentErpUser() u: ErpUser, @Query('asOf') asOf?: string, @Query('consolidated') c?: string) {
    if (wantsConsolidated(u, c)) return this.reports.consolidated((id) => this.reports.balanceSheet(id, { asOf }));
    return this.reports.balanceSheet(u.companyId, { asOf });
  }

  @Get('reports/profit-loss')
  @RequirePermission('reports.financial')
  profitLoss(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery, @Query('consolidated') c?: string) {
    if (wantsConsolidated(u, c)) return this.reports.consolidated((id) => this.reports.profitLoss(id, { from: q.from, to: q.to }));
    return this.reports.profitLoss(u.companyId, q);
  }

  @Get('reports/expenses')
  @RequirePermission('reports.financial')
  expenses(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.reports.expenseAnalysis(u.companyId, q);
  }

  @Get('reports/division-pl')
  @RequirePermission('reports.financial')
  divisionPL(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery, @Query('consolidated') c?: string) {
    if (wantsConsolidated(u, c)) return this.reports.consolidated((id) => this.reports.divisionPL(id, q));
    return this.reports.divisionPL(u.companyId, q);
  }

  @Get('reports/balances')
  @RequirePermission('reports.financial')
  balances(@CurrentErpUser() u: ErpUser, @Query() q: BalancesQuery) {
    return this.reports.balances(u.companyId, q);
  }

  @Get('reports/ledger/:id')
  @RequirePermission('reports.financial')
  ledgerStatement(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Query() q: DateRangeQuery) {
    return this.reports.ledgerStatement(u.companyId, id, q);
  }

  @Get('reports/yield')
  @RequirePermission('production.read')
  yieldReport(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery, @Query('type') type?: string) {
    return this.reports.yieldReport(u.companyId, { ...q, type });
  }

  /** Stock quantities are operational; stock values are financial, so operators get quantities only. */
  @Get('reports/stock-summary')
  @RequirePermission('production.read')
  async stockSummary(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    const r = await this.reports.stockSummary(u.companyId, q);
    if (hasPermission(u, 'reports.financial')) return r;
    const strip = ({ qty }: { qty: any }) => ({ qty });
    return {
      ...r,
      totalClosingValue: undefined,
      items: r.items.map((i) => ({ ...i, opening: strip(i.opening), inward: strip(i.inward), consumed: strip(i.consumed), outward: strip(i.outward), closing: { qty: i.closing.qty } })),
    };
  }

  // ---------- accounting: notes, stock adjustment ----------
  @Post('credit-notes')
  @RequirePermission('vouchers.write')
  createCreditNote(@CurrentErpUser() u: ErpUser, @Body() dto: CreateNoteDto, @Headers('idempotency-key') idem?: string) {
    return this.notes.createCreditNote(u, dto, idem);
  }

  @Post('debit-notes')
  @RequirePermission('vouchers.write')
  createDebitNote(@CurrentErpUser() u: ErpUser, @Body() dto: CreateNoteDto, @Headers('idempotency-key') idem?: string) {
    return this.notes.createDebitNote(u, dto, idem);
  }

  @Get('notes')
  @RequirePermission('vouchers.read')
  listNotes(@CurrentErpUser() u: ErpUser, @Query('kind') kind?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.notes.listNotes(u.companyId, { kind, from, to });
  }

  @Get('notes/:id')
  @RequirePermission('vouchers.read')
  getNote(@CurrentErpUser() u: ErpUser, @Param('id') id: string) {
    return this.notes.getNote(u.companyId, id);
  }

  @Post('stock-adjustments')
  @RequirePermission('vouchers.write')
  createStockAdjustment(@CurrentErpUser() u: ErpUser, @Body() dto: StockAdjustmentDto, @Headers('idempotency-key') idem?: string) {
    return this.notes.createStockAdjustment(u, dto, idem);
  }

  // ---------- accounting: bills ----------
  @Get('bills/open')
  @RequirePermission('vouchers.read')
  openBills(@CurrentErpUser() u: ErpUser, @Query('ledgerId') ledgerId: string) {
    if (!ledgerId) throw new BadRequestException('ledgerId is required.');
    return this.bills.openBills(u.companyId, ledgerId);
  }

  @Get('reports/outstanding')
  @RequirePermission('reports.financial')
  outstanding(@CurrentErpUser() u: ErpUser, @Query('side') side?: string, @Query('asOf') asOf?: string) {
    return this.bills.outstanding(u.companyId, { side, asOf });
  }

  // ---------- accounting: settings, lock, financial years ----------
  @Get('accounting/settings')
  @RequirePermission('vouchers.read')
  accountingSettings(@CurrentErpUser() u: ErpUser) {
    return this.accounting.getSettings(u.companyId);
  }

  @Patch('accounting/settings')
  @RequirePermission('accounts.admin')
  updateAccountingSettings(@CurrentErpUser() u: ErpUser, @Body() dto: AccountingSettingsDto) {
    return this.accounting.updateSettings(u, dto);
  }

  @Get('financial-years')
  @RequirePermission('vouchers.read')
  financialYears(@CurrentErpUser() u: ErpUser) {
    return this.accounting.financialYears(u.companyId);
  }

  @Post('financial-years')
  @RequirePermission('accounts.admin')
  createFinancialYear(@CurrentErpUser() u: ErpUser, @Body() dto: FinancialYearDto) {
    return this.accounting.createFinancialYear(u, dto);
  }

  @Post('financial-years/:id/close')
  @RequirePermission('accounts.admin')
  closeFinancialYear(@CurrentErpUser() u: ErpUser, @Param('id') id: string) {
    return this.accounting.closeFinancialYear(u, id);
  }

  @Post('financial-years/:id/reopen')
  @RequirePermission('accounts.admin')
  reopenFinancialYear(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: ReasonDto) {
    return this.accounting.reopenFinancialYear(u, id, dto.reason);
  }

  // ---------- accounting: groups, cost centres ----------
  @Get('ledger-groups')
  @RequirePermission('masters.read')
  ledgerGroups(@CurrentErpUser() u: ErpUser) {
    return this.accounting.groups(u.companyId);
  }

  @Post('ledger-groups')
  @RequirePermission('masters.write')
  createLedgerGroup(@CurrentErpUser() u: ErpUser, @Body() dto: LedgerGroupDto) {
    return this.accounting.createGroup(u, dto);
  }

  @Get('cost-centres')
  @RequirePermission('masters.read')
  costCentres(@CurrentErpUser() u: ErpUser) {
    return this.accounting.costCentres(u.companyId);
  }

  @Post('cost-centres')
  @RequirePermission('masters.write')
  createCostCentre(@CurrentErpUser() u: ErpUser, @Body() dto: CostCentreDto) {
    return this.accounting.createCostCentre(u, dto);
  }

  @Patch('cost-centres/:id')
  @RequirePermission('masters.write')
  updateCostCentre(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateCostCentreDto) {
    return this.accounting.updateCostCentre(u, id, dto);
  }

  // ---------- accounting: bank reconciliation ----------
  @Get('bank-reco')
  @RequirePermission('vouchers.read')
  bankReco(@CurrentErpUser() u: ErpUser, @Query('ledgerId') ledgerId: string, @Query('from') from?: string, @Query('to') to?: string, @Query('show') show?: string) {
    if (!ledgerId) throw new BadRequestException('ledgerId is required.');
    return this.accounting.bankReco(u.companyId, { ledgerId, from, to, show });
  }

  @Patch('bank-reco')
  @RequirePermission('vouchers.write')
  setBankDates(@CurrentErpUser() u: ErpUser, @Body() dto: BankDatesDto) {
    return this.accounting.setBankDates(u, dto.lines.map((l) => ({ entryId: l.entryId, bankDate: l.bankDate ?? null })));
  }

  // ---------- accounting: reports ----------
  @Get('reports/cash-flow')
  @RequirePermission('reports.financial')
  cashFlow(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.accReports.cashFlow(u.companyId, q);
  }

  @Get('reports/gst')
  @RequirePermission('reports.financial')
  gst(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.accReports.gstSummary(u.companyId, q);
  }

  @Get('reports/cost-centres')
  @RequirePermission('reports.financial')
  costCentrePL(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.accReports.costCentrePL(u.companyId, q);
  }

  @Get('reports/production-cost')
  @RequirePermission('reports.financial')
  productionCost(@CurrentErpUser() u: ErpUser, @Query() q: DateRangeQuery) {
    return this.accReports.absorbedVsIncurred(u.companyId, q);
  }

  @Get('reports/books-health')
  @RequirePermission('reports.financial')
  booksHealth(@CurrentErpUser() u: ErpUser) {
    return this.accReports.booksHealth(u.companyId);
  }

  @Get('audit')
  @RequirePermission('audit.read')
  auditTrail(@CurrentErpUser() u: ErpUser, @Query('from') from?: string, @Query('to') to?: string, @Query('module') module?: string, @Query('take') take?: string) {
    return this.accounting.auditTrail(u.companyId, { from, to, module, take: Number(take) || undefined });
  }
}
