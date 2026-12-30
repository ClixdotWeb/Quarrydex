import { ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ItemCategory, LedgerGroup, LedgerNature, UserRoleType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { ERP_ROLES, ErpRole, ErpTokenPayload, ErpUser, ROLE_PERMISSIONS } from '../common/erp-auth';
import { ChangePasswordDto, CreateItemDto, CreateLedgerDto, CreateUserDto, ItemOpeningDto, UpdateItemDto, UpdateLedgerDto, UpdateUserDto } from '../dto';
import { EngineError, d, money, qty } from '../engine/decimal';
import { PostingService, parseDate } from '../core/posting.service';
import { BillsService } from './bills.service';
import { defaultGroupKey } from './accounting.service';

// A bcrypt hash of a random string; compared against when the username does not exist,
// so response time does not reveal which usernames are real.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-' + Math.random(), 10);

@Injectable()
export class ErpAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Failed-login limiter (QD-012): 10 failures for one login ID within 15 minutes lock that login ID for 15
   * minutes. Per login ID, not per address: behind the Next.js proxy every user shares one address, so an address
   * limit would let one person lock everyone out. Kept in memory (one backend instance); a restart clears it.
   */
  private readonly failures = new Map<string, { count: number; first: number; lockedUntil: number }>();
  private static readonly WINDOW_MS = 15 * 60 * 1000;

  private checkLocked(keys: string[]) {
    const now = Date.now();
    for (const k of keys) {
      const f = this.failures.get(k);
      if (f && f.lockedUntil > now) {
        throw new HttpException(`Too many failed logins. Try again in ${Math.ceil((f.lockedUntil - now) / 60000)} minute(s).`, HttpStatus.TOO_MANY_REQUESTS);
      }
    }
  }

  private recordFailure(key: string, limit: number) {
    const now = Date.now();
    const f = this.failures.get(key);
    const cur = !f || now - f.first > ErpAuthService.WINDOW_MS ? { count: 0, first: now, lockedUntil: 0 } : f;
    cur.count++;
    if (cur.count >= limit) cur.lockedUntil = now + ErpAuthService.WINDOW_MS;
    this.failures.set(key, cur);
    if (this.failures.size > 10000) for (const [k, v] of this.failures) if (now - v.first > ErpAuthService.WINDOW_MS && v.lockedUntil < now) this.failures.delete(k);
  }

  async login(username: string, password: string) {
    const userKey = 'u:' + String(username).trim().toLowerCase();
    this.checkLocked([userKey]);
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ username: { equals: username, mode: 'insensitive' } }, { email: { equals: username, mode: 'insensitive' } }] },
    });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok || !user.isActive || !ERP_ROLES.includes(user.roleType as ErpRole)) {
      this.recordFailure(userKey, 10);
      throw new UnauthorizedException('Invalid username or password.');
    }
    this.failures.delete(userKey);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.session(user.id, user.companyId);
  }

  // ---------------------------------------------------------------------------
  // Development login: pick a user from a list, no password.
  // Only when ERP_DEV_LOGIN=1 and NODE_ENV is not "production"; otherwise these behave as if they don't exist.
  // Roles, company scoping and permissions still apply exactly as for a password login.
  // ---------------------------------------------------------------------------
  static devLoginEnabled() {
    return process.env.ERP_DEV_LOGIN === '1' && process.env.NODE_ENV !== 'production';
  }

  async devUsers() {
    if (!ErpAuthService.devLoginEnabled()) throw new NotFoundException();
    const users = await this.prisma.user.findMany({
      where: { isActive: true, roleType: { in: ERP_ROLES as UserRoleType[] } },
      select: { username: true, fullName: true, roleType: true, company: { select: { name: true } } },
      orderBy: [{ roleType: 'asc' }, { username: 'asc' }],
    });
    return users.map((u) => ({ username: u.username, fullName: u.fullName, role: u.roleType, company: u.company.name }));
  }

  async devLogin(username: string) {
    if (!ErpAuthService.devLoginEnabled()) throw new NotFoundException();
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user || !user.isActive || !ERP_ROLES.includes(user.roleType as ErpRole)) throw new UnauthorizedException('Unknown or inactive user.');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return this.session(user.id, user.companyId);
  }

  async switchCompany(u: ErpUser, companyId: string) {
    if (u.role !== 'SUPER_ADMIN') throw new ForbiddenException('Only a super admin can switch companies.');
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company || !company.businessType) throw new NotFoundException('Company not found.');
    return this.session(u.userId, companyId);
  }

  private async session(userId: string, companyId: string) {
    const payload: ErpTokenPayload = { sub: userId, typ: 'erp', companyId };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, ...(await this.me(userId, companyId)) };
  }

  async me(userId: string, companyId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const role = user.roleType as ErpRole;
    const companies = await this.prisma.company.findMany({
      where: role === 'SUPER_ADMIN' ? { businessType: { not: null } } : { id: user.companyId },
      select: { id: true, name: true, code: true, businessType: true },
      orderBy: { name: 'asc' },
    });
    return {
      user: { id: user.id, username: user.username, fullName: user.fullName, role },
      permissions: [...new Set([...ROLE_PERMISSIONS[role], ...(user.permissions ?? [])])],
      activeCompany: companies.find((c) => c.id === companyId) ?? null,
      companies,
    };
  }

  async listUsers(u: ErpUser) {
    return this.prisma.user.findMany({
      where: { companyId: u.companyId, roleType: { in: ERP_ROLES as UserRoleType[] } },
      select: { id: true, username: true, fullName: true, email: true, roleType: true, permissions: true, isActive: true, lastLoginAt: true },
      orderBy: { username: 'asc' },
    });
  }

  async createUser(u: ErpUser, dto: CreateUserDto) {
    const companyId = u.role === 'SUPER_ADMIN' && dto.companyId ? dto.companyId : u.companyId;
    const company = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!company?.businessType) throw new NotFoundException('Company not found.');
    const created = await this.prisma.user.create({
      data: {
        companyId,
        username: dto.username.trim(),
        email: dto.email.trim().toLowerCase(),
        fullName: dto.fullName.trim(),
        passwordHash: await bcrypt.hash(dto.password, 10),
        roleType: dto.role as UserRoleType,
        permissions: dto.permissions ?? [],
      },
    });
    await this.prisma.auditLog.create({
      data: { companyId, userId: u.userId, action: 'CREATE', module: 'USERS', recordId: created.id, newValue: JSON.stringify({ username: created.username, role: created.roleType, permissions: created.permissions }) },
    });
    return { id: created.id, username: created.username, role: created.roleType, companyId };
  }

  async updateUser(u: ErpUser, id: string, dto: UpdateUserDto) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target || (u.role !== 'SUPER_ADMIN' && target.companyId !== u.companyId)) throw new NotFoundException('User not found.');
    if (target.roleType === 'SUPER_ADMIN' && u.role !== 'SUPER_ADMIN') throw new ForbiddenException('Only a super admin can change a super admin.');
    if (target.id === u.userId && (dto.isActive === false || (dto.role && dto.role !== target.roleType))) {
      throw new ForbiddenException('You cannot deactivate yourself or change your own role.');
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.role ? { roleType: dto.role as UserRoleType } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.permissions ? { permissions: dto.permissions } : {}),
        ...(dto.password ? { passwordHash: await bcrypt.hash(dto.password, 10) } : {}),
      },
    });
    await this.prisma.auditLog.create({
      data: {
        companyId: target.companyId,
        userId: u.userId,
        action: 'UPDATE',
        module: 'USERS',
        recordId: id,
        oldValue: JSON.stringify({ username: target.username, fullName: target.fullName, role: target.roleType, isActive: target.isActive, permissions: target.permissions }),
        newValue: JSON.stringify({ fullName: updated.fullName, role: updated.roleType, isActive: updated.isActive, permissions: updated.permissions, passwordChanged: !!dto.password }),
      },
    });
    return { id: updated.id, username: updated.username, role: updated.roleType, isActive: updated.isActive };
  }

  async changePassword(u: ErpUser, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is wrong.');
    if (dto.currentPassword === dto.newPassword) throw new EngineError('New password must be different.');
    await this.prisma.user.update({ where: { id: u.userId }, data: { passwordHash: await bcrypt.hash(dto.newPassword, 10) } });
    return { changed: true };
  }
}

