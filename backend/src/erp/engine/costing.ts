import { Dec, DecInput, EngineError, HUNDRED, ZERO, allocate, d, money, qty, rate, sum } from './decimal';

// ---------------------------------------------------------------------------
// Processing batch: Kohinoor washing and Bita plant processing share this.
//   wastage_qty      = input_qty * wastage% / 100
//   total_output_qty = input_qty - wastage_qty
//   output_i qty     = total_output_qty * split_i% / 100     (splits must total 100)
//   total_batch_cost = input cost + direct costs
//   unit cost        = total_batch_cost / total_output_qty   (wastage cost is absorbed)
// ---------------------------------------------------------------------------

export interface ProcessingOutputSpec<K = string> {
  key: K;
  splitPct: DecInput;
}

export interface ProcessingInput<K = string> {
  inputQty: DecInput;
  wastagePct: DecInput;
  outputs: ProcessingOutputSpec<K>[];
  /** Value of the consumed input stock (already priced at weighted average). */
  inputCost: DecInput;
  /** Direct costs absorbed into this batch (labour, power/water, ...). */
  directCosts: DecInput[];
}

export interface ProcessingOutputResult<K = string> {
  key: K;
  splitPct: Dec;
  qty: Dec;
  value: Dec;
  unitCost: Dec;
}

export interface ProcessingResult<K = string> {
  inputQty: Dec;
  wastagePct: Dec;
  wastageQty: Dec;
  totalOutputQty: Dec;
  inputCost: Dec;
  directCost: Dec;
  totalCost: Dec;
  unitCost: Dec;
  outputs: ProcessingOutputResult<K>[];
}

export function computeProcessingBatch<K>(input: ProcessingInput<K>): ProcessingResult<K> {
  const inputQty = qty(input.inputQty);
  const wastagePct = d(input.wastagePct);
  if (inputQty.lte(0)) throw new EngineError('Input quantity must be greater than 0.');
  if (wastagePct.lt(0) || wastagePct.gte(100)) {
    throw new EngineError('Wastage % must be at least 0 and less than 100.');
  }
  if (!input.outputs.length) throw new EngineError('At least one output item is required.');

  const splits = input.outputs.map((o) => d(o.splitPct));
  if (splits.some((s) => s.lte(0))) throw new EngineError('Every output split % must be greater than 0.');
  const splitTotal = sum(splits);
  if (!splitTotal.minus(HUNDRED).abs().lte('0.001')) {
    throw new EngineError(`Output splits must add up to 100% (they add up to ${splitTotal.toString()}%).`);
  }

  const wastageQty = qty(inputQty.times(wastagePct).dividedBy(HUNDRED));
  const totalOutputQty = inputQty.minus(wastageQty);

  const inputCost = money(input.inputCost);
  const directCosts = input.directCosts.map((c) => money(c));
  if (directCosts.some((c) => c.lt(0))) throw new EngineError('Direct costs cannot be negative.');
  if (inputCost.lt(0)) throw new EngineError('Input cost cannot be negative.');
  const directCost = sum(directCosts);
  const totalCost = inputCost.plus(directCost);
  const unitCost = rate(totalCost.dividedBy(totalOutputQty));

  const outputQtys = allocate(totalOutputQty, splits, qty);
  const outputValues = allocate(totalCost, outputQtys, money);

  return {
    inputQty,
    wastagePct,
    wastageQty,
    totalOutputQty,
    inputCost,
    directCost,
    totalCost,
    unitCost,
    outputs: input.outputs.map((o, i) => ({
      key: o.key,
      splitPct: splits[i],
      qty: outputQtys[i],
      value: outputValues[i],
      unitCost: outputQtys[i].gt(0) ? rate(outputValues[i].dividedBy(outputQtys[i])) : ZERO,
    })),
  };
}

// ---------------------------------------------------------------------------
// Bita blasting batch.
//   estimated_output = holes_drilled * yield_ratio% / 100
//   final_output     = actual_output_qty ?? estimated_output
//   total_cost       = consumables + drilling + blasting labour
//   cost_per_unit    = total_cost / final_output
// ---------------------------------------------------------------------------

export interface BlastingInput {
  holesDrilled: number;
  yieldRatioPct: DecInput;
  actualOutputQty?: DecInput | null;
  consumablesCost: DecInput;
  drillingCost: DecInput;
  blastingLabourCost: DecInput;
}

export interface BlastingResult {
  holesDrilled: number;
  yieldRatioPct: Dec;
  estimatedOutputQty: Dec;
  finalOutputQty: Dec;
  usedActualOutput: boolean;
  consumablesCost: Dec;
  directCost: Dec;
  totalCost: Dec;
  unitCost: Dec;
}

