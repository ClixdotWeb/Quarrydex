// Run: npm run test:erp-engine
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  computeBlastingBatch,
  computeProcessingBatch,
  computeSalesLine,
  monthlyAverageCost,
  stockInward,
  stockOutward,
} from './costing';
import { d, sum } from './decimal';
import { mergeEntries, validateEntries } from './posting';

const s = (v: any) => d(v).toFixed(); // canonical string for comparisons

test('washing: spec worked example 800 → 200 wastage → 600 → 420 M-Sand / 180 Clay Sand', () => {
  const r = computeProcessingBatch({
    inputQty: 800,
    wastagePct: 25,
    outputs: [
      { key: 'MSAND', splitPct: 70 },
      { key: 'CLAY', splitPct: 30 },
    ],
    inputCost: 800 * 50, // 800 CFT @ 50
    directCosts: [6000, 2000], // washing labour, power/water
  });
  assert.equal(s(r.wastageQty), '200');
  assert.equal(s(r.totalOutputQty), '600');
  assert.equal(s(r.outputs[0].qty), '420');
  assert.equal(s(r.outputs[1].qty), '180');
  // 48000 total / 600 output = 80 per unit: wastage cost is absorbed by the 75% that survives.
  assert.equal(s(r.totalCost), '48000');
  assert.equal(s(r.unitCost), '80');
  assert.equal(s(r.outputs[0].value), '33600');
  assert.equal(s(r.outputs[1].value), '14400');
});

test('processing: values always add up to total cost exactly, even with awkward numbers', () => {
  const r = computeProcessingBatch({
    inputQty: '777.777',
    wastagePct: '23.5',
    outputs: [
      { key: 'A', splitPct: '33.333' },
      { key: 'B', splitPct: '33.333' },
      { key: 'C', splitPct: '33.334' },
    ],
    inputCost: '12345.67',
    directCosts: ['1000.01'],
  });
  assert.equal(s(sum(r.outputs.map((o) => o.value))), s(r.totalCost));
  assert.equal(s(sum(r.outputs.map((o) => o.qty))), s(r.totalOutputQty));
  assert.equal(s(r.wastageQty.plus(r.totalOutputQty)), s(r.inputQty));
});

test('processing: rejects bad splits and wastage', () => {
  const base = { inputQty: 100, inputCost: 100, directCosts: [] };
  assert.throws(
    () => computeProcessingBatch({ ...base, wastagePct: 25, outputs: [{ key: 'A', splitPct: 70 }, { key: 'B', splitPct: 20 }] }),
    /add up to 100%/,
  );
  assert.throws(() => computeProcessingBatch({ ...base, wastagePct: 100, outputs: [{ key: 'A', splitPct: 100 }] }), /less than 100/);
  assert.throws(() => computeProcessingBatch({ ...base, wastagePct: -1, outputs: [{ key: 'A', splitPct: 100 }] }), /at least 0/);
  assert.throws(() => computeProcessingBatch({ ...base, inputQty: 0, wastagePct: 0, outputs: [{ key: 'A', splitPct: 100 }] }), /greater than 0/);
});

test('blasting: 55 holes at 90.9% yield ≈ 50 loads; actual count overrides', () => {
  const est = computeBlastingBatch({
    holesDrilled: 55,
    yieldRatioPct: '90.9',
    consumablesCost: 15000,
    drillingCost: 8000,
    blastingLabourCost: 2000,
  });
  assert.equal(s(est.estimatedOutputQty), '49.995');
  assert.equal(s(est.finalOutputQty), '49.995');
  assert.equal(est.usedActualOutput, false);
  assert.equal(s(est.totalCost), '25000');
  assert.equal(s(est.unitCost), '500.05'); // 25000 / 49.995

  const actual = computeBlastingBatch({
    holesDrilled: 55,
    yieldRatioPct: '90.9',
    actualOutputQty: 50,
    consumablesCost: 15000,
    drillingCost: 8000,
    blastingLabourCost: 2000,
  });
  assert.equal(actual.usedActualOutput, true);
  assert.equal(s(actual.finalOutputQty), '50');
  assert.equal(s(actual.unitCost), '500');
});

test('blasting: yield above 100% is allowed (90–120 per 100 holes), zero/negative is not', () => {
  const r = computeBlastingBatch({ holesDrilled: 100, yieldRatioPct: 120, consumablesCost: 0, drillingCost: 1200, blastingLabourCost: 0 });
  assert.equal(s(r.finalOutputQty), '120');
  assert.throws(() => computeBlastingBatch({ holesDrilled: 10, yieldRatioPct: 0, consumablesCost: 0, drillingCost: 0, blastingLabourCost: 0 }), /Yield/);
  assert.throws(() => computeBlastingBatch({ holesDrilled: 2.5, yieldRatioPct: 90, consumablesCost: 0, drillingCost: 0, blastingLabourCost: 0 }), /whole number/);
});

test('monthly average = SUM(cost) / SUM(output), not average of daily rates', () => {
  const r = monthlyAverageCost([
    { totalCost: 25000, outputQty: 50 }, // 500/unit
    { totalCost: 30000, outputQty: 40 }, // 750/unit (rainy day)
  ]);
  assert.equal(s(r.avgCostPerUnit), '611.1111'); // 55000 / 90, not (500+750)/2 = 625
});

