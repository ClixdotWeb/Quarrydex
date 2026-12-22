/**
 * ERP end-to-end check against a running backend + a freshly seeded database.
 *   node test-erp-e2e.js            (needs ERP_SEED_PASSWORD, API at http://localhost:4000/api)
 * It creates its own ledgers / stock, so run it on a local or test database only — never on live data.
 */
const API = process.env.API_URL || 'http://localhost:4000/api';
const PASSWORD = process.env.ERP_SEED_PASSWORD;
const RUN = Date.now().toString(36); // unique suffix so the script can run more than once

let failures = 0;
const ok = (cond, msg, extra) => {
  if (cond) console.log('  ✔', msg);
  else {
    failures++;
    console.log('  ✖', msg, extra !== undefined ? JSON.stringify(extra) : '');
  }
};
const eq = (a, b, msg) => ok(Number(a) === Number(b), `${msg} (${a} = ${b})`, { got: a, want: b });

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json.data, message: json.message };
}
const must = async (...args) => {
  const r = await call(...args);
  if (r.status >= 300) throw new Error(`${args[0]} ${args[1]} → ${r.status} ${JSON.stringify(r.message)}`);
  return r.data;
};
const login = async (username) => (await must('POST', '/erp/auth/login', null, { username, password: PASSWORD })).accessToken;
const byKey = (list, key) => list.find((x) => x.systemKey === key || x.code === key);
const today = new Date().toISOString().slice(0, 10);

