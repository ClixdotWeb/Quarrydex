import { Injectable, NotFoundException } from '@nestjs/common';
import { DivisionCode, LedgerGroup, MemberKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { businessToday, dateString } from '../core/posting.service';
import { CreateMemberDto, UpdateMemberDto } from '../dto';
import { EngineError, ZERO, d } from '../engine/decimal';
import { AccountingService, defaultGroupKey } from './accounting.service';

/**
 * Employees, vehicles and machineries. Each gets its own ledger when it is added:
 *  - Employee  → "<name> – Staff A/c" (liability): salary credited, payments / advances debited → balance = due to him.
 *  - Vehicle   → "Vehicle Running – <reg no>" (expense): diesel, repairs, tyres, batta for that vehicle.
 *  - Machinery → "Machinery Maintenance – <name>" (expense): spares, repairs, service for that machine.
 * So a payment voucher against that ledger is all it takes, and the cost per vehicle / machine is its ledger.
 */
const KIND_LEDGER: Record<MemberKind, { group: LedgerGroup; name: (m: { name: string; code?: string | null }) => string; division: DivisionCode }> = {
  EMPLOYEE: { group: 'LIABILITY', name: (m) => `${m.name} – Staff A/c`, division: 'ADMIN' },
  VEHICLE: { group: 'INDIRECT_EXPENSE', name: (m) => `Vehicle Running – ${m.code || m.name}`, division: 'VEHICLE' },
  MACHINERY: { group: 'INDIRECT_EXPENSE', name: (m) => `Machinery Maintenance – ${m.name}`, division: 'PLANT' },
};

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounting: AccountingService,
  ) {}

  async list(companyId: string, kind: string, q: { from?: string; to?: string }) {
    if (!['EMPLOYEE', 'VEHICLE', 'MACHINERY'].includes(kind)) throw new EngineError('kind must be EMPLOYEE, VEHICLE or MACHINERY.');
    const to = q.to ?? businessToday();
    const from = q.from ?? to.slice(0, 8) + '01';
    const members = await this.prisma.erpMember.findMany({
      where: { companyId, kind: kind as MemberKind },
      include: { ledger: { select: { id: true, name: true, openingBalance: true } } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    const ledgerIds = members.map((m) => m.ledgerId).filter(Boolean) as string[];
    const sums = new Map<string, { pre: Prisma.Decimal; dr: Prisma.Decimal; cr: Prisma.Decimal; count: number }>();
    if (ledgerIds.length) {
      const rows = await this.prisma.$queryRaw<any[]>`
        SELECT e."ledgerId" AS id,
          COALESCE(SUM(CASE WHEN e.date < ${dateString(from, 'from')}::date THEN e."debitAmount" - e."creditAmount" END), 0) AS pre,
          COALESCE(SUM(CASE WHEN e.date >= ${dateString(from, 'from')}::date THEN e."debitAmount" END), 0) AS dr,
          COALESCE(SUM(CASE WHEN e.date >= ${dateString(from, 'from')}::date THEN e."creditAmount" END), 0) AS cr,
          COUNT(*) FILTER (WHERE e.date >= ${dateString(from, 'from')}::date)::int AS cnt
        FROM voucher_entries e
        JOIN vouchers v ON v.id = e."voucherId" AND v.status = 'POSTED'
        WHERE e."companyId" = ${companyId} AND e."ledgerId" IN (${Prisma.join(ledgerIds)}) AND e.date <= ${dateString(to, 'to')}::date
        GROUP BY e."ledgerId"`;
      for (const r of rows) sums.set(r.id, { pre: d(r.pre), dr: d(r.dr), cr: d(r.cr), count: Number(r.cnt) });
    }
    // Vehicles: trips = sales invoices carrying this registration number.
    const trips = new Map<string, number>();
    if (kind === 'VEHICLE') {
      const inv = await this.prisma.salesInvoice.findMany({
        where: { companyId, vehicleNo: { not: null }, date: { gte: new Date(from + 'T00:00:00Z'), lte: new Date(to + 'T00:00:00Z') }, voucher: { status: 'POSTED' } },
        select: { vehicleNo: true },
      });
      const norm = (s: string) => s.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      for (const i of inv) trips.set(norm(i.vehicleNo!), (trips.get(norm(i.vehicleNo!)) ?? 0) + 1);
      for (const m of members) (m as any)._trips = m.code ? trips.get(norm(m.code)) ?? 0 : 0;
    }
    return {
      from,
      to,
      rows: members.map((m) => {
        const s = (m.ledgerId && sums.get(m.ledgerId)) || { pre: ZERO, dr: ZERO, cr: ZERO, count: 0 };
        const opening = d(m.ledger?.openingBalance ?? 0).plus(s.pre);
        const closing = opening.plus(s.dr).minus(s.cr);
        return {
          id: m.id,
          kind: m.kind,
          name: m.name,
          code: m.code,
          type: m.type,
          phone: m.phone,
          division: m.division,
          notes: m.notes,
          isActive: m.isActive,
          ledgerId: m.ledgerId,
          ledgerName: m.ledger?.name ?? null,
          // period figures (signed Dr+): for expense ledgers debit = spent; for staff, debit = paid, credit = salary booked
          periodDebit: s.dr,
          periodCredit: s.cr,
          entries: s.count,
          closing,
          trips: (m as any)._trips ?? undefined,
        };
      }),
    };
  }

  async create(companyId: string, dto: CreateMemberDto, userId?: string) {
    const kind = dto.kind as MemberKind;
    const name = dto.name.trim();
    const code = dto.code?.trim() || null;
    if (kind === 'VEHICLE' && !code) throw new EngineError('Enter the vehicle registration number.');
    const cfg = KIND_LEDGER[kind];
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({ where: { id: companyId }, include: { divisions: true } });
      const wanted = (dto.division as DivisionCode | undefined) ?? cfg.division;
      const division = company!.divisions.some((x) => x.code === wanted) ? wanted : null;
      const ledgerName = cfg.name({ name, code });
      if (await tx.ledger.findFirst({ where: { companyId, name: ledgerName } })) {
        throw new EngineError(`A ledger named "${ledgerName}" already exists. Use a different name.`);
      }
      const groupKey = defaultGroupKey({ nature: 'GENERAL', group: cfg.group, systemKey: null });
      const groupId = (await tx.ledgerGroupNode.findUnique({ where: { companyId_systemKey: { companyId, systemKey: groupKey } } }))?.id;
      const ledger = await tx.ledger.create({ data: { companyId, name: ledgerName, group: cfg.group, nature: 'GENERAL', defaultDivision: division, groupId } });
      const member = await tx.erpMember.create({
        data: { companyId, kind, name, code, type: dto.type?.trim() || null, phone: dto.phone?.trim() || null, division, notes: dto.notes?.trim() || null, ledgerId: ledger.id },
      });
      // Vehicles and machines are also cost centres (cost-centre P&L), tagged automatically on their own ledger.
      await this.accounting.costCentreForMember(tx, member);
      await tx.auditLog.create({ data: { companyId, userId, action: 'CREATE', module: 'MEMBER', recordId: member.id, newValue: JSON.stringify({ kind, name, code }) } });
      return member;
    });
  }

  async update(companyId: string, id: string, dto: UpdateMemberDto, userId?: string) {
    const m = await this.prisma.erpMember.findFirst({ where: { id, companyId } });
    if (!m) throw new NotFoundException('Not found.');
    const name = dto.name?.trim() || m.name;
    const code = dto.code === undefined ? m.code : dto.code.trim() || null;
    if (m.kind === 'VEHICLE' && !code) throw new EngineError('Enter the vehicle registration number.');
    return this.prisma.$transaction(async (tx) => {
      const division = dto.division === undefined ? m.division : (dto.division as DivisionCode);
      if (m.ledgerId) {
        await tx.ledger.update({
          where: { id: m.ledgerId },
          data: {
            name: KIND_LEDGER[m.kind].name({ name, code }),
            defaultDivision: division,
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          },
        });
      }
      if (dto.isActive !== undefined) await tx.costCentre.updateMany({ where: { memberId: id }, data: { isActive: dto.isActive } });
      // A renamed vehicle / machine renames its cost centre too (QD-020).
      const cc = await tx.costCentre.findUnique({ where: { memberId: id } });
      if (cc && (name !== m.name || code !== m.code)) {
        const base = m.kind === 'VEHICLE' ? `Vehicle ${code || name}` : `Machine ${name}`;
        let ccName = base;
        for (let i = 2; await tx.costCentre.findFirst({ where: { companyId, name: ccName, NOT: { id: cc.id } } }); i++) ccName = `${base} (${i})`;
        if (ccName !== cc.name) await tx.costCentre.update({ where: { id: cc.id }, data: { name: ccName } });
      }
      await tx.auditLog.create({ data: { companyId, userId, action: 'UPDATE', module: 'MEMBER', recordId: id, oldValue: JSON.stringify({ name: m.name, code: m.code, isActive: m.isActive }), newValue: JSON.stringify(dto) } });
      return tx.erpMember.update({
        where: { id },
        data: {
          name,
          code,
          ...(dto.type !== undefined ? { type: dto.type.trim() || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
          division,
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });
  }
}