export function computeBlastingBatch(input: BlastingInput): BlastingResult {
  if (!Number.isInteger(input.holesDrilled) || input.holesDrilled <= 0) {
    throw new EngineError('Holes drilled must be a whole number greater than 0.');
  }
  const yieldRatioPct = d(input.yieldRatioPct);
  if (yieldRatioPct.lte(0)) throw new EngineError('Yield ratio % must be greater than 0.');

  const estimatedOutputQty = qty(d(input.holesDrilled).times(yieldRatioPct).dividedBy(HUNDRED));
  const hasActual = input.actualOutputQty !== undefined && input.actualOutputQty !== null && input.actualOutputQty !== '';
  const finalOutputQty = hasActual ? qty(input.actualOutputQty as DecInput) : estimatedOutputQty;
  if (finalOutputQty.lte(0)) throw new EngineError('Output quantity must be greater than 0.');

  const consumablesCost = money(input.consumablesCost);
  const drilling = money(input.drillingCost);
  const labour = money(input.blastingLabourCost);
  if ([consumablesCost, drilling, labour].some((c) => c.lt(0))) {
    throw new EngineError('Costs cannot be negative.');
  }
  const directCost = drilling.plus(labour);
  const totalCost = consumablesCost.plus(directCost);

  return {
    holesDrilled: input.holesDrilled,
    yieldRatioPct,
    estimatedOutputQty,
    finalOutputQty,
    usedActualOutput: hasActual,
    consumablesCost,
    directCost,
    totalCost,
    unitCost: rate(totalCost.dividedBy(finalOutputQty)),
  };
}

/** Monthly average cost per unit = SUM(total cost) / SUM(output qty) — smooths daily rock/rain variance. */
export function monthlyAverageCost(batches: { totalCost: DecInput; outputQty: DecInput }[]) {
  const totalCost = money(sum(batches.map((b) => b.totalCost)));
  const totalOutput = qty(sum(batches.map((b) => b.outputQty)));
  return {
    batchCount: batches.length,
    totalCost,
    totalOutput,
    avgCostPerUnit: totalOutput.gt(0) ? rate(totalCost.dividedBy(totalOutput)) : ZERO,
  };
}

// ---------------------------------------------------------------------------
// Weighted-average stock. Item keeps qty AND value so the stock ledger balance
// always equals the item valuation exactly (no drift from rounding avg cost).
// ---------------------------------------------------------------------------

export interface StockState {
  qty: Dec;
  value: Dec;
}

export function stockInward(state: StockState, inQty: DecInput, inValue: DecInput) {
  const q = qty(inQty);
  const v = money(inValue);
  if (q.lte(0)) throw new EngineError('Inward quantity must be greater than 0.');
  if (v.lt(0)) throw new EngineError('Inward value cannot be negative.');
  const next = { qty: state.qty.plus(q), value: state.value.plus(v) };
  return { qty: q, value: v, rate: rate(v.dividedBy(q)), after: next, avgCost: avgOf(next) };
}

export function stockOutward(state: StockState, outQty: DecInput, itemName = 'item') {
  const q = qty(outQty);
  if (q.lte(0)) throw new EngineError('Quantity must be greater than 0.');
  if (q.gt(state.qty)) {
    throw new EngineError(
      `Not enough stock of ${itemName}: need ${q.toString()}, have ${state.qty.toString()}.`,
    );
  }
  // Taking everything takes the whole remaining value, so no paise are left stranded.
  const v = q.eq(state.qty) ? state.value : money(state.value.times(q).dividedBy(state.qty));
  const next = { qty: state.qty.minus(q), value: state.value.minus(v) };
  return { qty: q, value: v, rate: rate(v.dividedBy(q)), after: next, avgCost: avgOf(next) };
}

const avgOf = (s: StockState) => (s.qty.gt(0) ? rate(s.value.dividedBy(s.qty)) : ZERO);

// ---------------------------------------------------------------------------
// Sales line with bundled transport: the invoice prints only billedRate.
// ---------------------------------------------------------------------------

export function computeSalesLine(line: { qty: DecInput; baseRate: DecInput; transportRate?: DecInput }) {
  const q = qty(line.qty);
  const baseRate = money(line.baseRate);
  const transportRate = money(line.transportRate ?? 0);
  if (q.lte(0)) throw new EngineError('Quantity must be greater than 0.');
  if (baseRate.lt(0) || transportRate.lt(0)) throw new EngineError('Rates cannot be negative.');
  const billedRate = baseRate.plus(transportRate);
  const lineTotal = money(q.times(billedRate));
  const transportAmount = money(q.times(transportRate));
  return { qty: q, baseRate, transportRate, billedRate, lineTotal, transportAmount, baseAmount: lineTotal.minus(transportAmount) };
}