test('weighted average: inward then outward; taking all stock leaves zero value', () => {
  let st = { qty: d(0), value: d(0) };
  st = stockInward(st, 100, 5000).after; // @50
  st = stockInward(st, 50, 3500).after; // @70 → avg 56.6667
  const out = stockOutward(st, 30, 'Gel');
  assert.equal(s(out.value), '1700'); // 30 * 8500/150
  st = out.after;
  const rest = stockOutward(st, st.qty, 'Gel');
  assert.equal(s(rest.after.qty), '0');
  assert.equal(s(rest.after.value), '0');
  assert.throws(() => stockOutward({ qty: d(5), value: d(50) }, 6, 'Gel'), /Not enough stock of Gel/);
});

test('sales line: billed rate bundles transport; base + transport amounts = line total', () => {
  const r = computeSalesLine({ qty: '15.4', baseRate: 480, transportRate: 120 });
  assert.equal(s(r.billedRate), '600');
  assert.equal(s(r.lineTotal), '9240');
  assert.equal(s(r.transportAmount), '1848');
  assert.equal(s(r.baseAmount), '7392');
});

test('posting: balanced voucher passes; unbalanced, two-sided, zero and single-line fail', () => {
  const ok = validateEntries([
    { ledgerId: 'a', debit: 100 },
    { ledgerId: 'b', credit: 60 },
    { ledgerId: 'c', credit: 40 },
  ]);
  assert.equal(s(ok.total), '100');
  assert.throws(() => validateEntries([{ ledgerId: 'a', debit: 100 }, { ledgerId: 'b', credit: 99.99 }]), /do not match; difference 0.01/);
  assert.throws(() => validateEntries([{ ledgerId: 'a', debit: 1, credit: 1 }, { ledgerId: 'b', credit: 0 }]), /not both/);
  assert.throws(() => validateEntries([{ ledgerId: 'a', debit: 0 }, { ledgerId: 'b', credit: 0 }]), /zero/);
  assert.throws(() => validateEntries([{ ledgerId: 'a', debit: 1 }]), /at least two/);
});

test('mergeEntries groups same ledger/side/division', () => {
  const { entries } = validateEntries([
    { ledgerId: 'stock', debit: 10 },
    { ledgerId: 'stock', debit: 15 },
    { ledgerId: 'cash', credit: 25 },
  ]);
  const merged = mergeEntries(entries);
  assert.equal(merged.length, 2);
  assert.equal(s(merged[0].debit), '25');
});

// ---------------- accounting rules (24 Dec 2026) ----------------
import { ageingBucket, checkAllocation, daysBetween, isInterState, splitGst, yearCloseEntries } from './accounting';

test('GST intra-state 5% on 42,000 → CGST 1,050 + SGST 1,050', () => {
  const t = splitGst(42000, 5, false);
  assert.equal(s(t.cgst), '1050');
  assert.equal(s(t.sgst), '1050');
  assert.equal(s(t.igst), '0');
  assert.equal(s(t.total), '2100');
});

test('GST inter-state 5% on 42,000 → IGST 2,100; odd paise split stays exact per half', () => {
  assert.equal(s(splitGst(42000, 5, true).igst), '2100');
  const odd = splitGst(333.33, 5, false); // 8.33325 each → 8.33
  assert.equal(s(odd.cgst), '8.33');
  assert.equal(s(odd.total), '16.66');
  assert.equal(isInterState('32', '33'), true);
  assert.equal(isInterState('32', null), false);
  assert.throws(() => splitGst(100, 120, false));
});

test('ageing buckets and day counts', () => {
  assert.equal(ageingBucket(-5), '0-30');
  assert.equal(ageingBucket(30), '0-30');
  assert.equal(ageingBucket(31), '31-60');
  assert.equal(ageingBucket(90), '61-90');
  assert.equal(ageingBucket(91), '90+');
  assert.equal(daysBetween('2026-01-01', '2026-03-01'), 59);
});

test('year close: profit 6,000 moves to reserves; every P&L ledger reversed; voucher balances', () => {
  const { lines, profit } = yearCloseEntries(
    [
      { ledgerId: 'sales', balance: d(-20000) }, // income, Cr
      { ledgerId: 'cogs', balance: d(10000) },
      { ledgerId: 'rent', balance: d(4000) },
      { ledgerId: 'zero', balance: d(0) },
    ],
    'reserves',
  );
  assert.equal(s(profit), '6000');
  assert.equal(lines.length, 4);
  const dr = sum(lines.map((l: any) => d(l.debit ?? 0)));
  const cr = sum(lines.map((l: any) => d(l.credit ?? 0)));
  assert.equal(s(dr), s(cr));
  assert.deepEqual(lines.find((l) => l.ledgerId === 'reserves'), { ledgerId: 'reserves', credit: d(6000) });
  const loss = yearCloseEntries([{ ledgerId: 'rent', balance: d(500) }], 'reserves');
  assert.equal(s(loss.profit), '-500');
});

test('bill allocation never exceeds what is open', () => {
  assert.equal(s(checkAllocation({ billAmount: 50000, allocated: 0, requested: 35000 }, 'INV-2')), '15000');
  assert.throws(() => checkAllocation({ billAmount: 25000, allocated: 20000, requested: 5000.01 }, 'INV-1'), /only 5000.00/);
  assert.throws(() => checkAllocation({ billAmount: 100, allocated: 0, requested: 0 }, 'X'));
});