(async () => {
  if (!PASSWORD) throw new Error('Set ERP_SEED_PASSWORD');

  console.log('\n1. Authentication');
  ok((await call('POST', '/erp/auth/login', null, { username: 'kohinoor.accounts', password: 'wrong-password' })).status === 401, 'wrong password is rejected');
  ok((await call('GET', '/erp/ledgers', null)).status === 401, 'no token is rejected');
  ok((await call('GET', '/erp/ledgers', 'not.a.jwt')).status === 401, 'garbage token is rejected');
  const kAcc = await login('kohinoor.accounts');
  const kOp = await login('kohinoor.operator');
  const bAcc = await login('bita.accounts');
  const sa = await login('superadmin');

  // ---------------- Kohinoor ----------------
  console.log('\n2. Kohinoor masters + opening balances');
  let kL = await must('GET', '/erp/ledgers', kAcc);
  const kItems = await must('GET', '/erp/items', kAcc);
  const supplier = await must('POST', '/erp/ledgers', kAcc, { name: `Dust Supplier ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' });
  const customer = await must('POST', '/erp/ledgers', kAcc, { name: `Builder Customer ${RUN}`, group: 'ASSET', nature: 'CUSTOMER' });
  ok((await call('POST', '/erp/ledgers', kAcc, { name: `Bad ${RUN}`, group: 'INCOME', nature: 'CASH' })).status === 400, 'cash ledger under INCOME is rejected');
  ok((await call('POST', '/erp/ledgers', kAcc, { name: `Dust Supplier ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' })).status === 409, 'duplicate ledger name → 409');

  const cash = byKey(kL, 'CASH');
  const capital = byKey(kL, 'CAPITAL');
  // A balanced opening: Cash 100000 Dr / Capital 100000 Cr. Run-specific so reruns stay balanced.
  const tbBefore = await must('GET', '/erp/reports/trial-balance', kAcc);
  await must('PATCH', `/erp/ledgers/${cash.id}`, kAcc, { openingBalance: String(Number(tbBefore.rows.find((r) => r.ledgerId === cash.id)?.openingDr ?? 0) + 100000), openingSide: 'DR' });
  await must('PATCH', `/erp/ledgers/${capital.id}`, kAcc, { openingBalance: String(Number(tbBefore.rows.find((r) => r.ledgerId === capital.id)?.openingCr ?? 0) + 100000), openingSide: 'CR' });

  const podi = byKey(kItems, 'QUARRY_DUST');
  const msand = byKey(kItems, 'MSAND');
  const clay = byKey(kItems, 'CLAY_SAND');
  const stock0 = Object.fromEntries(kItems.map((i) => [i.code, Number(i.currentStock)]));

  console.log('\n3. Purchase 800 CFT Quarry Dust @ 50 on credit');
  const pur = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, supplierInvoiceNo: 'SUP-1', lines: [{ itemId: podi.id, qty: 800, rate: 50 }] });
  eq(pur.totalAmount, 40000, 'purchase voucher total');
  ok(pur.entries.length === 2 && pur.entries.some((e) => e.ledger.name === 'Raw Material Inventory' && Number(e.debitAmount) === 40000), 'Dr Raw Material Inventory 40000');

  console.log('\n4. Pay washing labour + power (payment voucher), then try invalid vouchers');
  const washingLabour = byKey(kL, 'WASHING_LABOUR');
  const power = byKey(kL, 'DIRECT_POWER_WATER');
  await must('POST', '/erp/vouchers', kAcc, {
    voucherType: 'PAYMENT', division: 'PLANT', narration: 'Washing labour + power',
    entries: [{ ledgerId: washingLabour.id, debit: 6000 }, { ledgerId: power.id, debit: 2000 }, { ledgerId: cash.id, credit: 8000 }],
  });
  const unbalanced = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'JOURNAL', entries: [{ ledgerId: washingLabour.id, debit: 100 }, { ledgerId: cash.id, credit: 99.99 }] });
  ok(unbalanced.status === 400 && /difference 0.01/.test(unbalanced.message), 'unbalanced journal rejected', unbalanced.message);
  const rmStock = byKey(kL, 'RM_STOCK');
  const stockJv = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'JOURNAL', entries: [{ ledgerId: rmStock.id, debit: 100 }, { ledgerId: cash.id, credit: 100 }] });
  ok(stockJv.status === 400 && /stock ledger/.test(stockJv.message), 'journal to a stock ledger rejected', stockJv.message);
  const badPay = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: washingLabour.id, debit: 100 }, { ledgerId: supplier.id, credit: 100 }] });
  ok(badPay.status === 400, 'payment without cash/bank credit rejected');

  console.log('\n5. Washing batch (operator) — defaults 25% wastage, 70/30 split');
  const wBody = { batchType: 'WASHING', inputItemId: podi.id, inputQty: 800, directCosts: [{ ledgerId: washingLabour.id, amount: 6000 }, { ledgerId: power.id, amount: 2000 }] };
  const prev = await must('POST', '/erp/production/processing/preview', kOp, wBody);
  eq(prev.wastageQty, 200, 'preview wastage');
  eq(prev.totalOutputQty, 600, 'preview total output');
  eq(prev.outputs.find((o) => o.itemId === msand.id).qty, 420, 'preview M-Sand');
  eq(prev.outputs.find((o) => o.itemId === clay.id).qty, 180, 'preview Clay Sand');
  eq(prev.totalCost, 48000, 'preview total cost (40000 dust + 8000 direct)');
  eq(prev.unitCost, 80, 'preview unit cost absorbs wastage');
  const itemsAfterPreview = await must('GET', '/erp/items', kAcc);
  eq(byKey(itemsAfterPreview, 'QUARRY_DUST').currentStock, stock0.QUARRY_DUST + 800, 'preview did not change stock');

  const batch = await must('POST', '/erp/production/processing', kOp, wBody);
  ok(/^WSH-/.test(batch.batchNumber), `batch number ${batch.batchNumber}`);
  const items1 = await must('GET', '/erp/items', kAcc);
  eq(byKey(items1, 'QUARRY_DUST').currentStock, stock0.QUARRY_DUST, 'Quarry Dust stock back to start');
  eq(byKey(items1, 'MSAND').currentStock, stock0.MSAND + 420, 'M-Sand +420');
  eq(byKey(items1, 'CLAY_SAND').currentStock, stock0.CLAY_SAND + 180, 'Clay Sand +180');
  const overdraw = await call('POST', '/erp/production/processing', kOp, { ...wBody, inputQty: 1e9 });
  ok(overdraw.status === 400 && /Not enough stock/.test(overdraw.message), 'washing more than stock rejected', overdraw.message);

  console.log('\n6. Sales invoice: 100 CFT M-Sand, base 120 + transport 20 (customer sees 140)');
  const msandAvg = Number(byKey(items1, 'MSAND').avgCost);
  const inv = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: customer.id, vehicleNo: 'KL-07-1234', lines: [{ itemId: msand.id, qty: 100, baseRate: 120, transportRate: 20 }] });
  eq(inv.totalAmount, 14000, 'invoice total');
  ok(inv.lines.length === 1 && Number(inv.lines[0].rate) === 140 && inv.lines[0].transportRate === undefined, 'customer copy shows only 140, no transport line/field');
  const invInternal = await must('GET', `/erp/sales-invoices/${inv.id}?internal=true`, kAcc);
  eq(invInternal.lines[0].transportRate, 20, 'internal copy keeps transport rate');
  const sv = (await must('GET', `/erp/vouchers?type=SALES`, kAcc))[0];
  const svFull = await must('GET', `/erp/vouchers/${sv.id}`, kAcc);
  const line = (name) => svFull.entries.find((e) => e.ledger.name === name);
  eq(line('Sales').creditAmount, 12000, 'Cr Sales 12000 (SALES division)');
  ok(line('Sales').division.code === 'SALES', 'sales line tagged SALES');
  eq(line('Transport Income').creditAmount, 2000, 'Cr Transport Income 2000');
  ok(line('Transport Income').division.code === 'VEHICLE', 'transport line tagged VEHICLE');
  eq(line('Cost of Goods Sold').debitAmount, (msandAvg * 100).toFixed(2), 'Dr COGS at weighted average');
  const oversell = await call('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: customer.id, lines: [{ itemId: podi.id, qty: 1, baseRate: 1 }] });
  ok(oversell.status === 400 && /not a finished good/.test(oversell.message), 'selling raw material rejected');

  console.log('\n7. Commission via journal');
  const agent = await must('POST', '/erp/ledgers', kAcc, { name: `Agent Ravi ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' });
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'JOURNAL', division: 'SALES', narration: 'Commission', entries: [{ ledgerId: byKey(kL, 'COMMISSION').id, debit: 500 }, { ledgerId: agent.id, credit: 500 }] });

  console.log('\n8. Reports (Kohinoor)');
  const tb = await must('GET', '/erp/reports/trial-balance', kAcc);
  ok(tb.balanced, 'trial balance balanced', tb.totals);
  eq(tb.totals.closingDr, tb.totals.closingCr, 'TB closing Dr = Cr');
  const bs = await must('GET', '/erp/reports/balance-sheet', kAcc);
  ok(bs.balanced, 'balance sheet balanced', bs.totals);
  eq(bs.totals.assets, bs.totals.liabilitiesAndEquity, 'Assets = Liabilities + Equity');
  const pl = await must('GET', `/erp/reports/division-pl?from=${today}&to=${today}`, kAcc);
  const plant = pl.divisions.find((x) => x.division === 'PLANT');
  ok(Number(plant.directAbsorbedIntoStock) >= 8000, 'PLANT direct costs absorbed into stock', plant);
  ok(pl.divisions.find((x) => x.division === 'VEHICLE').income >= 2000, 'VEHICLE shows transport income');
  ok(Number(pl.divisions.find((x) => x.division === 'ADMIN').directExpenses) === 0, 'no direct production cost lands in ADMIN (ledger default divisions)');
  ok(Number(plant.directExpenses) === 0, 'PLANT direct costs net to zero once absorbed into stock');
  const ss = await must('GET', '/erp/reports/stock-summary', kAcc);
  const ssM = ss.items.find((i) => i.code === 'MSAND');
  const itemsNow = await must('GET', '/erp/items', kAcc);
  eq(ssM.closing.qty, byKey(itemsNow, 'MSAND').currentStock, 'stock summary closing = item stock');
  const fgLedgerClosing = (await must('GET', '/erp/reports/trial-balance', kAcc)).rows.find((r) => r.ledger === 'Finished Goods Stock');
  const fgItemsValue = itemsNow.filter((i) => i.category === 'FINISHED_GOOD').reduce((s, i) => s + Number(i.stockValue), 0);
  eq(Number(fgLedgerClosing.closingDr).toFixed(2), fgItemsValue.toFixed(2), 'Finished Goods Stock ledger = sum of item values');
  ok(Number(ss.items.find((i) => i.code === 'QUARRY_DUST').wastageQty) >= 200, 'stock summary shows wastage on Quarry Dust');

  console.log('\n9. Permissions + company isolation');
  ok((await call('GET', '/erp/reports/balance-sheet', kOp)).status === 403, 'operator cannot see balance sheet');
  ok((await call('POST', '/erp/vouchers', kOp, { voucherType: 'JOURNAL', entries: [] })).status === 403, 'operator cannot post journals');
  const opStock = await must('GET', '/erp/reports/stock-summary', kOp);
  ok(opStock.items[0].closing.value === undefined && opStock.totalClosingValue === undefined, 'operator sees stock quantities only, no values');
  const bitaLedgers = await must('GET', '/erp/ledgers', bAcc);
  ok((await call('PATCH', `/erp/ledgers/${bitaLedgers[0].id}`, kAcc, { name: 'hijack' })).status === 404, "Kohinoor cannot edit Bita's ledger");
  ok((await call('GET', `/erp/reports/ledger/${bitaLedgers[0].id}`, kAcc)).status === 404, "Kohinoor cannot read Bita's ledger statement");
  ok((await call('POST', '/erp/auth/switch-company', kAcc, { companyId: bitaLedgers[0].companyId })).status === 403, 'non-super-admin cannot switch company');
  const crossPurchase = await call('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: (await must('GET', '/erp/items', bAcc))[0].id, qty: 1, rate: 1 }] });
  ok(crossPurchase.status === 400, "Kohinoor cannot buy into Bita's item");
  ok((await call('GET', '/erp/reports/balance-sheet?consolidated=true', kAcc)).status === 403, 'consolidated view is super-admin only');

  // ---------------- Bita ----------------
  console.log('\n10. Bita via super admin switch; buy explosives; blasting');
  const me = await must('GET', '/erp/auth/me', sa);
  const bita = me.companies.find((c) => c.code === 'BITA');
  const saB = (await must('POST', '/erp/auth/switch-company', sa, { companyId: bita.id })).accessToken;
  const bL = await must('GET', '/erp/ledgers', saB);
  const bI = await must('GET', '/erp/items', saB);
  const bSup = await must('POST', '/erp/ledgers', saB, { name: `Explosives Dealer ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' });
  await must('POST', '/erp/purchases', saB, {
    partyLedgerId: bSup.id,
    lines: [{ itemId: byKey(bI, 'GEL').id, qty: 200, rate: 50 }, { itemId: byKey(bI, 'DETONATOR').id, qty: 100, rate: 30 }, { itemId: byKey(bI, 'WIRE').id, qty: 1000, rate: 2 }],
  });
  const bBody = {
    holesDrilled: 55,
    consumables: [{ itemId: byKey(bI, 'GEL').id, qty: 110 }, { itemId: byKey(bI, 'DETONATOR').id, qty: 55 }, { itemId: byKey(bI, 'WIRE').id, qty: 300 }],
    drillingCost: 8000,
    blastingLabourCost: 2000,
  };
  const bPrev = await must('POST', '/erp/production/blasting/preview', saB, bBody);
  eq(bPrev.estimatedOutputQty, 49.995, 'estimate = 55 × 90.9% (company default)');
  ok(bPrev.perHoleHints.some((h) => h.itemCode === 'GEL' && Number(h.suggestedQty) === 110), 'per-hole hint: 110 gel for 55 holes');
  // consumables are first purchases → avg = purchase rate (on a fresh DB)
  const bOp = await login('bita.operator');
  const blast1 = await must('POST', '/erp/production/blasting', bOp, bBody);
  const blast2 = await must('POST', '/erp/production/blasting', bOp, { ...bBody, holesDrilled: 50, actualOutputQty: 60, drillingCost: 7000, consumables: [{ itemId: byKey(bI, 'GEL').id, qty: 50 }] });
  eq(blast2.outputQty, 60, 'actual count overrides estimate');
  const yr = await must('GET', `/erp/reports/yield?type=BLASTING&from=${today}&to=${today}`, bOp);
  const month = yr.monthly.find((m) => m.batchType === 'BLASTING');
  const expectedAvg = yr.daily.reduce((s, b) => s + Number(b.totalCost), 0) / yr.daily.reduce((s, b) => s + Number(b.outputQty), 0);
  eq(Number(month.avgCostPerUnit).toFixed(2), expectedAvg.toFixed(2), 'monthly avg = Σcost / Σoutput');
  const yrBlast2 = yr.daily.find((b) => b.batchNumber === blast2.batchNumber);
  eq(yrBlast2.outputVariancePct, 32.0132, 'variance: 60 counted vs 45.45 estimated (50 holes × 90.9%)');
  const raw = byKey(await must('GET', '/erp/items', saB), 'RAW_STONE');
  ok(Number(raw.currentStock) >= 109.995, `raw stone stock ${raw.currentStock}`);

  console.log('\n11. Plant processing: raw stone → aggregates (split entered per batch)');
  const plt = await must('POST', '/erp/production/processing', bOp, {
    batchType: 'PLANT_PROCESSING', inputItemId: raw.id, inputQty: 100, wastagePct: 5,
    outputs: [{ itemId: byKey(bI, 'AGG_20MM').id, splitPct: 40 }, { itemId: byKey(bI, 'AGG_12MM').id, splitPct: 25 }, { itemId: byKey(bI, 'MSAND').id, splitPct: 20 }, { itemId: byKey(bI, 'DUST').id, splitPct: 15 }],
    directCosts: [{ ledgerId: byKey(bL, 'PLANT_POWER').id, amount: 3000 }],
  });
  eq(plt.outputQty, 95, 'plant output 95 after 5% wastage');
  const noDefault = await call('POST', '/erp/production/processing', bOp, { batchType: 'PLANT_PROCESSING', inputItemId: raw.id, inputQty: 1 });
  ok(noDefault.status === 400 && /required/.test(noDefault.message), 'plant batch without wastage/split rejected (no hardcoded default)');

  console.log('\n12. Concurrency: 6 parallel sales of 10 each against limited stock');
  const agg20 = byKey(await must('GET', '/erp/items', saB), 'AGG_20MM');
  const have = Number(agg20.currentStock);
  const bCust = await must('POST', '/erp/ledgers', saB, { name: `Bita Customer ${RUN}`, group: 'ASSET', nature: 'CUSTOMER' });
  const wantEach = Math.ceil(have / 4); // 6 × this > stock, so some must fail
  const results = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/erp/sales-invoices', saB, { customerLedgerId: bCust.id, lines: [{ itemId: agg20.id, qty: wantEach, baseRate: 1500 }] })));
  const good = results.filter((r) => r.status === 201).length;
  const after = byKey(await must('GET', '/erp/items', saB), 'AGG_20MM');
  eq(good, Math.floor(have / wantEach), 'exactly as many sales succeed as stock allows');
  ok(Number(after.currentStock) >= 0, `stock never negative (${after.currentStock})`);
  ok(results.every((r) => r.status === 201 || r.status === 400), 'failures are clean 400s', results.map((r) => r.status));

  console.log('\n13. Bita + consolidated reports');
  const bTb = await must('GET', '/erp/reports/trial-balance', saB);
  ok(bTb.balanced, 'Bita trial balance balanced', bTb.totals);
  const bBs = await must('GET', '/erp/reports/balance-sheet', saB);
  ok(bBs.balanced, 'Bita balance sheet balanced');
  const cons = await must('GET', '/erp/reports/balance-sheet?consolidated=true', saB);
  ok(cons.length === 2 && cons.every((c) => c.report.balanced), 'consolidated: both companies, both balanced');

  // ---------------- detailed statements ----------------
  console.log('\n13c. Detailed P&L, grouped Balance Sheet, expense analysis');
  const plD = await must('GET', '/erp/reports/profit-loss', kAcc);
  const dplD = await must('GET', '/erp/reports/division-pl', kAcc);
  const bsD = await must('GET', '/erp/reports/balance-sheet', kAcc);
  eq(Number(plD.netProfit).toFixed(2), Number(dplD.total.netProfit).toFixed(2), 'P&L net profit = division P&L total');
  eq(Number(plD.netProfit).toFixed(2), Number(bsD.groups.capital.find((g) => g.name === 'Profit & Loss A/c').total).toFixed(2), 'P&L net profit = Balance Sheet P&L A/c');
  const stockG = bsD.groups.assets.find((g) => g.name === 'Stock-in-hand');
  eq(stockG.items.reduce((s, i) => s + Number(i.value), 0).toFixed(2), Number(stockG.total).toFixed(2), 'Stock-in-hand = sum of item values');
  ok(bsD.groups.assets.some((g) => g.name === 'Sundry Debtors') && bsD.groups.liabilities.some((g) => g.name === 'Sundry Creditors'), 'Balance Sheet has Sundry Debtors / Creditors groups');
  const sumGroups = (k) => bsD.groups[k].reduce((s, g) => s + Number(g.total), 0);
  eq(sumGroups('assets').toFixed(2), Number(bsD.totals.assets).toFixed(2), 'asset groups add up to total assets');
  const exD = await must('GET', `/erp/reports/expenses?from=${today.slice(0, 8)}01&to=${today}`, kAcc);
  eq(exD.ledgers.reduce((s, l) => s + Number(l.total), 0).toFixed(2), Number(exD.total).toFixed(2), 'expense heads add up to total');
  ok(exD.ledgers.some((l) => l.ledger === 'Washing Labour') && exD.ledgers.some((l) => l.ledger === 'Commission Expense'), 'expense analysis lists direct and indirect heads');
  ok((await call('GET', '/erp/reports/profit-loss', kOp)).status === 403, 'operator cannot see Profit & Loss');

  // ---------------- dashboard ----------------
  console.log('\n13b. Dashboard numbers match the books');
  const dash = await must('GET', '/erp/dashboard?days=7', kAcc);
  const tbD = await must('GET', '/erp/reports/trial-balance', kAcc);
  const cashRow = tbD.rows.find((r) => r.ledger === 'Cash');
  eq(Number(dash.cash.balance).toFixed(2), (Number(cashRow.closingDr) - Number(cashRow.closingCr)).toFixed(2), 'dashboard cash = Cash ledger closing');
  const invToday = (await must('GET', `/erp/vouchers?type=SALES&from=${today}&to=${today}&status=POSTED`, kAcc)).reduce((s, v) => s + Number(v.totalAmount), 0);
  eq(Number(dash.sales.today).toFixed(2), invToday.toFixed(2), "dashboard today's sales = posted sales vouchers today");
  ok(dash.sales.trend.length === 7, '7-day trend has 7 points');
  const dashOp = await must('GET', '/erp/dashboard', kOp);
  ok(dashOp.sales === undefined && dashOp.cash === undefined && Array.isArray(dashOp.production), 'operator dashboard: production only, no money');

  // ---------------- cancellation ----------------
  console.log('\n14. Cancel vouchers (no hard delete; stock rolls back; order enforced)');
  const kItemsC0 = await must('GET', '/erp/items', kAcc);
  const podi0 = Number(byKey(kItemsC0, 'QUARRY_DUST').currentStock);
  const podiVal0 = Number(byKey(kItemsC0, 'QUARRY_DUST').stockValue);
  const p1 = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: podi.id, qty: 100, rate: 60 }] });
  const wb = await must('POST', '/erp/production/processing', kOp, { batchType: 'WASHING', inputItemId: podi.id, inputQty: 40 });
  ok((await call('POST', `/erp/vouchers/${p1.id}/cancel`, kOp, { reason: 'x' })).status === 403, 'operator cannot cancel');
  const early = await call('POST', `/erp/vouchers/${p1.id}/cancel`, kAcc, { reason: 'wrong rate' });
  ok(early.status === 400 && /later stock entry/.test(early.message), 'cancelling purchase before the later washing batch is blocked', early.message);
  ok((await call('POST', `/erp/vouchers/${p1.id}/cancel`, kAcc, { reason: '  ' })).status === 400, 'reason is required');
  await must('POST', `/erp/vouchers/${wb.voucher.id}/cancel`, kAcc, { reason: 'entered twice' });
  await must('POST', `/erp/vouchers/${p1.id}/cancel`, kAcc, { reason: 'wrong rate' });
  ok((await call('POST', `/erp/vouchers/${p1.id}/cancel`, kAcc, { reason: 'again' })).status === 400, 'cancelling twice is rejected');
  const kItemsC1 = await must('GET', '/erp/items', kAcc);
  eq(byKey(kItemsC1, 'QUARRY_DUST').currentStock, podi0, 'Quarry Dust stock back to before the purchase');
  eq(Number(byKey(kItemsC1, 'QUARRY_DUST').stockValue).toFixed(2), podiVal0.toFixed(2), 'Quarry Dust value back to before the purchase');
  const p1v = await must('GET', `/erp/vouchers/${p1.id}`, kAcc);
  ok(p1v.status === 'CANCELLED' && p1v.cancelReason === 'wrong rate', 'voucher kept on record as CANCELLED with reason');
  const supStmt = await must('GET', `/erp/reports/ledger/${supplier.id}`, kAcc);
  ok(!supStmt.lines.some((l) => l.voucherId === p1.id), 'cancelled voucher left out of ledger statement');
  const regs = await must('GET', `/erp/reports/yield?type=WASHING&from=${today}&to=${today}`, kAcc);
  ok(!regs.daily.some((b) => b.batchNumber === wb.batchNumber), 'cancelled batch left out of yield report');

  // cancel a sale: stock and COGS come back
  const kItemsS0 = await must('GET', '/erp/items', kAcc);
  const ms0 = byKey(kItemsS0, 'MSAND');
  const sale2 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: customer.id, lines: [{ itemId: msand.id, qty: 10, baseRate: 150 }] });
  const sale2v = (await must('GET', '/erp/vouchers?type=SALES', kAcc)).find((v) => v.salesInvoice?.id === sale2.id);
  await must('POST', `/erp/vouchers/${sale2v.id}/cancel`, kAcc, { reason: 'customer returned' });
  const ms1 = byKey(await must('GET', '/erp/items', kAcc), 'MSAND');
  eq(ms1.currentStock, ms0.currentStock, 'M-Sand stock restored after sale cancel');
  eq(Number(ms1.stockValue).toFixed(2), Number(ms0.stockValue).toFixed(2), 'M-Sand value restored after sale cancel');
  const inv2 = await must('GET', `/erp/sales-invoices/${sale2.id}`, kAcc);
  ok(inv2.status === 'CANCELLED', 'invoice shows CANCELLED');
  const tbC = await must('GET', '/erp/reports/trial-balance', kAcc);
  ok(tbC.balanced, 'trial balance still balanced after cancellations');
  const itemsC = await must('GET', '/erp/items', kAcc);
  for (const [ledgerName, cat] of [['Finished Goods Stock', 'FINISHED_GOOD'], ['Raw Material Inventory', 'RAW_MATERIAL']]) {
    const led = tbC.rows.find((r) => r.ledger === ledgerName);
    const ledVal = led ? Number(led.closingDr) - Number(led.closingCr) : 0;
    const itemVal = itemsC.filter((i) => i.category === cat).reduce((s, i) => s + Number(i.stockValue), 0);
    eq(ledVal.toFixed(2), itemVal.toFixed(2), `${ledgerName} ledger = item valuation after cancels`);
  }

  // ---------------- settings ----------------
  console.log('\n15. Editable production defaults');
  const kCfg = await must('GET', '/erp/production/config', kAcc);
  const bad = await call('PATCH', '/erp/production/config', kAcc, { defaults: { washing: { wastagePct: 20, outputs: [{ itemCode: 'MSAND', splitPct: 60 }, { itemCode: 'CLAY_SAND', splitPct: 30 }] } } });
  ok(bad.status === 400 && /100%/.test(bad.message), 'splits not totalling 100% rejected');
  ok((await call('PATCH', '/erp/production/config', kOp, { defaults: {} })).status === 403, 'operator cannot change defaults');
  await must('PATCH', '/erp/production/config', kAcc, { defaults: { washing: { inputItemCode: 'QUARRY_DUST', wastagePct: 20, outputs: [{ itemCode: 'MSAND', splitPct: 60 }, { itemCode: 'CLAY_SAND', splitPct: 40 }] } } });
  await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: podi.id, qty: 100, rate: 50 }] });
  const pv2 = await must('POST', '/erp/production/processing/preview', kOp, { batchType: 'WASHING', inputItemId: podi.id, inputQty: 100 });
  eq(pv2.wastageQty, 20, 'new default wastage 20% used');
  eq(pv2.outputs.find((o) => o.itemId === msand.id).qty, 48, 'new default split 60% of 80');
  await must('PATCH', '/erp/production/config', kAcc, { defaults: kCfg.defaults }); // restore

  // ---------------- users ----------------
  console.log('\n16. Users, deactivation and password change');
  const kAdmin = await login('kohinoor.manager');
  const uname = `op.${RUN}`;
  ok((await call('POST', '/erp/users', kAcc, { username: uname, fullName: 'X', email: `${uname}@erp.local`, password: 'Password123', role: 'OPERATOR' })).status === 403, 'accountant cannot add users');
  const nu = await must('POST', '/erp/users', kAdmin, { username: uname, fullName: 'New Operator', email: `${uname}@erp.local`, password: 'Password123', role: 'OPERATOR' });
  ok((await call('POST', '/erp/users', kAdmin, { username: `x.${RUN}`, fullName: 'X', email: `x.${RUN}@erp.local`, password: 'Password123', role: 'SUPER_ADMIN' })).status === 400, 'company admin cannot create a super admin');
  const nuTok = (await must('POST', '/erp/auth/login', null, { username: uname, password: 'Password123' })).accessToken;
  ok((await call('GET', '/erp/production/config', nuTok)).status === 200, 'new operator can work');
  await must('PATCH', `/erp/users/${nu.id}`, kAdmin, { isActive: false });
  ok((await call('GET', '/erp/production/config', nuTok)).status === 401, 'deactivated user is cut off immediately (existing token)');
  const bitaUsers = await must('GET', '/erp/users', bAcc === undefined ? saB : await login('bita.manager'));
  ok((await call('PATCH', `/erp/users/${bitaUsers[0].id}`, kAdmin, { fullName: 'hijack' })).status === 404, "Kohinoor admin cannot edit Bita's users");
  const me2 = await must('GET', '/erp/auth/me', kAdmin);
  ok((await call('PATCH', `/erp/users/${me2.user.id}`, kAdmin, { isActive: false })).status === 403, 'cannot deactivate yourself');
  await must('PATCH', `/erp/users/${nu.id}`, kAdmin, { isActive: true, password: 'Changed456!' });
  const tok2 = (await must('POST', '/erp/auth/login', null, { username: uname, password: 'Changed456!' })).accessToken;
  ok((await call('POST', '/erp/auth/change-password', tok2, { currentPassword: 'wrong', newPassword: 'Another789!' })).status === 401, 'change password needs the current one');
  await must('POST', '/erp/auth/change-password', tok2, { currentPassword: 'Changed456!', newPassword: 'Another789!' });
  ok((await call('POST', '/erp/auth/login', null, { username: uname, password: 'Another789!' })).status === 201, 'login with the new password');

  // ---------------- Quarry Dust by the Load, item rates ----------------
  console.log('\n17. Quarry Dust bought by the Load, sale rate');
  const podiNow = (await must('GET', '/erp/items', kAcc)).find((i) => i.code === 'QUARRY_DUST');
  ok(podiNow.altUnit === 'Load' && Number(podiNow.altFactor) === 100, 'Quarry Dust: 1 Load = 100 CFT by default');
  const stockBefore = Number(podiNow.currentStock);
  const loadPv = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: podi.id, qty: 3, rate: 5000, inAltUnit: true }] }); // ₹50 per CFT, same as the other Quarry Dust buys
  eq(loadPv.totalAmount, 15000, '3 Load × ₹5,000');
  const podiAfter = (await must('GET', '/erp/items', kAcc)).find((i) => i.code === 'QUARRY_DUST');
  eq(Number(podiAfter.currentStock) - stockBefore, 300, 'stock up by 300 CFT');
  const perLine = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: podi.id, qty: 1, rate: 5500, inAltUnit: true, altFactor: 110 }] });
  eq(perLine.totalAmount, 5500, 'a 110 CFT truck: amount stays 1 × ₹5,500');
  ok((await call('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: msand.id, qty: 1, rate: 10, inAltUnit: true }] })).status === 400, 'Load not allowed for an item without a second unit');
  ok((await call('PATCH', `/erp/items/${msand.id}`, kOp, { saleRate: 900 })).status === 403, 'operator cannot change rates');
  await must('PATCH', `/erp/items/${msand.id}`, kAcc, { saleRate: 900 });
  eq((await must('GET', '/erp/items', kAcc)).find((i) => i.id === msand.id).saleRate, 900, 'sale rate saved');
  ok((await call('PATCH', `/erp/items/${msand.id}`, kAcc, { altUnit: 'Load' })).status === 400, 'second unit needs a factor');
  const pReg = await must('GET', '/erp/purchases', kAcc);
  ok(pReg.some((p) => p.id === loadPv.id && Number(p.lines[0].qty) === 300 && p.supplier === supplier.name), 'purchase bill list shows supplier and 300 CFT');

  // ---------------- employees / vehicles / machineries ----------------
  console.log('\n18. Employees, vehicles, machineries with own ledgers');
  const bMgr = await login('bita.manager');
  const machines = (await must('GET', '/erp/members?kind=MACHINERY', bMgr)).rows;
  ok(['Primary Crusher', 'Secondary Crusher', 'Tertiary Crusher (VSI)'].every((n) => machines.some((m) => m.name === n && m.ledgerId)), 'Bita has the 3 crushers, each with a ledger');
  const bLedgers = await must('GET', '/erp/ledgers', bMgr);
  const bCash = bLedgers.find((l) => l.systemKey === 'CASH');
  const primary = machines.find((m) => m.name === 'Primary Crusher');
  const mBefore = Number(primary.periodDebit);
  await must('POST', '/erp/vouchers', bMgr, { voucherType: 'PAYMENT', division: 'PLANT', narration: 'Jaw plate', entries: [{ ledgerId: primary.ledgerId, debit: 12000 }, { ledgerId: bCash.id, credit: 12000 }] });
  const m2 = (await must('GET', '/erp/members?kind=MACHINERY', bMgr)).rows.find((m) => m.id === primary.id);
  eq(Number(m2.periodDebit) - mBefore, 12000, 'Primary Crusher maintenance this month');
  const reg = `KL07T${RUN}`.toUpperCase();
  const veh = await must('POST', '/erp/members', bMgr, { kind: 'VEHICLE', name: `Tipper ${RUN}`, code: reg, type: 'Tipper' });
  ok((await call('POST', '/erp/members', bMgr, { kind: 'VEHICLE', name: 'No reg' })).status === 400, 'vehicle needs a registration number');
  ok((await call('POST', '/erp/members', await login('bita.operator'), { kind: 'EMPLOYEE', name: 'X' })).status === 403, 'operator cannot add members');
  await must('POST', '/erp/vouchers', bMgr, { voucherType: 'PAYMENT', entries: [{ ledgerId: veh.ledgerId, debit: 3500 }, { ledgerId: bCash.id, credit: 3500 }], narration: 'Diesel' });
  const vRow = (await must('GET', '/erp/members?kind=VEHICLE', bMgr)).rows.find((m) => m.id === veh.id);
  eq(vRow.periodDebit, 3500, 'vehicle diesel shows on the vehicle');
  const vLed = (await must('GET', '/erp/ledgers', bMgr)).find((l) => l.id === veh.ledgerId);
  ok(vLed.defaultDivision === 'VEHICLE', 'vehicle ledger tagged to VEHICLE division');
  const emp = await must('POST', '/erp/members', bMgr, { kind: 'EMPLOYEE', name: `Vishnu ${RUN}`, type: 'Driver', division: 'VEHICLE' });
  const salaries = bLedgers.find((l) => l.systemKey === 'SALARIES');
  await must('POST', '/erp/vouchers', bMgr, { voucherType: 'JOURNAL', entries: [{ ledgerId: salaries.id, debit: 18000 }, { ledgerId: emp.ledgerId, credit: 18000 }], narration: 'Salary' });
  await must('POST', '/erp/vouchers', bMgr, { voucherType: 'PAYMENT', entries: [{ ledgerId: emp.ledgerId, debit: 10000 }, { ledgerId: bCash.id, credit: 10000 }], narration: 'Part salary' });
  const eRow = (await must('GET', '/erp/members?kind=EMPLOYEE', bMgr)).rows.find((m) => m.id === emp.id);
  eq(eRow.closing, -8000, 'employee: ₹8,000 salary still due (Cr)');
  await must('PATCH', `/erp/members/${veh.id}`, bMgr, { isActive: false });
  ok((await must('GET', '/erp/ledgers', bMgr)).find((l) => l.id === veh.ledgerId).isActive === false, 'deactivating a vehicle deactivates its ledger');
  ok((await must('GET', '/erp/members?kind=VEHICLE', kAcc)).rows.every((m) => m.id !== veh.id), "Kohinoor cannot see Bita's vehicles");

  // ---------------- classic screens' data ----------------
  console.log('\n19. Registers and balances');
  const bal = await must('GET', '/erp/reports/balances?nature=CASH,BANK', bMgr);
  ok(bal.rows.length >= 2 && bal.rows.every((r) => ['CASH', 'BANK'].includes(r.nature)), 'cash / bank balances only');
  const tbB = await must('GET', '/erp/reports/trial-balance', bMgr);
  const allBal = await must('GET', '/erp/reports/balances', bMgr);
  eq(allBal.rows.reduce((s, r) => s + Number(r.closing), 0).toFixed(2), (Number(tbB.totals.closingDr) - Number(tbB.totals.closingCr)).toFixed(2), 'balances list agrees with the trial balance');
  ok((await call('GET', '/erp/reports/balances', kOp)).status === 403, 'operator cannot see balances');
  const sReg = await must('GET', '/erp/sales-invoices', kAcc);
  ok(Array.isArray(sReg) && sReg.length > 0 && sReg.every((s) => s.customer && s.invoiceNumber), 'sale bill list has customer and number');
  const acts = await must('GET', '/erp/vouchers?take=5', bMgr);
  ok(acts.length <= 5 && acts.every((v) => v.createdBy && v.createdBy.fullName), 'activity list shows who entered each voucher');

  console.log(failures ? `\n✖ ${failures} check(s) failed` : '\n✔ all ERP checks passed');
  process.exitCode = failures ? 1 : 0;
})().catch((e) => {
  console.error('\n✖ aborted:', e.message);
  process.exitCode = 1;
});
