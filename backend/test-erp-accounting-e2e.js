/**
 * Accounting system end-to-end checks (bill-wise, notes, stock adjustment, GST, cost centres, bank reconciliation,
 * idempotency, warnings, audit, production cost mode, financial years / lock / year close, reports, permissions).
 *   node test-erp-accounting-e2e.js     (needs ERP_SEED_PASSWORD; API_URL defaults to http://localhost:4000/api)
 * Run on a freshly seeded TEST database only (after test-erp-e2e.js is fine). It creates financial years and closes
 * one, so never point it at real data.
 */
const API = process.env.API_URL || 'http://localhost:4000/api';
const PASSWORD = process.env.ERP_SEED_PASSWORD;
const RUN = Date.now().toString(36);

let failures = 0;
const ok = (cond, msg, extra) => {
  if (cond) console.log('  ✔', msg);
  else {
    failures++;
    console.log('  ✖', msg, extra !== undefined ? JSON.stringify(extra) : '');
  }
};
const eq = (a, b, msg) => ok(Number(Number(a).toFixed(2)) === Number(Number(b).toFixed(2)), `${msg} (${Number(a)} = ${Number(b)})`, { got: a, want: b });

async function call(method, path, token, body, headers = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json.data, message: json.message, errors: json.errors };
}
const must = async (...args) => {
  const r = await call(...args);
  if (r.status >= 300) throw new Error(`${args[0]} ${args[1]} → ${r.status} ${JSON.stringify(r.message)}`);
  return r.data;
};
const login = async (username) => (await must('POST', '/erp/auth/login', null, { username, password: PASSWORD })).accessToken;
const byKey = (list, key) => list.find((x) => x.systemKey === key || x.code === key);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const shift = (iso, n) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

