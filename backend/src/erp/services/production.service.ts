import { Injectable, NotFoundException } from '@nestjs/common';
import { BatchType, Ledger } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ErpUser } from '../common/erp-auth';
import { PostingService, StockBook, Tx, makeIdem, parseDate } from '../core/posting.service';
import { BlastingBatchDto, ProcessingBatchDto } from '../dto';
import { computeBlastingBatch, computeProcessingBatch } from '../engine/costing';
import { EngineError, checkListSize, d, money, qty, sum } from '../engine/decimal';
import { EntryInput } from '../engine/posting';

/** Shape of companies.productionDefaults (all editable per company; the engine never hardcodes them). */
export interface ProductionDefaults {
  washing?: { inputItemCode?: string; wastagePct?: number; outputs?: { itemCode: string; splitPct: number }[] };
  plantProcessing?: { inputItemCode?: string; wastagePct?: number; outputs?: { itemCode: string; splitPct: number }[] };
  blasting?: {
    yieldRatioPct?: number;
    outputItemCode?: string;
    perHole?: { itemCode: string; qty: number }[];
  };
}

const BATCH_PREFIX: Record<BatchType, string> = { WASHING: 'WSH-', BLASTING: 'BLS-', PLANT_PROCESSING: 'PLT-' };

@Injectable()
export class ProductionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posting: PostingService,
  ) {}

  async config(companyId: string) {
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const defaults = (company.productionDefaults ?? {}) as ProductionDefaults;
    const items = await this.prisma.item.findMany({ where: { companyId, isActive: true }, select: { id: true, code: true, name: true, unit: true, category: true, currentStock: true, avgCost: true } });
    const directLedgers = await this.prisma.ledger.findMany({ where: { companyId, group: 'DIRECT_EXPENSE', nature: 'GENERAL', isActive: true, NOT: { systemKey: 'COGS' } }, select: { id: true, name: true, systemKey: true } });
    return { businessType: company.businessType, defaults, items, directLedgers };
  }

  /** Validates and saves the editable production defaults (wastage %, splits, yield %, per-hole hints). */
  async updateDefaults(companyId: string, input: any) {
    const items = await this.prisma.item.findMany({ where: { companyId } });
    const item = (code: string, cats: string[], where: string) => {
      const it = items.find((i) => i.code === code);
      if (!it) throw new EngineError(`${where}: item code ${code} does not exist.`);
      if (!cats.includes(it.category)) throw new EngineError(`${where}: ${it.name} must be ${cats.join(' or ')}.`);
    };
    const num = (v: any, where: string, min: number, maxExclusive?: number) => {
      const n = Number(v);
      if (!Number.isFinite(n) || n < min || (maxExclusive !== undefined && n >= maxExclusive)) {
        throw new EngineError(`${where} must be a number ≥ ${min}${maxExclusive !== undefined ? ` and < ${maxExclusive}` : ''}.`);
      }
      return n;
    };
    const out: ProductionDefaults = {};
    for (const key of ['washing', 'plantProcessing'] as const) {
      const p = input?.[key];
      if (!p) continue;
      const label = key === 'washing' ? 'Washing' : 'Plant processing';
      const clean: NonNullable<ProductionDefaults['washing']> = {};
      if (p.inputItemCode) {
        item(p.inputItemCode, ['RAW_MATERIAL'], `${label} input`);
        clean.inputItemCode = p.inputItemCode;
      }
      if (p.wastagePct !== undefined && p.wastagePct !== null && p.wastagePct !== '') clean.wastagePct = num(p.wastagePct, `${label} wastage %`, 0, 100);
      if (Array.isArray(p.outputs) && p.outputs.length) {
        clean.outputs = p.outputs.map((o: any) => {
          item(o.itemCode, ['FINISHED_GOOD'], `${label} output`);
          return { itemCode: o.itemCode, splitPct: num(o.splitPct, `${label} split %`, 0.001) };
        });
        const total = clean.outputs.reduce((t, o) => t + o.splitPct, 0);
        if (Math.abs(total - 100) > 0.001) throw new EngineError(`${label} splits must add up to 100% (now ${total}%).`);
        if (new Set(clean.outputs.map((o) => o.itemCode)).size !== clean.outputs.length) throw new EngineError(`${label}: an output item is listed twice.`);
      }
      out[key] = clean;
    }
    if (input?.blasting) {
      const b = input.blasting;
      const clean: NonNullable<ProductionDefaults['blasting']> = {};
      if (b.yieldRatioPct !== undefined && b.yieldRatioPct !== null && b.yieldRatioPct !== '') clean.yieldRatioPct = num(b.yieldRatioPct, 'Blasting yield %', 0.001);
      if (b.outputItemCode) {
        item(b.outputItemCode, ['RAW_MATERIAL'], 'Blasting output');
        clean.outputItemCode = b.outputItemCode;
      }
      if (Array.isArray(b.perHole)) {
        clean.perHole = b.perHole.map((h: any) => {
          item(h.itemCode, ['CONSUMABLE'], 'Per-hole hint');
          return { itemCode: h.itemCode, qty: num(h.qty, 'Per-hole quantity', 0) };
        });
      }
      out.blasting = clean;
    }
    await this.prisma.company.update({ where: { id: companyId }, data: { productionDefaults: out as any } });
    return out;
  }

  // ---------------- processing (washing / plant) ----------------

  private async buildProcessing(tx: Tx, u: ErpUser, dto: ProcessingBatchDto, lock = true) {
    const company = await tx.company.findUniqueOrThrow({ where: { id: u.companyId } });
    const all = (company.productionDefaults ?? {}) as ProductionDefaults;
    const defaults = dto.batchType === 'WASHING' ? all.washing : all.plantProcessing;

    const wastagePct = dto.wastagePct ?? defaults?.wastagePct;
    if (wastagePct === undefined) throw new EngineError('Wastage % is required (no company default set).');

    let outputs = dto.outputs;
    if (!outputs?.length) {
      if (!defaults?.outputs?.length) throw new EngineError('Output items and split % are required (no company default set).');
      const byCode = await tx.item.findMany({ where: { companyId: u.companyId, code: { in: defaults.outputs.map((o) => o.itemCode) } } });
      outputs = defaults.outputs.map((o) => {
        const it = byCode.find((i) => i.code === o.itemCode);
        if (!it) throw new EngineError(`Default output item ${o.itemCode} is missing.`);
        return { itemId: it.id, splitPct: String(o.splitPct) };
      });
    }
    const outIds = outputs.map((o) => o.itemId);
    if (new Set(outIds).size !== outIds.length) throw new EngineError('An output item is listed twice.');
    if (outIds.includes(dto.inputItemId)) throw new EngineError('Output item cannot be the same as the input item.');

    const book = new StockBook(tx, u.companyId);
    await book.load([dto.inputItemId, ...outIds], { lock });
    const input = book.item(dto.inputItemId);
    if (input.category !== 'RAW_MATERIAL') throw new EngineError(`${input.name} is not a raw material.`);
    for (const id of outIds) {
      if (book.item(id).category !== 'FINISHED_GOOD') throw new EngineError(`${book.item(id).name} is not a finished good.`);
    }

    const directCosts = (dto.directCosts ?? []).filter((c) => d(c.amount).gt(0));
    const costLedgers = await this.directLedgers(tx, u.companyId, directCosts.map((c) => c.ledgerId));

    const [inputCost] = book.priceOutflows([{ itemId: input.id, qty: dto.inputQty }]);
    const calc = computeProcessingBatch({
      inputQty: dto.inputQty,
      wastagePct,
      outputs: outputs.map((o) => ({ key: o.itemId, splitPct: o.splitPct })),
      inputCost,
      directCosts: directCosts.map((c) => c.amount),
    });
    return { book, input, calc, directCosts, costLedgers };
  }

  async previewProcessing(u: ErpUser, dto: ProcessingBatchDto) {
    return this.posting.run(async (tx) => {
      const { book, input, calc, costLedgers, directCosts } = await this.buildProcessing(tx, u, dto, false);
      return {
        input: { item: input.name, unit: input.unit, qty: calc.inputQty, avgCost: input.avgCost, value: calc.inputCost },
        wastagePct: calc.wastagePct,
        wastageQty: calc.wastageQty,
        totalOutputQty: calc.totalOutputQty,
        directCosts: directCosts.map((c) => ({ ledger: costLedgers.get(c.ledgerId)!.name, amount: money(c.amount) })),
        directCost: calc.directCost,
        totalCost: calc.totalCost,
        unitCost: calc.unitCost,
        outputs: calc.outputs.map((o) => ({ itemId: o.key, item: book.item(o.key).name, splitPct: o.splitPct, qty: o.qty, value: o.value, unitCost: o.unitCost })),
      };
    });
  }

  /**
   * Where a batch's direct costs are credited (R1): ABSORB → each expense ledger (they net off against the
   * bills booked there); ACCRUE → Production Expenses Payable (cleared when the contractor is paid).
   * Also returns the "cost not booked yet" warnings when that check is switched on.
   */
  private async directCostPolicy(tx: Tx, companyId: string, costs: { ledgerId: string; amount: any; name: string }[]) {
    const settings = await this.posting.settings(tx, companyId);
    const warnings: string[] = [];
    if (settings.productionCostMode === 'ACCRUE') {
      const payable = await this.posting.ledgerByKey(tx, companyId, 'PRODUCTION_PAYABLE');
      return { creditLedger: () => payable.id, warnings };
    }
    if (settings.warnings.productionCost && costs.length) {
      const bal = await this.posting.currentBalances(tx, companyId, [...new Set(costs.map((c) => c.ledgerId))]);
      for (const c of costs) {
        const booked = bal.get(c.ledgerId) ?? d(0);
        if (booked.lt(money(c.amount))) {
          warnings.push(`${c.name}: this batch absorbs ${money(c.amount).toFixed(2)} but only ${money(booked.gt(0) ? booked : 0).toFixed(2)} is booked (enter the bill / payment first).`);
        }
      }
    }
    return { creditLedger: (id: string) => id, warnings };
  }

  private loadBatchByVoucher = async (companyId: string, voucherId: string) => {
    const b = await this.prisma.productionBatch.findUnique({ where: { voucherId } });
    return this.getBatch(companyId, b!.id);
  };

  async createProcessing(u: ErpUser, dto: ProcessingBatchDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (vid) => this.loadBatchByVoucher(u.companyId, vid), () => this.posting.run(async (tx) => {
      const { book, input, calc, directCosts } = await this.buildProcessing(tx, u, dto);
      if (calc.totalCost.lte(0)) throw new EngineError('This batch has no cost. Give the input stock a cost (purchase or opening rate) or add direct costs.');
      const date = parseDate(dto.date);
      const division = await this.posting.division(tx, u.companyId, dto.division, 'PLANT');
      const costLedgers = await tx.ledger.findMany({ where: { id: { in: directCosts.map((c) => c.ledgerId) } }, select: { id: true, name: true } });
      const policy = await this.directCostPolicy(
        tx,
        u.companyId,
        directCosts.map((c) => ({ ledgerId: c.ledgerId, amount: c.amount, name: costLedgers.find((l) => l.id === c.ledgerId)?.name ?? 'Direct cost' })),
      );

      const entries: EntryInput[] = [
        ...calc.outputs.filter((o) => o.value.gt(0)).map((o) => ({ ledgerId: book.item(o.key).stockLedgerId, debit: o.value })),
        ...(calc.inputCost.gt(0) ? [{ ledgerId: input.stockLedgerId, credit: calc.inputCost }] : []),
        ...directCosts.map((c) => ({ ledgerId: policy.creditLedger(c.ledgerId), credit: money(c.amount) })),
      ];
      const label = dto.batchType === 'WASHING' ? 'Washing' : 'Plant processing';
      const batchNumber = await this.posting.nextNumber(tx, u.companyId, `BATCH_${dto.batchType}`, BATCH_PREFIX[dto.batchType]);
      const voucher = await this.posting.postVoucher(tx, {
        companyId: u.companyId,
        divisionId: division.id,
        voucherType: 'PRODUCTION',
        date,
        referenceNo: batchNumber,
        narration: `${label} ${batchNumber}: ${calc.inputQty} ${input.unit} ${input.name}, wastage ${calc.wastagePct}%`,
        entries,
        createdById: u.userId,
        allowStockLedgers: true,
        idem,
        warnings: policy.warnings,
        confirmWarnings: dto.confirmWarnings,
      });
      const batch = await tx.productionBatch.create({
        data: {
          companyId: u.companyId,
          divisionId: division.id,
          batchNumber,
          batchType: dto.batchType,
          date,
          inputQty: calc.inputQty,
          wastagePct: calc.wastagePct,
          wastageQty: calc.wastageQty,
          outputQty: calc.totalOutputQty,
          inputCost: calc.inputCost,
          directCost: calc.directCost,
          totalCost: calc.totalCost,
          unitCost: calc.unitCost,
          notes: dto.notes,
          voucherId: voucher.id,
          createdById: u.userId,
          inputs: { create: [{ itemId: input.id, qty: calc.inputQty, unitCost: input.avgCost, value: calc.inputCost }] },
          outputs: { create: calc.outputs.map((o) => ({ itemId: o.key, splitPct: o.splitPct, qty: o.qty, allocatedUnitCost: o.unitCost, value: o.value })) },
          directCosts: { create: directCosts.map((c) => ({ ledgerId: c.ledgerId, amount: money(c.amount) })) },
        },
      });
      const meta = { date, voucherId: voucher.id, batchId: batch.id };
      await book.move(input.id, 'out', calc.inputQty, null, { ...meta, type: 'PRODUCTION_OUT' });
      for (const o of calc.outputs) {
        if (o.qty.gt(0)) await book.move(o.key, 'in', o.qty, o.value, { ...meta, type: 'PRODUCTION_IN' });
      }
      return this.getBatchTx(tx, u.companyId, batch.id);
    }));
  }

  // ---------------- blasting ----------------

  private async buildBlasting(tx: Tx, u: ErpUser, dto: BlastingBatchDto, lock = true) {
    const company = await tx.company.findUniqueOrThrow({ where: { id: u.companyId } });
    const defaults = ((company.productionDefaults ?? {}) as ProductionDefaults).blasting;
    const yieldRatioPct = dto.yieldRatioPct ?? defaults?.yieldRatioPct;
    if (yieldRatioPct === undefined) throw new EngineError('Yield ratio % is required (no company default set).');

    let outputItemId = dto.outputItemId;
    if (!outputItemId) {
      const code = defaults?.outputItemCode ?? 'RAW_STONE';
      const it = await tx.item.findUnique({ where: { companyId_code: { companyId: u.companyId, code } } });
      if (!it) throw new EngineError(`Output item ${code} is missing; pass outputItemId.`);
      outputItemId = it.id;
    }

    // Merge repeated consumables so each item is drawn once.
    const merged = new Map<string, ReturnType<typeof qty>>();
    for (const c of dto.consumables ?? []) merged.set(c.itemId, (merged.get(c.itemId) ?? qty(0)).plus(qty(c.qty)));
    const consumables = [...merged.entries()].filter(([, q]) => q.gt(0)).map(([itemId, q]) => ({ itemId, qty: q }));

    const book = new StockBook(tx, u.companyId);
    await book.load([outputItemId, ...consumables.map((c) => c.itemId)], { lock });
    const output = book.item(outputItemId);
    if (output.category !== 'RAW_MATERIAL') throw new EngineError(`${output.name} should be the raw stone item (RAW_MATERIAL).`);
    for (const c of consumables) {
      if (book.item(c.itemId).category !== 'CONSUMABLE') throw new EngineError(`${book.item(c.itemId).name} is not a blasting consumable.`);
    }
    const consumableValues = book.priceOutflows(consumables);

    const drillingLedger = dto.drillingLedgerId
      ? (await this.directLedgers(tx, u.companyId, [dto.drillingLedgerId])).get(dto.drillingLedgerId)!
      : await this.posting.ledgerByKey(tx, u.companyId, 'DRILLING_COST');
    const labourLedger = dto.labourLedgerId
      ? (await this.directLedgers(tx, u.companyId, [dto.labourLedgerId])).get(dto.labourLedgerId)!
      : await this.posting.ledgerByKey(tx, u.companyId, 'BLASTING_LABOUR');

    const calc = computeBlastingBatch({
      holesDrilled: dto.holesDrilled,
      yieldRatioPct,
      actualOutputQty: dto.actualOutputQty,
      consumablesCost: sum(consumableValues),
      drillingCost: dto.drillingCost ?? 0,
      blastingLabourCost: dto.blastingLabourCost ?? 0,
    });
    const hints = (defaults?.perHole ?? []).map((h) => ({ itemCode: h.itemCode, perHole: h.qty, suggestedQty: qty(d(h.qty).times(dto.holesDrilled)) }));
    return { book, output, consumables, consumableValues, drillingLedger, labourLedger, calc, hints };
  }

  async previewBlasting(u: ErpUser, dto: BlastingBatchDto) {
    return this.posting.run(async (tx) => {
      const b = await this.buildBlasting(tx, u, dto, false);
      return {
        holesDrilled: b.calc.holesDrilled,
        yieldRatioPct: b.calc.yieldRatioPct,
        estimatedOutputQty: b.calc.estimatedOutputQty,
        finalOutputQty: b.calc.finalOutputQty,
        usedActualOutput: b.calc.usedActualOutput,
        output: { item: b.output.name, unit: b.output.unit },
        consumables: b.consumables.map((c, i) => ({ item: b.book.item(c.itemId).name, qty: c.qty, value: b.consumableValues[i] })),
        consumablesCost: b.calc.consumablesCost,
        drillingCost: money(dto.drillingCost ?? 0),
        blastingLabourCost: money(dto.blastingLabourCost ?? 0),
        totalCost: b.calc.totalCost,
        unitCost: b.calc.unitCost,
        perHoleHints: b.hints,
      };
    });
  }

  async createBlasting(u: ErpUser, dto: BlastingBatchDto, idemKey?: string) {
    const idem = makeIdem(idemKey, dto);
    return this.posting.idempotent(u.companyId, idem, (vid) => this.loadBatchByVoucher(u.companyId, vid), () => this.posting.run(async (tx) => {
      const b = await this.buildBlasting(tx, u, dto);
      if (b.calc.totalCost.lte(0)) throw new EngineError('This blast has no cost. Enter consumables used, drilling or labour cost.');
      const date = parseDate(dto.date);
      const division = await this.posting.division(tx, u.companyId, dto.division, 'QUARRY');
      const drilling = money(dto.drillingCost ?? 0);
      const labour = money(dto.blastingLabourCost ?? 0);
      const policy = await this.directCostPolicy(tx, u.companyId, [
        ...(drilling.gt(0) ? [{ ledgerId: b.drillingLedger.id, amount: drilling, name: b.drillingLedger.name }] : []),
        ...(labour.gt(0) ? [{ ledgerId: b.labourLedger.id, amount: labour, name: b.labourLedger.name }] : []),
      ]);

      const entries: EntryInput[] = [
        { ledgerId: b.output.stockLedgerId, debit: b.calc.totalCost },
        ...b.consumables
          .map((c, i) => ({ ledgerId: b.book.item(c.itemId).stockLedgerId, credit: b.consumableValues[i] }))
          .filter((e) => e.credit.gt(0)),
        ...(drilling.gt(0) ? [{ ledgerId: policy.creditLedger(b.drillingLedger.id), credit: drilling }] : []),
        ...(labour.gt(0) ? [{ ledgerId: policy.creditLedger(b.labourLedger.id), credit: labour }] : []),
      ];
      const batchNumber = await this.posting.nextNumber(tx, u.companyId, 'BATCH_BLASTING', BATCH_PREFIX.BLASTING);
      const voucher = await this.posting.postVoucher(tx, {
        companyId: u.companyId,
        divisionId: division.id,
        voucherType: 'PRODUCTION',
        date,
        referenceNo: batchNumber,
        narration: `Blasting ${batchNumber}: ${b.calc.holesDrilled} holes → ${b.calc.finalOutputQty} ${b.output.unit} ${b.output.name}`,
        entries,
        createdById: u.userId,
        allowStockLedgers: true,
        idem,
        warnings: policy.warnings,
        confirmWarnings: dto.confirmWarnings,
      });
      const batch = await tx.productionBatch.create({
        data: {
          companyId: u.companyId,
          divisionId: division.id,
          batchNumber,
          batchType: 'BLASTING',
          date,
          holesDrilled: b.calc.holesDrilled,
          yieldRatioPct: b.calc.yieldRatioPct,
          estimatedOutputQty: b.calc.estimatedOutputQty,
          outputQty: b.calc.finalOutputQty,
          inputCost: b.calc.consumablesCost,
          directCost: b.calc.directCost,
          totalCost: b.calc.totalCost,
          unitCost: b.calc.unitCost,
          notes: dto.notes,
          voucherId: voucher.id,
          createdById: u.userId,
          inputs: {
            create: b.consumables.map((c, i) => ({
              itemId: c.itemId,
              qty: c.qty,
              unitCost: b.book.item(c.itemId).avgCost,
              value: b.consumableValues[i],
            })),
          },
          outputs: { create: [{ itemId: b.output.id, splitPct: 100, qty: b.calc.finalOutputQty, allocatedUnitCost: b.calc.unitCost, value: b.calc.totalCost }] },
          directCosts: {
            create: [
              ...(drilling.gt(0) ? [{ ledgerId: b.drillingLedger.id, amount: drilling }] : []),
              ...(labour.gt(0) ? [{ ledgerId: b.labourLedger.id, amount: labour }] : []),
            ],
          },
        },
      });
      const meta = { date, voucherId: voucher.id, batchId: batch.id };
      for (const c of b.consumables) await b.book.move(c.itemId, 'out', c.qty, null, { ...meta, type: 'PRODUCTION_OUT' });
      await b.book.move(b.output.id, 'in', b.calc.finalOutputQty, b.calc.totalCost, { ...meta, type: 'PRODUCTION_IN' });
      return this.getBatchTx(tx, u.companyId, batch.id);
    }));
  }

  // ---------------- read ----------------

  async listBatches(companyId: string, q: { type?: string; from?: string; to?: string }) {
    const where = {
      companyId,
      ...(q.type ? { batchType: q.type as BatchType } : {}),
      ...(q.from || q.to ? { date: { ...(q.from ? { gte: parseDate(q.from, 'from') } : {}), ...(q.to ? { lte: parseDate(q.to, 'to') } : {}) } } : {}),
    };
    checkListSize(await this.prisma.productionBatch.count({ where }), 'batches');
    return this.prisma.productionBatch.findMany({
      where,
      include: { outputs: { include: { item: { select: { name: true } } } }, voucher: { select: { id: true, voucherNumber: true, status: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  getBatch(companyId: string, id: string) {
    return this.getBatchTx(this.prisma, companyId, id);
  }

  private async getBatchTx(db: any, companyId: string, id: string) {
    const b = await db.productionBatch.findFirst({
      where: { id, companyId },
      include: {
        division: { select: { code: true } },
        voucher: { select: { id: true, voucherNumber: true, status: true, cancelReason: true } },
        inputs: { include: { item: { select: { name: true, unit: true } } } },
        outputs: { include: { item: { select: { name: true, unit: true } } } },
        directCosts: { include: { ledger: { select: { name: true } } } },
      },
    });
    if (!b) throw new NotFoundException('Batch not found.');
    return b;
  }

  private async directLedgers(tx: Tx, companyId: string, ids: string[]): Promise<Map<string, Ledger>> {
    if (!ids.length) return new Map();
    const map = await this.posting.ledgers(tx, companyId, ids);
    for (const l of map.values()) {
      if (l.group !== 'DIRECT_EXPENSE' || l.systemKey === 'COGS') {
        throw new EngineError(`${l.name} is not a direct production expense ledger.`);
      }
    }
    return map;
  }
}
