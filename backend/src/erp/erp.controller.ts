import {
  BadRequestException,
  Body,
  CallHandler,
  ConflictException,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  NestInterceptor,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable, catchError, throwError } from 'rxjs';
import { CurrentErpUser, ErpAuthGuard, ErpPublic, ErpUser, RequirePermission, hasPermission } from './common/erp-auth';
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
import { EngineError } from './engine/decimal';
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
        if (e instanceof EngineError) return throwError(() => new BadRequestException(e.message));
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
  ) {}

  // ---------- auth ----------
  @ErpPublic()
  @Post('auth/login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.username, dto.password);
  }

  /** Development only (ERP_DEV_LOGIN=1): list users to log in as / log in without a password. 404 otherwise. */
  @ErpPublic()
  @Get('auth/dev-users')
  devUsers() {
    return this.auth.devUsers();
  }

  @ErpPublic()
  @Post('auth/dev-login')
  devLogin(@Body() dto: DevLoginDto) {
    return this.auth.devLogin(dto.username);
  }

  @Get('auth/me')
  me(@CurrentErpUser() u: ErpUser) {
    return this.auth.me(u.userId, u.companyId);
  }

  @Post('auth/switch-company')
  switchCompany(@CurrentErpUser() u: ErpUser, @Body() dto: SwitchCompanyDto) {
    return this.auth.switchCompany(u, dto.companyId);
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
  ledgers(@CurrentErpUser() u: ErpUser, @Query('search') search?: string, @Query('group') group?: string, @Query('nature') nature?: string) {
    return this.masters.ledgers(u.companyId, { search, group, nature });
  }

  @Post('ledgers')
  @RequirePermission('masters.write')
  createLedger(@CurrentErpUser() u: ErpUser, @Body() dto: CreateLedgerDto) {
    return this.masters.createLedger(u.companyId, dto);
  }

  @Patch('ledgers/:id')
  @RequirePermission('masters.write')
  updateLedger(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateLedgerDto) {
    return this.masters.updateLedger(u.companyId, id, dto);
  }

  @Get('items')
  @RequirePermission('masters.read')
  items(@CurrentErpUser() u: ErpUser, @Query('category') category?: string) {
    return this.masters.items(u.companyId, category);
  }

  @Post('items')
  @RequirePermission('masters.write')
  createItem(@CurrentErpUser() u: ErpUser, @Body() dto: CreateItemDto) {
    return this.masters.createItem(u.companyId, dto);
  }

  @Patch('items/:id')
  @RequirePermission('masters.write')
  updateItem(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateItemDto) {
    return this.masters.updateItem(u.companyId, id, dto);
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
    return this.membersSvc.create(u.companyId, dto);
  }

  @Patch('members/:id')
  @RequirePermission('masters.write')
  updateMember(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: UpdateMemberDto) {
    return this.membersSvc.update(u.companyId, id, dto);
  }

  @Post('items/:id/opening')
  @RequirePermission('masters.write')
  itemOpening(@CurrentErpUser() u: ErpUser, @Param('id') id: string, @Body() dto: ItemOpeningDto) {
    return this.masters.itemOpening(u.companyId, id, dto);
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
  createVoucher(@CurrentErpUser() u: ErpUser, @Body() dto: CreateVoucherDto) {
    return this.vouchers.createVoucher(u, dto);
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
  createPurchase(@CurrentErpUser() u: ErpUser, @Body() dto: CreatePurchaseDto) {
    return this.vouchers.createPurchase(u, dto);
  }

  @Post('sales-invoices')
  @RequirePermission('vouchers.write')
  createSalesInvoice(@CurrentErpUser() u: ErpUser, @Body() dto: CreateSalesInvoiceDto) {
    return this.vouchers.createSalesInvoice(u, dto);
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
  createProcessing(@CurrentErpUser() u: ErpUser, @Body() dto: ProcessingBatchDto) {
    return this.production.createProcessing(u, dto);
  }

  @Post('production/blasting/preview')
  @RequirePermission('production.write')
  previewBlasting(@CurrentErpUser() u: ErpUser, @Body() dto: BlastingBatchDto) {
    return this.production.previewBlasting(u, dto);
  }

  @Post('production/blasting')
  @RequirePermission('production.write')
  createBlasting(@CurrentErpUser() u: ErpUser, @Body() dto: BlastingBatchDto) {
    return this.production.createBlasting(u, dto);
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
}