(async () => {
  if (!PASSWORD) throw new Error('Set ERP_SEED_PASSWORD');
  const kMgr = await login('kohinoor.manager'); // COMPANY_ADMIN
  const kAcc = await login('kohinoor.accounts'); // ACCOUNTANT
  const kOp = await login('kohinoor.operator'); // OPERATOR
  const bMgr = await login('bita.manager');

  console.log('\nA. Chart of accounts: groups and system ledgers');
  const groups = await must('GET', '/erp/ledger-groups', kAcc);
  for (const g of ['SUNDRY_DEBTORS', 'SUNDRY_CREDITORS', 'BANK_ACCOUNTS', 'CASH_IN_HAND', 'DUTIES_TAXES', 'RESERVES_SURPLUS']) ok(groups.some((x) => x.systemKey === g), `group ${g} exists`);
  let L = await must('GET', '/erp/ledgers', kAcc);
  for (const k of ['RESERVES', 'STOCK_ADJUSTMENT', 'PURCHASE_DIFFERENCE', 'PRODUCTION_PAYABLE', 'OUTPUT_CGST', 'INPUT_IGST']) ok(!!byKey(L, k), `system ledger ${k} exists`);
  ok(L.every((l) => l.groupId), 'every ledger sits in a group');
  const debtors = groups.find((g) => g.systemKey === 'SUNDRY_DEBTORS');
  const myGroup = await must('POST', '/erp/ledger-groups', kAcc, { name: `Builders ${RUN}`, parentId: debtors.id });
  ok(myGroup.primary === 'ASSET', 'custom group inherits ASSET from Sundry Debtors');
  ok((await call('POST', '/erp/ledgers', kAcc, { name: `Wrong ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER', groupId: myGroup.id })).status === 400, 'ledger under a group of another primary is refused');
  const tb0 = await must('GET', '/erp/reports/trial-balance', kAcc);
  ok(Array.isArray(tb0.groups) && tb0.rows.every((r) => 'groupName' in r), 'trial balance has group rollup');

  const cash = byKey(L, 'CASH');
  const bank = byKey(L, 'BANK');
  const items = await must('GET', '/erp/items', kAcc);
  const dust = byKey(items, 'QUARRY_DUST');
  const msand = byKey(items, 'MSAND');

  console.log('\nB. Stock for the scenario (purchase on credit, washing) + idempotency');
  const supplier = await must('POST', '/erp/ledgers', kAcc, { name: `Dust Co ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER', creditDays: 15, gstin: '32ABCDE1234F1Z5', stateCode: '32' });
  ok(supplier.billWise === true, 'new supplier is bill-wise by default');
  const purBody = { partyLedgerId: supplier.id, supplierInvoiceNo: `DC-${RUN}`, lines: [{ itemId: dust.id, qty: 1000, rate: 50 }] };
  const key = `test-${RUN}-pur`;
  const p1 = await must('POST', '/erp/purchases', kAcc, purBody, { 'Idempotency-Key': key });
  const p2 = await must('POST', '/erp/purchases', kAcc, purBody, { 'Idempotency-Key': key });
  ok(p1.id === p2.id, 'same Idempotency-Key returns the same purchase (no double entry)');
  const p3 = await call('POST', '/erp/purchases', kAcc, { ...purBody, lines: [{ itemId: dust.id, qty: 1, rate: 50 }] }, { 'Idempotency-Key': key });
  ok(p3.status === 409, 'same key with a different body → 409', p3.status);
  const supBills = await must('GET', `/erp/bills/open?ledgerId=${supplier.id}`, kAcc);
  ok(supBills.bills.length === 1 && Number(supBills.bills[0].outstanding) === 50000 && supBills.bills[0].side === 'CR', 'purchase raised one payable bill of 50,000');
  eq(supBills.bills[0].dueDate === shift(today, 15) ? 1 : 0, 1, 'payable bill due after the supplier credit days');
  const wb = await must('POST', '/erp/production/processing', kMgr, { batchType: 'WASHING', inputItemId: dust.id, inputQty: 1000 });
  ok(Number(wb.outputQty) === 750, 'washing 1000 → 750 output (formula unchanged)');

  console.log('\nC. Bill-wise receivables: invoices, partial receipt, over-allocation, cancel');
  const cust = await must('POST', '/erp/ledgers', kAcc, { name: `Builder ${RUN}`, group: 'ASSET', nature: 'CUSTOMER', groupId: myGroup.id, creditDays: 30, stateCode: '32' });
  const inv1 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: cust.id, lines: [{ itemId: msand.id, qty: 100, baseRate: 250 }] });
  const inv2 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: cust.id, lines: [{ itemId: msand.id, qty: 200, baseRate: 250 }] });
  let open = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kAcc);
  ok(open.bills.length === 2 && open.bills.map((b) => Number(b.outstanding)).join() === '25000,50000', 'two open bills 25,000 + 50,000');
  const [b1, b2] = open.bills;
  ok(b1.refNo === inv1.invoiceNumber && b1.dueDate === shift(today, 30), 'bill = invoice number, due in 30 days');
  const rc = await must('POST', '/erp/vouchers', kAcc, {
    voucherType: 'RECEIPT',
    entries: [{ ledgerId: cash.id, debit: 60000 }, { ledgerId: cust.id, credit: 60000 }],
    allocations: [{ ledgerId: cust.id, billRefId: b1.id, amount: 25000 }, { ledgerId: cust.id, billRefId: b2.id, amount: 35000 }],
  });
  open = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kAcc);
  ok(open.bills.length === 1 && open.bills[0].id === b2.id && Number(open.bills[0].outstanding) === 15000, 'receipt 60,000: first bill settled, 15,000 left on the second');
  const over = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 20000 }, { ledgerId: cust.id, credit: 20000 }], allocations: [{ ledgerId: cust.id, billRefId: b2.id, amount: 16000 }] });
  ok(over.status === 400 && /only 15000.00/.test(over.message), 'over-allocating a bill → 400', over.message);
  const moreThanReceipt = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 1000 }, { ledgerId: cust.id, credit: 1000 }], allocations: [{ ledgerId: cust.id, billRefId: b2.id, amount: 2000 }] });
  ok(moreThanReceipt.status === 400, 'allocating more than the receipt → 400');
  const wrongSide = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'JOURNAL', entries: [{ ledgerId: cust.id, debit: 100 }, { ledgerId: cash.id, credit: 100 }], allocations: [{ ledgerId: cust.id, billRefId: b2.id, amount: 100 }] });
  ok(wrongSide.status === 400, 'a debit to the customer cannot settle a receivable → 400');
  const inv1v = (await must('GET', '/erp/vouchers?type=SALES&take=50', kAcc)).find((v) => v.salesInvoice?.id === inv1.id);
  const blocked = await call('POST', `/erp/vouchers/${inv1v.id}/cancel`, kAcc, { reason: 'test' });
  ok(blocked.status === 400 && /already settled/.test(blocked.message), 'cancelling a settled invoice is refused (cancel the receipt first)', blocked.message);
  let os = await must('GET', '/erp/reports/outstanding?side=DR', kAcc);
  let mine = os.parties.find((p) => p.ledgerId === cust.id);
  ok(mine && Number(mine.outstanding) === 15000 && Number(mine.onAccount) === 0 && Number(mine.balance) === 15000, 'outstanding: 15,000 open, nothing on account');
  eq(mine.buckets['0-30'], 15000, 'ageing: 15,000 in 0-30 days');
  await must('POST', `/erp/vouchers/${rc.id}/cancel`, kAcc, { reason: 'bounced' });
  open = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kAcc);
  eq(open.bills.reduce((s, b) => s + Number(b.outstanding), 0), 75000, 'cancelled receipt re-opens both bills');
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 5000 }, { ledgerId: cust.id, credit: 5000 }], narration: 'advance, no bill' });
  os = await must('GET', '/erp/reports/outstanding?side=DR', kAcc);
  mine = os.parties.find((p) => p.ledgerId === cust.id);
  ok(Number(mine.outstanding) === 75000 && Number(mine.onAccount) === -5000 && Number(mine.balance) === 70000, 'unmatched receipt shows On Account; bills + on account = balance');
  // concurrency: two receipts take the last 15,000 of bill 2 at the same time
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 60000 }, { ledgerId: cust.id, credit: 60000 }], allocations: [{ ledgerId: cust.id, billRefId: b1.id, amount: 25000 }, { ledgerId: cust.id, billRefId: b2.id, amount: 35000 }] });
  const race = await Promise.all(
    [1, 2].map(() => call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 15000 }, { ledgerId: cust.id, credit: 15000 }], allocations: [{ ledgerId: cust.id, billRefId: b2.id, amount: 15000 }] })),
  );
  ok(race.filter((r) => r.status < 300).length === 1 && race.filter((r) => r.status === 400).length === 1, 'two parallel receipts for the last 15,000: exactly one succeeds', race.map((r) => r.status));

  console.log('\nD. Credit note (sales return) and debit note (purchase return)');
  const invInternal = await must('GET', `/erp/sales-invoices/${inv2.id}?internal=true`, kAcc);
  const unitCost = Number(invInternal.lines[0].costValue) / 200;
  const ms0 = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === msand.id);
  const cust2 = await must('POST', '/erp/ledgers', kAcc, { name: `Return Cust ${RUN}`, group: 'ASSET', nature: 'CUSTOMER' });
  const inv3 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: cust2.id, lines: [{ itemId: msand.id, qty: 100, baseRate: 250 }] });
  const inv3i = await must('GET', `/erp/sales-invoices/${inv3.id}?internal=true`, kAcc);
  const bill3 = (await must('GET', `/erp/bills/open?ledgerId=${cust2.id}`, kAcc)).bills[0];
  const cn = await must('POST', '/erp/credit-notes', kAcc, { partyLedgerId: cust2.id, againstInvoiceId: inv3.id, againstBillRefId: bill3.id, againstRef: inv3.invoiceNumber, reason: 'wet sand returned', lines: [{ itemId: msand.id, qty: 50, rate: 250 }] });
  eq(cn.totalAmount, 12500, 'credit note 50 CFT × 250 = 12,500');
  const cnCost = Number(inv3i.lines[0].costValue) / 100 * 50;
  ok(cn.voucher.entries.some((e) => e.ledger.name === 'Sales' && Number(e.debitAmount) === 12500), 'Dr Sales 12,500');
  ok(cn.voucher.entries.some((e) => e.ledger.name === 'Cost of Goods Sold' && Math.abs(Number(e.creditAmount) - cnCost) < 0.02), 'COGS reversed at the invoice cost');
  const ms1 = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === msand.id);
  eq(Number(ms1.currentStock) - Number(ms0.currentStock), -100 + 50, 'M-Sand stock: −100 sold, +50 returned');
  eq((await must('GET', `/erp/bills/open?ledgerId=${cust2.id}`, kAcc)).bills[0].outstanding, 12500, 'credit note settled half the bill');
  ok((await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: cust2.id, againstInvoiceId: inv3.id, reason: 'x', lines: [{ itemId: msand.id, qty: 101, rate: 1 }] })).status === 400, 'cannot return more than was billed');
  const cn2 = await must('POST', '/erp/credit-notes', kAcc, { partyLedgerId: cust2.id, withGoods: false, amount: 1000, reason: 'rate difference' });
  ok(cn2.withGoods === false && cn2.voucher.entries.length === 2, 'amount-only credit note: Dr Sales / Cr customer');
  // buy more dust and return 200 CFT of it
  await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, supplierInvoiceNo: `DC2-${RUN}`, lines: [{ itemId: dust.id, qty: 400, rate: 50 }] });
  const sb2 = (await must('GET', `/erp/bills/open?ledgerId=${supplier.id}`, kAcc)).bills.find((b) => b.refNo === `DC2-${RUN}`);
  const dustMid = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === dust.id);
  const dn2 = await must('POST', '/erp/debit-notes', kAcc, { partyLedgerId: supplier.id, againstBillRefId: sb2.id, reason: 'returned 2 loads', lines: [{ itemId: dust.id, qty: 200, rate: 50 }] });
  const dustAfter = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === dust.id);
  eq(Number(dustMid.currentStock) - Number(dustAfter.currentStock), 200, 'debit note: Quarry Dust stock −200 CFT');
  eq((await must('GET', `/erp/bills/open?ledgerId=${supplier.id}`, kAcc)).bills.find((b) => b.id === sb2.id).outstanding, 10000, 'supplier bill 20,000 reduced by the 10,000 debit note');
  void unitCost;
  const notes = await must('GET', '/erp/notes', kAcc);
  ok(notes.some((n) => n.id === cn.id) && notes.some((n) => n.id === dn2.id), 'credit / debit note register lists both');

  console.log('\nE. Stock adjustment (physical count)');
  const ms2 = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === msand.id);
  const counted = Number(ms2.currentStock) - 20;
  const adj = await must('POST', '/erp/stock-adjustments', kAcc, { reason: 'month-end count', lines: [{ itemId: msand.id, countedQty: counted }] });
  const ms3 = (await must('GET', '/erp/items', kAcc)).find((i) => i.id === msand.id);
  eq(ms3.currentStock, counted, 'stock equals the counted quantity');
  ok(adj.entries.some((e) => e.ledger.name === 'Stock Shortage / Excess' && Math.abs(Number(e.debitAmount) - 20 * Number(ms2.avgCost)) < 0.02), 'Dr Stock Shortage = 20 × average cost');
  ok((await call('POST', '/erp/stock-adjustments', kAcc, { reason: 'same', lines: [{ itemId: msand.id, countedQty: counted }] })).status === 400, 'count equal to book → nothing to adjust (400)');

  console.log('\nF. Warnings (negative cash, duplicate supplier bill) need confirmation');
  await must('PATCH', '/erp/accounting/settings', kMgr, { warnings: { negativeCash: true, duplicateSupplierBill: true } });
  const cashBal = (await must('GET', '/erp/reports/balances?nature=CASH', kAcc)).rows.find((r) => r.ledgerId === cash.id || r.id === cash.id);
  const big = Math.round(Math.max(0, Number(cashBal.closing)) + 1000);
  const rent = byKey(L, 'OFFICE_RENT');
  const neg = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: rent.id, debit: big }, { ledgerId: cash.id, credit: big }] });
  ok(neg.status === 409 && neg.errors?.warnings?.length === 1 && /negative/.test(neg.errors.warnings[0]), 'payment beyond cash → 409 with a warning', neg);
  const negOk = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', confirmWarnings: true, entries: [{ ledgerId: rent.id, debit: big }, { ledgerId: cash.id, credit: big }] });
  ok(negOk.status === 201 || negOk.status === 200, 'confirmed → saved');
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: big }, { ledgerId: byKey(L, 'CAPITAL').id, credit: big }], narration: 'top up' });
  const dup = await call('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, supplierInvoiceNo: `DC2-${RUN}`, lines: [{ itemId: dust.id, qty: 10, rate: 50 }] });
  ok(dup.status === 409 && /already entered/.test(dup.errors?.warnings?.[0] ?? ''), 'same supplier bill number twice → warning', dup.errors);
  await must('PATCH', '/erp/accounting/settings', kMgr, { warnings: { negativeCash: false, duplicateSupplierBill: false } });

  console.log('\nG. GST (off by default; intra-state CGST+SGST, inter-state IGST, returns reverse)');
  ok((await call('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: dust.id, qty: 1, rate: 50, gstRate: 5 }] })).status === 400, 'GST rate refused while GST is off');
  ok((await call('PATCH', '/erp/accounting/settings', kMgr, { gst: { enabled: true, stateCode: null } })).status === 400, 'GST cannot be turned on without the state code');
  ok((await call('PATCH', '/erp/accounting/settings', kAcc, { gst: { enabled: true, stateCode: '32' } })).status === 403, 'accountant cannot change accounting settings');
  await must('PATCH', '/erp/accounting/settings', kMgr, { gst: { enabled: true, stateCode: '32' } });
  await must('PATCH', `/erp/items/${msand.id}`, kAcc, { gstRate: '5', hsnCode: '2505' });
  const gst0 = await must('GET', '/erp/reports/gst', kAcc);
  const local = await must('POST', '/erp/ledgers', kAcc, { name: `Local GST ${RUN}`, group: 'ASSET', nature: 'CUSTOMER', stateCode: '32', gstin: '32AAAAA0000A1Z5' });
  const tn = await must('POST', '/erp/ledgers', kAcc, { name: `TN Buyer ${RUN}`, group: 'ASSET', nature: 'CUSTOMER', stateCode: '33' });
  const gi1 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: local.id, lines: [{ itemId: msand.id, qty: 168, baseRate: 250 }] });
  eq(gi1.taxAmount, 2100, 'intra-state 5% on 42,000 = 2,100');
  ok(gi1.taxes.length === 2 && gi1.taxes.every((t) => Number(t.amount) === 1050), 'CGST 1,050 + SGST 1,050');
  eq(gi1.totalAmount, 44100, 'invoice total 44,100');
  eq((await must('GET', `/erp/bills/open?ledgerId=${local.id}`, kAcc)).bills[0].amount, 44100, 'bill includes GST');
  const gi2 = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: tn.id, lines: [{ itemId: msand.id, qty: 168, baseRate: 250 }] });
  ok(gi2.taxes.length === 1 && gi2.taxes[0].kind === 'IGST' && Number(gi2.taxes[0].amount) === 2100, 'inter-state → IGST 2,100');
  await must('PATCH', `/erp/items/${dust.id}`, kAcc, { gstRate: '5' });
  const gp = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: supplier.id, lines: [{ itemId: dust.id, qty: 100, rate: 50 }] });
  ok(gp.entries.some((e) => e.ledger.name === 'Input CGST' && Number(e.debitAmount) === 125), 'purchase: Input CGST 125 on 5,000');
  eq(gp.totalAmount, 5250, 'supplier credited 5,250');
  const gcn = await must('POST', '/erp/credit-notes', kAcc, { partyLedgerId: local.id, againstInvoiceId: gi1.id, reason: 'return', lines: [{ itemId: msand.id, qty: 8, rate: 250 }] });
  eq(gcn.taxAmount, 100, 'credit note reverses 5% GST on 2,000');
  const gst1 = await must('GET', '/erp/reports/gst', kAcc);
  eq(Number(gst1.output.total) - Number(gst0.output.total), 2100 + 2100 - 100, 'GST report: output tax this run');
  eq(Number(gst1.input.total) - Number(gst0.input.total), 250, 'GST report: input tax credit this run');
  ok(gst1.b2b.some((b) => b.invoiceNumber === gi1.invoiceNumber && b.gstin) && gst1.hsn.some((h) => h.hsnCode === '2505'), 'B2B list and HSN summary');
  await must('PATCH', `/erp/items/${msand.id}`, kAcc, { gstRate: null });
  await must('PATCH', `/erp/items/${dust.id}`, kAcc, { gstRate: null });
  await must('PATCH', '/erp/accounting/settings', kMgr, { gst: { enabled: false, stateCode: null } });

  console.log('\nH. Production cost (R1): ACCRUE mode and the booked-cost check');
  const labour = byKey(L, 'WASHING_LABOUR');
  await must('PATCH', '/erp/accounting/settings', kMgr, { productionCostMode: 'ACCRUE' });
  const before = await must('GET', '/erp/reports/production-cost', kAcc);
  const acc = await must('POST', '/erp/production/processing', kMgr, { batchType: 'WASHING', inputItemId: dust.id, inputQty: 100, directCosts: [{ ledgerId: labour.id, amount: 8000 }] });
  const accV = await must('GET', `/erp/vouchers/${acc.voucherId}`, kAcc);
  ok(accV.entries.some((e) => e.ledger.name === 'Production Expenses Payable' && Number(e.creditAmount) === 8000), 'ACCRUE: Cr Production Expenses Payable 8,000');
  ok(!accV.entries.some((e) => e.ledgerId === labour.id), 'ACCRUE: Washing Labour ledger not touched');
  const mid = await must('GET', '/erp/reports/production-cost', kAcc);
  eq(Number(mid.productionPayable.outstanding) - Number(before.productionPayable.outstanding), 8000, 'payable to contractor shows 8,000');
  const payable = byKey(L, 'PRODUCTION_PAYABLE');
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: payable.id, debit: 8000 }, { ledgerId: cash.id, credit: 8000 }], narration: 'Washing contractor' });
  eq((await must('GET', '/erp/reports/production-cost', kAcc)).productionPayable.outstanding, before.productionPayable.outstanding, 'payment clears it');
  await must('PATCH', '/erp/accounting/settings', kMgr, { productionCostMode: 'ABSORB', warnings: { productionCost: true } });
  const labourBal = (await must('GET', '/erp/reports/balances', kAcc)).rows.find((r) => (r.ledgerId ?? r.id) === labour.id);
  const tooMuch = Math.round(Math.max(0, Number(labourBal?.closing ?? 0)) + 3000);
  const warnBatch = await call('POST', '/erp/production/processing', kMgr, { batchType: 'WASHING', inputItemId: dust.id, inputQty: 10, directCosts: [{ ledgerId: labour.id, amount: tooMuch }] });
  ok(warnBatch.status === 409 && /only/.test(warnBatch.errors?.warnings?.[0] ?? ''), 'ABSORB + check: batch absorbing more than booked → warning', warnBatch.errors);
  const conf = await call('POST', '/erp/production/processing', kMgr, { batchType: 'WASHING', inputItemId: dust.id, inputQty: 10, directCosts: [{ ledgerId: labour.id, amount: tooMuch }], confirmWarnings: true });
  ok(conf.status < 300, 'confirmed batch posts');
  // the contractor's bill arrives later: booking it brings Washing Labour back to zero
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', division: 'PLANT', entries: [{ ledgerId: labour.id, debit: tooMuch - Math.max(0, Number(labourBal?.closing ?? 0)) }, { ledgerId: cash.id, credit: tooMuch - Math.max(0, Number(labourBal?.closing ?? 0)) }], narration: 'Washing labour bill' });
  await must('PATCH', '/erp/accounting/settings', kMgr, { warnings: { productionCost: false } });
  const pc = await must('GET', '/erp/reports/production-cost', kAcc);
  ok(pc.rows.some((r) => r.ledgerId === labour.id && Number(r.absorbed) > 0), 'absorbed vs incurred report lists Washing Labour');

  console.log('\nI. Cost centres: vehicle income and running cost');
  const reg = `KL07Z${RUN}`.toUpperCase();
  const veh = await must('POST', '/erp/members', kAcc, { kind: 'VEHICLE', name: `Tipper ${RUN}`, code: reg });
  const ccs = await must('GET', '/erp/cost-centres', kAcc);
  const vcc = ccs.find((c) => c.member?.id === veh.id);
  ok(vcc && vcc.kind === 'VEHICLE', 'new vehicle gets a cost centre');
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: veh.ledgerId, debit: 1500 }, { ledgerId: cash.id, credit: 1500 }], narration: 'Diesel' });
  await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: cust2.id, vehicleNo: reg.slice(0, 4) + ' ' + reg.slice(4), lines: [{ itemId: msand.id, qty: 10, baseRate: 250, transportRate: 30 }] });
  const ccr = await must('GET', '/erp/reports/cost-centres', kAcc);
  const vrow = ccr.centres.find((c) => c.id === vcc.id);
  ok(vrow && Number(vrow.totalIncome) === 300 && Number(vrow.totalExpense) === 1500 && Number(vrow.net) === -1200, 'vehicle P&L: transport income 300, diesel 1,500', vrow);
  ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: rent.id, debit: 1, costCentreId: 'nope' }, { ledgerId: cash.id, credit: 1 }] })).status === 400, 'unknown cost centre → 400');

  console.log('\nJ. Bank reconciliation');
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', instrumentNo: `CHQ${RUN}`, instrumentDate: today, entries: [{ ledgerId: bank.id, debit: 5000 }, { ledgerId: byKey(L, 'CAPITAL').id, credit: 5000 }] });
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: rent.id, debit: 2000 }, { ledgerId: bank.id, credit: 2000 }] });
  let br = await must('GET', `/erp/bank-reco?ledgerId=${bank.id}&to=${today}`, kAcc);
  const chq = br.rows.find((r) => r.instrumentNo === `CHQ${RUN}`);
  ok(chq && !chq.cleared, 'deposit shows as not cleared');
  eq(br.balanceAsPerBank, Number(br.balanceAsPerBooks) - Number(br.depositsNotCleared) + Number(br.paymentsNotCleared), 'bank balance = books − uncleared deposits + uncleared payments');
  ok((await call('PATCH', '/erp/bank-reco', kAcc, { lines: [{ entryId: chq.entryId, bankDate: shift(today, -400) }] })).status === 400, 'bank date before the voucher date → 400');
  await must('PATCH', '/erp/bank-reco', kAcc, { lines: [{ entryId: chq.entryId, bankDate: today }] });
  const br2 = await must('GET', `/erp/bank-reco?ledgerId=${bank.id}&to=${today}`, kAcc);
  eq(Number(br.depositsNotCleared) - Number(br2.depositsNotCleared), 5000, 'after setting the bank date the deposit is cleared');
  ok((await call('GET', `/erp/bank-reco?ledgerId=${cash.id}`, kAcc)).status === 400, 'cash ledger has no bank reconciliation');

  console.log('\nK. Audit trail');
  await must('PATCH', `/erp/ledgers/${cust2.id}`, kAcc, { creditDays: 45, phone: '9999999999' });
  const audit = await must('GET', '/erp/audit?module=LEDGER', kAcc);
  const a1 = audit.find((a) => a.recordId === cust2.id && a.action === 'UPDATE');
  ok(a1 && a1.newValue.creditDays === 45 && a1.user, 'ledger change logged with user, before and after');
  const va = await must('GET', '/erp/audit?module=VOUCHER', kAcc);
  ok(va.some((a) => a.action === 'CREATE') && va.some((a) => a.action === 'CANCEL' && a.newValue.reason === 'bounced'), 'voucher create and cancel are logged');
  ok((await call('GET', '/erp/audit', kOp)).status === 403, 'operator cannot read the audit trail');

  console.log('\nL. Permissions and company isolation');
  ok((await call('POST', '/erp/credit-notes', kOp, { partyLedgerId: cust2.id, withGoods: false, amount: 1, reason: 'x' })).status === 403, 'operator cannot post a credit note');
  ok((await call('GET', '/erp/reports/outstanding', kOp)).status === 403, 'operator cannot see outstanding');
  ok((await call('GET', `/erp/bills/open?ledgerId=${cust2.id}`, bMgr)).status === 404, "Bita cannot read Kohinoor's bills");
  ok((await call('POST', '/erp/financial-years', kAcc, { name: 'x', startDate: '2030-04-01', endDate: '2031-03-31' })).status === 403, 'accountant cannot create financial years');

  console.log('\nM. Reports: cash flow, books health');
  const cf = await must('GET', `/erp/reports/cash-flow?from=${today.slice(0, 8)}01&to=${today}`, kAcc);
  ok(cf.reconciles === true, 'cash flow: opening + in − out = closing');
  ok(cf.inflows.some((f) => f.category === 'Received from customers'), 'cash flow classifies customer receipts');
  let health = await must('GET', '/erp/reports/books-health', kAcc);
  ok(health.checks.filter((c) => ['tb', 'stock', 'tax', 'bills-DR', 'bills-CR'].includes(c.key)).every((c) => c.ok), 'books health: TB, stock, GST and bill-wise all agree', health.checks.filter((c) => !c.ok));

  console.log('\nN. Financial years, period lock, year-end close');
  const income = await must('POST', '/erp/ledgers', kAcc, { name: `Scrap Sales ${RUN}`, group: 'INCOME' });
  const fyName = (y) => `${y}-${String(y + 1).slice(2)}`;
  const cy = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0); // Indian FY start year (April) [CONFIRM FY]
  const prevStart = `${cy - 1}-04-01`;
  const prevEnd = `${cy}-03-31`;
  const oldDay = `${cy}-03-15`;
  const existingFy = (await must('GET', '/erp/financial-years', kMgr)).years;
  const prevFy = existingFy.find((f) => f.startDate === prevStart) ?? (await must('POST', '/erp/financial-years', kMgr, { name: fyName(cy - 1) + '-' + RUN, startDate: prevStart, endDate: prevEnd }));
  if (prevFy.status === 'CLOSED') await must('POST', `/erp/financial-years/${prevFy.id}/reopen`, kMgr, { reason: 'test rerun' });
  if (!existingFy.some((f) => f.startDate === `${cy}-04-01`)) {
    ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', date: today, entries: [{ ledgerId: cash.id, debit: 1 }, { ledgerId: income.id, credit: 1 }] })).status === 400, 'with a year defined, a date outside every year is refused');
  }
  const curFy = existingFy.find((f) => f.startDate === `${cy}-04-01`) ?? (await must('POST', '/erp/financial-years', kMgr, { name: fyName(cy) + '-' + RUN, startDate: `${cy}-04-01`, endDate: `${cy + 1}-03-31` }));
  ok((await call('POST', '/erp/financial-years', kMgr, { name: 'overlap' + RUN, startDate: `${cy}-06-01`, endDate: `${cy + 1}-05-31` })).status === 400, 'overlapping year refused');
  const oldV = await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', date: oldDay, entries: [{ ledgerId: cash.id, debit: 6000 }, { ledgerId: income.id, credit: 6000 }], narration: 'scrap sold last year' });
  ok(oldV.financialYearId === prevFy.id, 'voucher stamped with its financial year');
  const plPrev = await must('GET', `/erp/reports/profit-loss?from=${prevStart}&to=${prevEnd}`, kAcc);
  const closed = await must('POST', `/erp/financial-years/${prevFy.id}/close`, kMgr);
  ok(closed.status === 'CLOSED' && closed.closeVoucherId, 'previous year closed with a closing voucher');
  eq(closed.profit, plPrev.netProfit, 'closing profit = that year’s P&L net profit');
  const plAfter = await must('GET', `/erp/reports/profit-loss?from=${prevStart}&to=${prevEnd}`, kAcc);
  eq(plAfter.netProfit, plPrev.netProfit, "closed year's P&L is unchanged by the closing entry");
  const bsAfter = await must('GET', `/erp/reports/balance-sheet?asOf=${prevEnd}`, kAcc);
  ok(bsAfter.balanced && bsAfter.equity.some((e) => e.ledger === 'Reserves & Surplus' && Number(e.amount) === Number(closed.profit)), 'balance sheet balanced; profit now in Reserves & Surplus');
  const locked = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', date: `${cy}-03-20`, entries: [{ ledgerId: cash.id, debit: 1 }, { ledgerId: income.id, credit: 1 }] });
  ok(locked.status === 423, 'posting into a closed year → 423', locked.status);
  ok((await call('POST', `/erp/vouchers/${oldV.id}/cancel`, kAcc, { reason: 'x' })).status === 423, 'cancelling inside a closed year → 423');
  ok((await call('POST', `/erp/vouchers/${closed.closeVoucherId}/cancel`, kMgr, { reason: 'x' })).status >= 400, 'closing voucher cannot be cancelled directly');
  await must('POST', `/erp/financial-years/${prevFy.id}/reopen`, kMgr, { reason: 'late bill found' });
  await must('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', date: `${cy}-03-20`, entries: [{ ledgerId: cash.id, debit: 500 }, { ledgerId: income.id, credit: 500 }] });
  const closed2 = await must('POST', `/erp/financial-years/${prevFy.id}/close`, kMgr);
  eq(Number(closed2.profit) - Number(closed.profit), 500, 'reopen → late entry → close again picks it up');
  // period lock inside the open year
  await must('PATCH', '/erp/accounting/settings', kMgr, { lockedUpTo: shift(today, -1) });
  ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', date: shift(today, -1), entries: [{ ledgerId: cash.id, debit: 1 }, { ledgerId: income.id, credit: 1 }] })).status === 423 || shift(today, -1) < `${cy}-04-01`, 'posting on/before the lock date → 423');
  ok((await call('PATCH', `/erp/ledgers/${cust2.id}`, kAcc, { openingBalance: '1', openingSide: 'DR' })).status === 400, 'opening balances cannot change while books are locked');
  ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'RECEIPT', entries: [{ ledgerId: cash.id, debit: 1 }, { ledgerId: income.id, credit: 1 }] })).status < 300, 'today still posts');
  await must('PATCH', '/erp/accounting/settings', kMgr, { lockedUpTo: null });
  const fys = await must('GET', '/erp/financial-years', kMgr);
  ok(fys.years.some((f) => f.id === curFy.id && f.status === 'OPEN'), 'current year open');
  health = await must('GET', '/erp/reports/books-health', kAcc);
  ok(health.checks.filter((c) => c.key !== 'fy').every((c) => c.ok), 'books health still clean after closing a year', health.checks.filter((c) => !c.ok));
  const tbEnd = await must('GET', '/erp/reports/trial-balance', kAcc);
  ok(tbEnd.balanced, 'trial balance balanced at the end');

  console.log('\nO. Audit fixes (QD-001 … QD-035): regression checks');
  {
    L = await must('GET', '/erp/ledgers', kAcc);
    const fuel = byKey(L, 'FUEL');
    // QD-001: the same goods cannot be returned twice against one invoice
    const rc = await must('POST', '/erp/ledgers', kAcc, { name: `Return Twice ${RUN}`, group: 'ASSET', nature: 'CUSTOMER' });
    const rInv = await must('POST', '/erp/sales-invoices', kAcc, { customerLedgerId: rc.id, lines: [{ itemId: msand.id, qty: 10, baseRate: 100 }] });
    const n1 = await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r1', lines: [{ itemId: msand.id, qty: 6, rate: 100 }] });
    ok(n1.status < 300, 'QD-001: return 6 of 10 on the invoice', n1.message);
    const n2 = await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r2', lines: [{ itemId: msand.id, qty: 5, rate: 100 }] });
    ok(n2.status === 400 && /4/.test(String(n2.message)), 'QD-001: returning 5 more (only 4 left) is refused', n2);
    const n3 = await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r3', lines: [{ itemId: msand.id, qty: 2, rate: 100 }, { itemId: msand.id, qty: 3, rate: 100 }] });
    ok(n3.status === 400, 'QD-001: two lines of the same item in one note count together (2+3 > 4)', n3.status);
    const n4 = await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r4', lines: [{ itemId: msand.id, qty: 4, rate: 100 }] });
    ok(n4.status < 300, 'QD-001: returning the last 4 is accepted', n4.message);
    ok((await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r5', lines: [{ itemId: msand.id, qty: 1, rate: 100 }] })).status === 400, 'QD-001: nothing left to return → refused');
    await must('POST', `/erp/vouchers/${n4.data.voucherId}/cancel`, kAcc, { reason: 'test: wrong note' });
    ok((await call('POST', '/erp/credit-notes', kAcc, { partyLedgerId: rc.id, againstInvoiceId: rInv.id, reason: 'r6', lines: [{ itemId: msand.id, qty: 4, rate: 100 }] })).status < 300, 'QD-001: cancelling a return frees its quantity again');

    // QD-029: debit note limited to the purchase it goes back to
    const ds = await must('POST', '/erp/ledgers', kAcc, { name: `Return Sup ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' });
    const ds2 = await must('POST', '/erp/ledgers', kAcc, { name: `Other Sup ${RUN}`, group: 'LIABILITY', nature: 'SUPPLIER' });
    const rp = await must('POST', '/erp/purchases', kAcc, { partyLedgerId: ds.id, supplierInvoiceNo: `RP-${RUN}`, lines: [{ itemId: dust.id, qty: 100, rate: 50 }] });
    ok((await call('POST', '/erp/debit-notes', kAcc, { partyLedgerId: ds.id, againstPurchaseId: rp.id, reason: 'd1', lines: [{ itemId: dust.id, qty: 60, rate: 50 }] })).status < 300, 'QD-029: send back 60 of 100 bought');
    ok((await call('POST', '/erp/debit-notes', kAcc, { partyLedgerId: ds.id, againstPurchaseId: rp.id, reason: 'd2', lines: [{ itemId: dust.id, qty: 50, rate: 50 }] })).status === 400, 'QD-029: 50 more (only 40 left) refused');
    ok((await call('POST', '/erp/debit-notes', kAcc, { partyLedgerId: ds.id, againstPurchaseId: rp.id, reason: 'd3', lines: [{ itemId: msand.id, qty: 1, rate: 50 }] })).status === 400, 'QD-029: item not on that purchase refused');
    ok((await call('POST', '/erp/debit-notes', kAcc, { partyLedgerId: ds2.id, againstPurchaseId: rp.id, reason: 'd4', lines: [{ itemId: dust.id, qty: 1, rate: 50 }] })).status === 400, 'QD-029: purchase of another supplier refused');

    // QD-002: income / expense ledgers start at zero
    ok((await call('POST', '/erp/ledgers', kAcc, { name: `Old Income ${RUN}`, group: 'INCOME', openingBalance: '1000', openingSide: 'CR' })).status === 400, 'QD-002: income ledger with an opening balance refused');
    ok((await call('POST', '/erp/ledgers', kAcc, { name: `Old Exp ${RUN}`, group: 'INDIRECT_EXPENSE', openingBalance: '10', openingSide: 'DR' })).status === 400, 'QD-002: expense ledger with an opening balance refused');
    ok((await call('PATCH', `/erp/ledgers/${fuel.id}`, kAcc, { openingBalance: '5', openingSide: 'DR' })).status === 400, 'QD-002: opening cannot be added to an expense ledger by edit');

    // QD-010: no new opening balance while the books are locked
    await must('PATCH', '/erp/accounting/settings', kMgr, { lockedUpTo: shift(today, -1) });
    ok((await call('POST', '/erp/ledgers', kAcc, { name: `Locked Open ${RUN}`, group: 'ASSET', openingBalance: '5', openingSide: 'DR' })).status === 400, 'QD-010: new ledger with an opening while locked refused');
    ok((await call('POST', '/erp/ledgers', kAcc, { name: `Locked NoOpen ${RUN}`, group: 'ASSET' })).status < 300, 'QD-010: new ledger without an opening still allowed while locked');
    await must('PATCH', '/erp/accounting/settings', kMgr, { lockedUpTo: null });

    // QD-008 / QD-009 / QD-023 / QD-024: clean 4xx instead of 500 or odd results
    ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: fuel.id, debit: '10000000000000' }, { ledgerId: cash.id, credit: '10000000000000' }] })).status === 400, 'QD-008: amount above 12 digits → 400');
    const ovf = await call('POST', '/erp/purchases', kAcc, { partyLedgerId: cash.id, lines: [{ itemId: dust.id, qty: '999999999999', rate: '999999999999' }] });
    ok(ovf.status === 400, 'QD-008: product too large for the column → 400 (not 500)', ovf);
    ok((await call('GET', '/erp/reports/trial-balance?division=NOPE', kAcc)).status === 404, 'QD-009: unknown division → 404');
    const t1 = await call('GET', '/erp/vouchers?take=-5', kAcc);
    ok(t1.status === 200 && t1.data.length === 1, 'QD-023: take=-5 is clamped to 1', t1.data?.length);
    ok((await call('POST', '/erp/vouchers/00000000-0000-0000-0000-000000000000/cancel', kAcc, { reason: 'x' })).status === 404, 'QD-024: cancelling a missing voucher → 404');

    // QD-003 / QD-004: the Day Book lists the whole day (no silent first 100)
    const dayBefore = (await must('GET', `/erp/vouchers?from=${today}&to=${today}`, kAcc)).length;
    for (let i = 0; i < 120; i += 20) {
      await Promise.all(Array.from({ length: 20 }, (_, j) => must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: fuel.id, debit: 1 + j }, { ledgerId: cash.id, credit: 1 + j }], narration: `daybook ${RUN}` })));
    }
    const dayAfter = (await must('GET', `/erp/vouchers?from=${today}&to=${today}`, kAcc)).length;
    ok(dayAfter === dayBefore + 120 && dayAfter > 100, `QD-003: Day Book returns every voucher of the day (${dayAfter})`);
    ok((await call('GET', '/erp/vouchers?take=50', kAcc)).data.length === 50, 'QD-003: an explicit take still limits (API clients)');

    // QD-011: operators see no money on ledgers
    const opL = await must('GET', '/erp/ledgers', kOp);
    ok(opL.length > 0 && opL.every((l) => !('openingBalance' in l) && !('bankAccountNo' in l)), 'QD-011: operator ledger list has no balances or bank details');
    ok('openingBalance' in (await must('GET', '/erp/ledgers', kAcc))[0], 'QD-011: accountant still sees balances');

    // QD-021 / QD-022: only known permissions and GST keys are stored
    const opUser = (await must('GET', '/erp/users', kMgr)).find((u) => u.username === 'kohinoor.operator');
    ok((await call('PATCH', `/erp/users/${opUser.id}`, kMgr, { permissions: ['made.up'] })).status === 400, 'QD-021: unknown permission refused');
    await must('PATCH', '/erp/accounting/settings', kMgr, { gst: { foo: 'bar' } });
    ok(!('foo' in (await must('GET', '/erp/accounting/settings', kMgr)).gst), 'QD-022: unknown GST setting not stored');

    // QD-014: item create and item opening are audited
    const fg = byKey(L, 'FG_STOCK');
    const newItem = await must('POST', '/erp/items', kMgr, { code: `AUD${RUN}`.toUpperCase().slice(0, 20), name: `Audit Item ${RUN}`, category: 'FINISHED_GOOD', unit: 'CFT', stockLedgerId: fg.id });
    await must('POST', `/erp/items/${newItem.id}/opening`, kMgr, { qty: '2', rate: '10' });
    const aud = await must('GET', `/erp/audit?module=ITEM&take=200`, kAcc);
    ok(aud.some((a) => a.recordId === newItem.id && a.action === 'CREATE') && aud.some((a) => a.recordId === newItem.id && a.action === 'OPENING'), 'QD-014: item create and opening stock have audit rows');
    const capital = byKey(L, 'CAPITAL');
    const capRow = (await must('GET', '/erp/reports/balances?group=EQUITY', kAcc)).rows.find((r) => r.ledgerId === capital.id);
    await must('PATCH', `/erp/ledgers/${capital.id}`, kAcc, { openingBalance: String(-Number(capRow.opening) + 20), openingSide: 'CR' }); // balance the opening stock of 20

    // QD-015: dashboard cash card = all cash ledgers, active or not
    const petty = await must('POST', '/erp/ledgers', kAcc, { name: `Petty ${RUN}`, group: 'ASSET', nature: 'CASH', openingBalance: '500', openingSide: 'DR' });
    await must('POST', '/erp/ledgers', kAcc, { name: `Petty Loan ${RUN}`, group: 'LIABILITY', openingBalance: '500', openingSide: 'CR' });
    await must('POST', '/erp/vouchers', kAcc, { voucherType: 'CONTRA', entries: [{ ledgerId: cash.id, debit: 500 }, { ledgerId: petty.id, credit: 500 }] });
    await must('PATCH', `/erp/ledgers/${petty.id}`, kMgr, { isActive: false });
    const cashRows = (await must('GET', '/erp/reports/balances?nature=CASH', kAcc)).rows;
    const dash = await must('GET', '/erp/dashboard', kAcc);
    eq(dash.cash.balance, cashRows.reduce((s, r) => s + Number(r.closing), 0), 'QD-015: dashboard cash = Σ cash ledgers (incl. an inactive one with an opening)');

    // QD-016: stock count only for today
    ok((await call('POST', '/erp/stock-adjustments', kAcc, { date: shift(today, -1), reason: 'late', lines: [{ itemId: msand.id, countedQty: 1 }] })).status === 400, 'QD-016: backdated stock count refused');

    // QD-018: negative cash warning as of the voucher date
    await must('PATCH', '/erp/accounting/settings', kMgr, { warnings: { negativeCash: true } });
    const site = await must('POST', '/erp/ledgers', kAcc, { name: `Site Cash ${RUN}`, group: 'ASSET', nature: 'CASH' });
    await must('POST', '/erp/vouchers', kAcc, { voucherType: 'CONTRA', entries: [{ ledgerId: site.id, debit: 5000 }, { ledgerId: cash.id, credit: 5000 }], confirmWarnings: true });
    const back = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', date: shift(today, -1), entries: [{ ledgerId: fuel.id, debit: 4000 }, { ledgerId: site.id, credit: 4000 }] });
    ok(back.status === 409 && back.errors?.warnings?.length, 'QD-018: backdated payment from a ledger that was empty that day warns', back.status);
    ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: fuel.id, debit: 4000 }, { ledgerId: site.id, credit: 4000 }] })).status < 300, 'QD-018: same payment today (money is there) posts without a warning');
    await must('POST', '/erp/vouchers', kAcc, { voucherType: 'CONTRA', entries: [{ ledgerId: cash.id, debit: 1000 }, { ledgerId: site.id, credit: 1000 }] }); // empty the site cash again
    await must('PATCH', '/erp/accounting/settings', kMgr, { warnings: { negativeCash: false } });

    // QD-019: opening bill dated at the start of the books
    const fyList = (await must('GET', '/erp/financial-years', kAcc)).years;
    const od = await must('POST', '/erp/ledgers', kAcc, { name: `Old Debtor ${RUN}`, group: 'ASSET', nature: 'CUSTOMER', openingBalance: '300', openingSide: 'DR' });
    await must('POST', '/erp/ledgers', kAcc, { name: `Old Debtor Off ${RUN}`, group: 'LIABILITY', openingBalance: '300', openingSide: 'CR' });
    const odBill = (await must('GET', `/erp/bills/open?ledgerId=${od.id}`, kAcc)).bills[0];
    ok(fyList.length ? odBill.date === fyList[0].startDate : odBill.date <= today, 'QD-019: opening bill dated at the first financial year start', { bill: odBill.date, fy: fyList[0]?.startDate });

    // QD-020: renaming a vehicle renames its cost centre
    const veh = await must('POST', '/erp/members', kAcc, { kind: 'VEHICLE', name: `Truck ${RUN}`, code: `KL-01-${RUN.slice(-4)}` });
    await must('PATCH', `/erp/members/${veh.id}`, kAcc, { code: `KL-02-${RUN.slice(-4)}` });
    const vcc = (await must('GET', '/erp/cost-centres', kAcc)).find((c) => c.memberId === veh.id);
    ok(vcc?.name === `Vehicle KL-02-${RUN.slice(-4)}`, 'QD-020: cost centre follows the new registration', vcc?.name);

    // QD-007: ACCRUE warns when a production-absorbed expense ledger is debited
    const lab = byKey(L, 'WASHING_LABOUR');
    await must('POST', '/erp/production/processing', kMgr, { batchType: 'WASHING', inputItemId: dust.id, inputQty: 20, directCosts: [{ ledgerId: lab.id, amount: 100 }] });
    await must('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: lab.id, debit: 100 }, { ledgerId: cash.id, credit: 100 }] }); // ABSORB: the bill nets it to zero
    await must('PATCH', '/erp/accounting/settings', kMgr, { productionCostMode: 'ACCRUE' });
    const acc1 = await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: lab.id, debit: 100 }, { ledgerId: cash.id, credit: 100 }] });
    ok(acc1.status === 409 && /ACCRUE/.test(JSON.stringify(acc1.errors)), 'QD-007: ACCRUE + payment to an absorbed expense ledger asks for confirmation', acc1.status);
    ok((await call('POST', '/erp/vouchers', kAcc, { voucherType: 'PAYMENT', entries: [{ ledgerId: byKey(L, 'PRODUCTION_PAYABLE').id, debit: 100 }, { ledgerId: cash.id, credit: 100 }] })).status < 300, 'QD-007: paying against Production Expenses Payable posts without a warning');
    await must('PATCH', '/erp/accounting/settings', kMgr, { productionCostMode: 'ABSORB' });

    // QD-006 / QD-002: Books Health checks that can fail
    const hb = await must('GET', '/erp/reports/books-health', kAcc);
    const keys = hb.checks.map((c) => c.key);
    ok(['bills-DR', 'bills-CR', 'pl-openings', 'profit'].every((k) => keys.includes(k)), 'QD-006: books health has bill reconciliation, P&L-opening and profit checks', keys);
    ok(hb.checks.filter((c) => c.key !== 'fy').every((c) => c.ok), 'QD-006: and they are all green on correct books', hb.checks.filter((c) => !c.ok));

    // QD-012: failed-login lockout (on a throwaway user, so the seeded logins are never locked)
    const lu = `lock.${RUN}`;
    await must('POST', '/erp/users', kMgr, { username: lu, fullName: 'Lock Test', email: `${lu}@test.local`, password: 'right-pass-1', role: 'OPERATOR' });
    const st = [];
    for (let i = 0; i < 11; i++) st.push((await call('POST', '/erp/auth/login', null, { username: lu, password: 'wrong' })).status);
    ok(st.slice(0, 10).every((s) => s === 401) && st[10] === 429, 'QD-012: 10 failures → the 11th attempt is locked (429)', st);
    ok((await call('POST', '/erp/auth/login', null, { username: lu, password: 'right-pass-1' })).status === 429, 'QD-012: even the right password waits until the lock ends');

    // QD-013: httpOnly session cookie + CSRF header
    const lr = await fetch(API + '/erp/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'kohinoor.accounts', password: PASSWORD }) });
    const setCookie = lr.headers.get('set-cookie') || '';
    ok(/qd_session=/.test(setCookie) && /HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie), 'QD-013: login sets an httpOnly SameSite cookie', setCookie.slice(0, 60));
    const ck = setCookie.split(';')[0];
    const me = await fetch(API + '/erp/auth/me', { headers: { Cookie: ck } });
    ok(me.status === 200, 'QD-013: the cookie alone authenticates reads');
    const noHdr = await fetch(API + '/erp/vouchers', { method: 'POST', headers: { Cookie: ck, 'Content-Type': 'application/json' }, body: JSON.stringify({ voucherType: 'PAYMENT', entries: [{ ledgerId: fuel.id, debit: 1 }, { ledgerId: cash.id, credit: 1 }] }) });
    ok(noHdr.status === 403, 'QD-013: a cookie-only write without the app header is refused (CSRF)', noHdr.status);
    const withHdr = await fetch(API + '/erp/vouchers', { method: 'POST', headers: { Cookie: ck, 'Content-Type': 'application/json', 'X-Requested-With': 'QuarryDex' }, body: JSON.stringify({ voucherType: 'PAYMENT', entries: [{ ledgerId: fuel.id, debit: 1 }, { ledgerId: cash.id, credit: 1 }] }) });
    ok(withHdr.status === 201, 'QD-013: the same write with the app header works', withHdr.status);
    const lo = await fetch(API + '/erp/auth/logout', { method: 'POST', headers: { Cookie: ck, 'X-Requested-With': 'QuarryDex' } });
    ok(/qd_session=;/.test(lo.headers.get('set-cookie') || ''), 'QD-013: logout clears the cookie');

    // QD-005: the year close carries only that year's profit (Bita; first run only creates the old entry)
    const bL = await must('GET', '/erp/ledgers', bMgr);
    const bCash = byKey(bL, 'CASH');
    const bFys = (await must('GET', '/erp/financial-years', bMgr)).years;
    const cy = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
    const bInc = bL.find((l) => l.name === 'Audit Old Scrap') ?? (await must('POST', '/erp/ledgers', bMgr, { name: 'Audit Old Scrap', group: 'INCOME' }));
    let oldV = null;
    if (!bFys.length) oldV = await must('POST', '/erp/vouchers', bMgr, { voucherType: 'RECEIPT', date: `${cy - 3}-06-01`, entries: [{ ledgerId: bCash.id, debit: 400 }, { ledgerId: bInc.id, credit: 400 }] });
    const bPrev = bFys.find((f) => f.startDate === `${cy - 1}-04-01`) ?? (await must('POST', '/erp/financial-years', bMgr, { name: `B${cy - 1}-${RUN}`, startDate: `${cy - 1}-04-01`, endDate: `${cy}-03-31` }));
    if (!bFys.some((f) => f.startDate === `${cy}-04-01`)) await must('POST', '/erp/financial-years', bMgr, { name: `B${cy}-${RUN}`, startDate: `${cy}-04-01`, endDate: `${cy + 1}-03-31` });
    if (bPrev.status === 'CLOSED') await must('POST', `/erp/financial-years/${bPrev.id}/reopen`, bMgr, { reason: 'test rerun' });
    if (oldV) {
      const refused = await call('POST', `/erp/financial-years/${bPrev.id}/close`, bMgr);
      ok(refused.status === 400 && /outside every financial year/.test(String(refused.message)), 'QD-005: close refused while older vouchers sit outside every year', refused.message);
      await must('POST', `/erp/vouchers/${oldV.id}/cancel`, bMgr, { reason: 'test: belongs to an older year' });
    }
    await must('POST', '/erp/vouchers', bMgr, { voucherType: 'RECEIPT', date: `${cy}-03-31`, entries: [{ ledgerId: bCash.id, debit: 3000 }, { ledgerId: bInc.id, credit: 3000 }] });
    const bPl = await must('GET', `/erp/reports/profit-loss?from=${cy - 1}-04-01&to=${cy}-03-31`, bMgr);
    const bClosed = await must('POST', `/erp/financial-years/${bPrev.id}/close`, bMgr);
    eq(bClosed.profit, bPl.netProfit, 'QD-002/005: year-close profit = that year’s P&L');
    await must('POST', `/erp/financial-years/${bPrev.id}/reopen`, bMgr, { reason: 'test: leave it open for reruns' });
    const tbO = await must('GET', '/erp/reports/trial-balance', kAcc);
    ok(tbO.balanced, 'trial balance still balanced after the audit-fix checks');
  }

  console.log(failures ? `\n✖ ${failures} check(s) failed` : '\n✔ all accounting checks passed');
  process.exitCode = failures ? 1 : 0;
})().catch((e) => {
  console.error('\n✖ aborted:', e.message);
  process.exitCode = 1;
});