@Injectable()
export class MastersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
    private readonly bills: BillsService,
  ) {}

  /** Party / bank detail fields shared by create and update ('' clears a field). */
  private details(dto: CreateLedgerDto | UpdateLedgerDto) {
    const s = (v: string | undefined) => (v === undefined ? undefined : v.trim() || null);
    return {
      ...(dto.gstin !== undefined ? { gstin: s(dto.gstin) } : {}),
      ...(dto.stateCode !== undefined ? { stateCode: s(dto.stateCode) } : {}),
      ...(dto.address !== undefined ? { address: s(dto.address) } : {}),
      ...(dto.phone !== undefined ? { phone: s(dto.phone) } : {}),
      ...(dto.creditDays !== undefined ? { creditDays: dto.creditDays || null } : {}),
      ...(dto.billWise !== undefined ? { billWise: dto.billWise } : {}),
      ...(dto.bankName !== undefined ? { bankName: s(dto.bankName) } : {}),
      ...(dto.bankAccountNo !== undefined ? { bankAccountNo: s(dto.bankAccountNo) } : {}),
      ...(dto.ifsc !== undefined ? { ifsc: s(dto.ifsc)?.toUpperCase() ?? null } : {}),
    };
  }

  private async resolveGroup(companyId: string, groupId: string | undefined, primary: LedgerGroup, fallback: { nature: LedgerNature; systemKey: string | null }) {
    if (groupId) {
      const g = await this.prisma.ledgerGroupNode.findFirst({ where: { id: groupId, companyId } });
      if (!g) throw new EngineError('Ledger group does not exist in this company.');
      if (g.primary !== primary) throw new EngineError(`${g.name} is under ${g.primary}, but the ledger is ${primary}.`);
      return g.id;
    }
    const key = defaultGroupKey({ nature: fallback.nature, group: primary, systemKey: fallback.systemKey });
    return (await this.prisma.ledgerGroupNode.findUnique({ where: { companyId_systemKey: { companyId, systemKey: key } } }))?.id ?? null;
  }

  /**
   * Opening balances sit at the start of the books. Income and expense ledgers always start at zero (an old
   * balance belongs in Capital / Reserves), otherwise the P&L, the Balance Sheet and the year-end close would
   * each show a different profit (QD-002). No opening can be added or changed while the books are locked (QD-010).
   */
  private async checkOpening(companyId: string, group: LedgerGroup, opening: ReturnType<typeof money>, changing = false) {
    if (PL_GROUPS.includes(group) && !opening.eq(0)) {
      throw new EngineError('Income and expense ledgers start at zero. Put an old balance into Capital or Reserves & Surplus instead.');
    }
    if (!opening.eq(0) || changing) {
      const c = await this.prisma.company.findUnique({ where: { id: companyId }, select: { lockedUpTo: true } });
      if (c?.lockedUpTo) throw new EngineError('Books are locked; unlock them (Accounts settings) to add or change opening balances.');
    }
  }

  divisions(companyId: string) {
    return this.prisma.division.findMany({ where: { companyId }, orderBy: { code: 'asc' } });
  }

  ledgers(companyId: string, q?: { search?: string; group?: string; nature?: string }) {
    return this.prisma.ledger.findMany({
      where: {
        companyId,
        ...(q?.search ? { name: { contains: q.search, mode: 'insensitive' as const } } : {}),
        ...(q?.group ? { group: q.group as LedgerGroup } : {}),
        ...(q?.nature ? { nature: q.nature as LedgerNature } : {}),
      },
      orderBy: [{ group: 'asc' }, { name: 'asc' }],
    });
  }

  async createLedger(companyId: string, dto: CreateLedgerDto, userId?: string) {
    const nature = (dto.nature ?? 'GENERAL') as LedgerNature;
    const group = dto.group as LedgerGroup;
    const expected: Partial<Record<LedgerNature, LedgerGroup>> = {
      CASH: 'ASSET',
      BANK: 'ASSET',
      CUSTOMER: 'ASSET',
      SUPPLIER: 'LIABILITY',
    };
    if (expected[nature] && expected[nature] !== group) {
      throw new EngineError(`A ${nature} ledger belongs under ${expected[nature]}, not ${group}.`);
    }
    const groupId = await this.resolveGroup(companyId, dto.groupId, group, { nature, systemKey: null });
    const opening = signed(dto.openingBalance, dto.openingSide);
    await this.checkOpening(companyId, group, opening);
    return this.posting.run(async (tx) => {
      const ledger = await tx.ledger.create({
        data: {
          companyId,
          name: dto.name.trim(),
          group,
          nature,
          groupId,
          openingBalance: opening,
          billWise: dto.billWise ?? (nature === 'CUSTOMER' || nature === 'SUPPLIER'),
          ...this.details({ ...dto, billWise: undefined }),
        },
      });
      await this.bills.syncOpening(tx, ledger);
      await this.posting.audit(tx, { companyId, userId, action: 'CREATE', module: 'LEDGER', recordId: ledger.id, newValue: { name: ledger.name, group, nature, openingBalance: ledger.openingBalance } });
      return ledger;
    });
  }

  async updateLedger(companyId: string, id: string, dto: UpdateLedgerDto, userId?: string) {
    const ledger = await this.prisma.ledger.findFirst({ where: { id, companyId } });
    if (!ledger) throw new NotFoundException('Ledger not found.');
    if (dto.openingBalance !== undefined && ledger.nature === 'STOCK') {
      throw new EngineError('Opening value of a stock ledger comes from item opening stock.');
    }
    if (dto.isActive === false && ledger.systemKey) {
      throw new EngineError('This ledger is used by the posting engine and cannot be deactivated.');
    }
    const groupId = dto.groupId !== undefined ? await this.resolveGroup(companyId, dto.groupId, ledger.group, ledger) : undefined;
    if (dto.openingBalance !== undefined) {
      const next = signed(dto.openingBalance, dto.openingSide);
      // Clearing an old income/expense opening (to 0) is allowed (subject to the lock); anything else follows the create rules.
      await this.checkOpening(companyId, PL_GROUPS.includes(ledger.group) && next.eq(0) ? 'ASSET' : ledger.group, next, true);
    }
    return this.posting.run(async (tx) => {
      const out = await tx.ledger.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.openingBalance !== undefined ? { openingBalance: signed(dto.openingBalance, dto.openingSide) } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(groupId !== undefined ? { groupId } : {}),
          ...this.details(dto),
        },
      });
      if (dto.openingBalance !== undefined || dto.billWise !== undefined) await this.bills.syncOpening(tx, out);
      const changed = Object.fromEntries(Object.keys(dto).map((k) => [k, (out as any)[k]]));
      const before = Object.fromEntries(Object.keys(dto).map((k) => [k, (ledger as any)[k]]));
      await this.posting.audit(tx, { companyId, userId, action: 'UPDATE', module: 'LEDGER', recordId: id, oldValue: { name: ledger.name, ...before }, newValue: changed });
      return out;
    });
  }

  items(companyId: string, category?: string) {
    return this.prisma.item.findMany({
      where: { companyId, ...(category ? { category: category as ItemCategory } : {}) },
      include: { stockLedger: { select: { id: true, name: true } } },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createItem(companyId: string, dto: CreateItemDto, userId?: string) {
    const ledger = await this.prisma.ledger.findFirst({ where: { id: dto.stockLedgerId, companyId } });
    if (!ledger || ledger.nature !== 'STOCK') throw new EngineError('Stock ledger must be a STOCK ledger of this company.');
    const item = await this.prisma.item.create({
      data: {
        companyId,
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        category: dto.category as ItemCategory,
        unit: dto.unit.trim(),
        stockLedgerId: ledger.id,
      },
    });
    await this.posting.audit(this.prisma, { companyId, userId, action: 'CREATE', module: 'ITEM', recordId: item.id, newValue: { code: item.code, name: item.name, category: item.category, unit: item.unit, stockLedger: ledger.name } });
    return item;
  }

  async updateItem(companyId: string, id: string, dto: UpdateItemDto, userId?: string) {
    const item = await this.prisma.item.findFirst({ where: { id, companyId } });
    if (!item) throw new NotFoundException('Item not found.');
    const optNum = (v: string | null | undefined, label: string) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      const n = d(v);
      if (n.lte(0)) throw new EngineError(`${label} must be greater than 0.`);
      return n;
    };
    const saleRate = optNum(dto.saleRate, 'Sale rate');
    const altFactor = optNum(dto.altFactor, 'Units per load');
    const altUnit = dto.altUnit === undefined ? undefined : dto.altUnit.trim() || null;
    const finalAltUnit = altUnit === undefined ? item.altUnit : altUnit;
    const finalFactor = altFactor === undefined ? item.altFactor : altFactor;
    if (finalAltUnit && !finalFactor) throw new EngineError(`Enter how many ${item.unit} make one ${finalAltUnit}.`);
    let gstRate: ReturnType<typeof d> | null | undefined = undefined;
    if (dto.gstRate !== undefined) {
      gstRate = dto.gstRate === null || dto.gstRate === '' ? null : d(dto.gstRate);
      if (gstRate && (gstRate.lt(0) || gstRate.gt(100))) throw new EngineError('GST rate must be between 0 and 100.');
    }
    const out = await this.prisma.item.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(saleRate !== undefined ? { saleRate } : {}),
        ...(altUnit !== undefined ? { altUnit, ...(altUnit === null ? { altFactor: null } : {}) } : {}),
        ...(altFactor !== undefined && finalAltUnit ? { altFactor } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.hsnCode !== undefined ? { hsnCode: dto.hsnCode.trim() || null } : {}),
        ...(gstRate !== undefined ? { gstRate } : {}),
      },
    });
    const keys = Object.keys(dto);
    await this.posting.audit(this.prisma, {
      companyId,
      userId,
      action: 'UPDATE',
      module: 'ITEM',
      recordId: id,
      oldValue: Object.fromEntries(keys.map((k) => [k, (item as any)[k]])),
      newValue: Object.fromEntries(keys.map((k) => [k, (out as any)[k]])),
    });
    return out;
  }

  /** Opening stock: an OPENING movement plus the same value on the stock ledger's opening balance (Tally-style). */
  async itemOpening(companyId: string, itemId: string, dto: ItemOpeningDto, userId?: string) {
    const q = qty(dto.qty);
    const value = money(q.times(d(dto.rate)));
    if (q.lte(0) || value.lt(0)) throw new EngineError('Opening quantity must be > 0 and rate ≥ 0.');
    const date = parseDate(dto.date);
    return this.posting.run(async (tx) => {
      const item = await tx.item.findFirst({ where: { id: itemId, companyId } });
      if (!item) throw new NotFoundException('Item not found.');
      await this.posting.guardDate(tx, companyId, date, { cancel: true });
      if ((await tx.itemMovement.count({ where: { itemId } })) > 0) {
        throw new EngineError('Opening stock can only be set before any other movement of this item.');
      }
      await tx.item.update({ where: { id: itemId }, data: { currentStock: q, stockValue: value, avgCost: value.dividedBy(q).toDecimalPlaces(4) } });
      await tx.itemMovement.create({
        data: { companyId, itemId, date, type: 'OPENING', qtyIn: q, value, rate: value.dividedBy(q).toDecimalPlaces(4), balanceQty: q, balanceValue: value },
      });
      await tx.ledger.update({ where: { id: item.stockLedgerId }, data: { openingBalance: { increment: value } } });
      await this.posting.audit(tx, {
        companyId,
        userId,
        action: 'OPENING',
        module: 'ITEM',
        recordId: itemId,
        newValue: { item: item.name, qty: q, rate: d(dto.rate), value, date: dto.date ?? null, note: 'Also added to the stock ledger opening; balance it with a Capital opening.' },
      });
      return tx.item.findUnique({ where: { id: itemId } });
    });
  }
}

const PL_GROUPS: LedgerGroup[] = ['INCOME', 'DIRECT_EXPENSE', 'INDIRECT_EXPENSE'];

function signed(amount: string | undefined, side: 'DR' | 'CR' | undefined) {
  const v = money(amount ?? 0);
  if (v.lt(0)) throw new EngineError('Opening balance must be positive; use openingSide DR or CR.');
  return side === 'CR' ? v.negated() : v;
}
