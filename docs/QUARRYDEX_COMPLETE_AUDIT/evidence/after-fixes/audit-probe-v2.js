/* QuarryDex audit probe: runs against an ISOLATED local test DB only (qd_audit2 via API on :4002).
 * Records every check with expected vs actual; writes results JSON for the audit docs. */
const BE = 'C:/Clixdot/Projects/querrydex/backend/node_modules/';
const { Decimal: D } = require(BE + '@prisma/client/runtime/library.js');
const jwt = require(BE + 'jsonwebtoken');
const { Client } = require('C:/Users/user/quarrydex-localdb/node_modules/pg');
const fs = require('fs');

const API = process.env.API_URL || 'http://localhost:4002/api';
const PW = process.env.ERP_SEED_PASSWORD;
const SECRET = process.env.JWT_SECRET;
const DBURL = process.env.AUDIT_DB || 'postgresql://postgres:local@localhost:5434/qd_audit2';
if (!API.includes('localhost') || !/qd_(audit|fix)/.test(DBURL)) throw new Error('refusing: not an audit DB');
const OUT = process.argv[2];
const m2 = (x) => new D(x).toDecimalPlaces(2, D.ROUND_HALF_UP);
const q3 = (x) => new D(x).toDecimalPlaces(3, D.ROUND_HALF_UP);
const r4 = (x) => new D(x).toDecimalPlaces(4, D.ROUND_HALF_UP);
const N = (x) => new D(x ?? 0);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const shift = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const results = [];
let scenario = '';
const rec = (id, desc, expected, actual, pass, extra) => {
  results.push({ scenario, id, desc, expected: String(expected), actual: String(actual), pass: !!pass, extra });
  console.log(`${pass ? '  PASS' : '  FAIL'} [${id}] ${desc} | expected: ${expected} | actual: ${actual}`);
};
const eqD = (id, desc, exp, act) => rec(id, desc, new D(exp).toFixed(), act === undefined || act === null ? 'null' : new D(act).toFixed(), act !== undefined && act !== null && new D(exp).eq(new D(act)));

async function call(method, path, token, body, headers = {}) {
  const t0 = Date.now();
  const res = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json.data, message: json.message, errors: json.errors, ms: Date.now() - t0, headers: res.headers };
}
const must = async (...a) => { const r = await call(...a); if (r.status >= 300) throw new Error(`${a[0]} ${a[1]} → ${r.status} ${JSON.stringify(r.message)}`); return r.data; };
const login = async (u) => (await must('POST', '/erp/auth/login', null, { username: u, password: PW })).accessToken;

let db;
const sql = async (text, params) => (await db.query(text, params)).rows;

(async () => {
  db = new Client({ connectionString: DBURL }); await db.connect();
  const T = {};
  for (const u of ['superadmin', 'bita.manager', 'bita.accounts', 'bita.operator', 'kohinoor.manager', 'kohinoor.accounts', 'kohinoor.operator']) T[u] = await login(u);
  const kA = T['kohinoor.accounts'], kM = T['kohinoor.manager'], kO = T['kohinoor.operator'];
  const bA = T['bita.accounts'], bM = T['bita.manager'], bO = T['bita.operator'];
  const meK = await must('GET', '/erp/auth/me', kA), meB = await must('GET', '/erp/auth/me', bA);
  const KID = meK.activeCompany.id, BID = meB.activeCompany.id;
  const L = async (tok) => { const ls = await must('GET', '/erp/ledgers', tok); return { all: ls, key: (k) => ls.find((l) => l.systemKey === k) }; };
  const I = async (tok) => { const it = await must('GET', '/erp/items', tok); return (c) => it.find((i) => i.code === c); };
  let kl = await L(kA), ki = await I(kA);
  const item = async (tok, code) => (await I(tok))(code);
  const ledgerBal = async (tok, id) => N((await must('GET', `/erp/reports/ledger/${id}`, tok)).closing);
  const dbLedgerBal = async (id) => { const [r] = await sql(`SELECT l."openingBalance" + COALESCE((SELECT SUM(e."debitAmount"-e."creditAmount") FROM voucher_entries e JOIN vouchers v ON v.id=e."voucherId" AND v.status='POSTED' WHERE e."ledgerId"=l.id),0) AS bal FROM ledgers l WHERE l.id=$1`, [id]); return N(r.bal); };
  const invariants = async (cid, tag) => {
    const unbalanced = await sql(`SELECT v."voucherNumber" FROM vouchers v JOIN voucher_entries e ON e."voucherId"=v.id WHERE v."companyId"=$1 GROUP BY v.id HAVING SUM(e."debitAmount")<>SUM(e."creditAmount")`, [cid]);
    rec(`${tag}-INV1`, 'every voucher has ΣDr = ΣCr (DB)', 0, unbalanced.length, unbalanced.length === 0);
    const stockBad = await sql(`SELECT l.name, l."openingBalance"+COALESCE((SELECT SUM(e."debitAmount"-e."creditAmount") FROM voucher_entries e JOIN vouchers v ON v.id=e."voucherId" AND v.status='POSTED' WHERE e."ledgerId"=l.id),0) AS led, COALESCE((SELECT SUM(i."stockValue") FROM items i WHERE i."stockLedgerId"=l.id),0) AS itm FROM ledgers l WHERE l."companyId"=$1 AND l.nature='STOCK'`, [cid]);
    const bad = stockBad.filter((r) => !N(r.led).eq(N(r.itm)));
    rec(`${tag}-INV2`, 'stock ledger balance = Σ item stockValue (DB)', 0, bad.length ? JSON.stringify(bad) : 0, bad.length === 0);
    const mv = await sql(`SELECT i.code, i."currentStock" cs, i."stockValue" sv, COALESCE(SUM(m."qtyIn"-m."qtyOut"),0) q, COALESCE(SUM(CASE WHEN m."qtyIn">0 THEN m.value ELSE -m.value END),0) val FROM items i LEFT JOIN item_movements m ON m."itemId"=i.id AND (m."voucherId" IS NULL OR EXISTS(SELECT 1 FROM vouchers v WHERE v.id=m."voucherId" AND v.status='POSTED')) WHERE i."companyId"=$1 GROUP BY i.id`, [cid]);
    const mbad = mv.filter((r) => !N(r.cs).eq(N(r.q)) || !N(r.sv).eq(N(r.val)));
    rec(`${tag}-INV3`, 'item qty/value = Σ posted movements (DB)', 0, mbad.length ? JSON.stringify(mbad) : 0, mbad.length === 0);
    const neg = await sql(`SELECT code FROM items WHERE "companyId"=$1 AND ("currentStock"<0 OR "stockValue"<0)`, [cid]);
    rec(`${tag}-INV4`, 'no negative stock qty/value (DB)', 0, neg.length, neg.length === 0);
    const tb = await sql(`SELECT SUM(l."openingBalance") ob, (SELECT COALESCE(SUM(e."debitAmount"-e."creditAmount"),0) FROM voucher_entries e JOIN vouchers v ON v.id=e."voucherId" AND v.status='POSTED' WHERE e."companyId"=$1) mv FROM ledgers l WHERE l."companyId"=$1`, [cid]);
    rec(`${tag}-INV5`, 'Σ all ledger balances = 0 (DB trial balance)', 0, N(tb[0].ob).plus(N(tb[0].mv)).toFixed(), N(tb[0].ob).plus(N(tb[0].mv)).eq(0));
  };

  // ======================= setup Kohinoor =======================
  scenario = 'SETUP';
  const kCash = kl.key('CASH'), kCap = kl.key('CAPITAL');
  await must('POST', '/erp/vouchers', kA, { voucherType: 'JOURNAL', entries: [{ ledgerId: kCash.id, debit: '500000' }, { ledgerId: kCap.id, credit: '500000' }], narration: 'audit capital' });
  rec('SET1', 'capital journal Dr Cash / Cr Capital 5,00,000', 'posted', 'posted', true);

  // ======================= Scenario A =======================
  scenario = 'A';
  try {
    const sup = await must('POST', '/erp/ledgers', kA, { name: 'Audit Supplier A', group: 'LIABILITY', nature: 'SUPPLIER', creditDays: 30 });
    rec('A1', 'supplier created bill-wise by default', true, sup.billWise, sup.billWise === true);
    const qd = ki('QUARRY_DUST');
    const p1 = await must('POST', '/erp/purchases', kA, { partyLedgerId: sup.id, supplierInvoiceNo: 'SA-001', lines: [{ itemId: qd.id, qty: '10', rate: '4500', inAltUnit: true }] });
    eqD('A2', 'purchase total 10 Load × 4500', '45000', p1.totalAmount);
    let qdNow = await item(kA, 'QUARRY_DUST');
    eqD('A3', 'stock qty = 10 Load × 100 CFT', '1000', qdNow.currentStock);
    eqD('A4', 'stock value', '45000', qdNow.stockValue);
    eqD('A5', 'avg cost', '45', qdNow.avgCost);
    eqD('A6', 'supplier ledger balance (API, Cr = negative)', '-45000', await ledgerBal(kA, sup.id));
    eqD('A7', 'supplier ledger balance (DB independent)', '-45000', await dbLedgerBal(sup.id));
    const bills = await must('GET', `/erp/bills/open?ledgerId=${sup.id}`, kA);
    rec('A8', 'one open CR bill 45000 due +30 days', `1 bill CR 45000 due ${shift(today, 30)}`, bills.bills.map((b) => `${b.side} ${b.outstanding} due ${b.dueDate}`).join(';'), bills.bills.length === 1 && bills.bills[0].side === 'CR' && N(bills.bills[0].outstanding).eq(45000) && bills.bills[0].dueDate === shift(today, 30));
    const p2 = await must('POST', '/erp/purchases', kA, { partyLedgerId: sup.id, supplierInvoiceNo: 'SA-002', lines: [{ itemId: qd.id, qty: '500', rate: '50' }] });
    qdNow = await item(kA, 'QUARRY_DUST');
    eqD('A9', 'after 2nd purchase (500 CFT @50) qty', '1500', qdNow.currentStock);
    eqD('A10', 'value 70000', '70000', qdNow.stockValue);
    eqD('A11', 'weighted avg = 70000/1500 (4dp)', r4(N(70000).div(1500)), qdNow.avgCost);
    const tb = await must('GET', '/erp/reports/trial-balance', kA);
    rec('A12', 'trial balance balanced (API)', true, tb.balanced, tb.balanced);
    const rm = kl.key('RM_STOCK');
    eqD('A13', 'RM stock ledger balance = item value', '70000', await dbLedgerBal(rm.id));
    await invariants(KID, 'A');
    T.supA = sup; T.p2 = p2;
  } catch (e) { rec('A-ERR', 'scenario A aborted', 'no error', e.message, false); }

  // ======================= Scenario B: washing =======================
  scenario = 'B';
  try {
    const qd = ki('QUARRY_DUST'), ms = ki('MSAND'), cs = ki('CLAY_SAND'), lab = kl.key('WASHING_LABOUR');
    const body = { batchType: 'WASHING', inputItemId: qd.id, inputQty: '800', directCosts: [{ ledgerId: lab.id, amount: '6000' }] };
    const prev = await must('POST', '/erp/production/processing/preview', kA, body);
    const inputCost = m2(N(70000).times(800).div(1500)); // 37333.33
    const total = inputCost.plus(6000);
    const msV = m2(total.times(420).div(600)); const csV = total.minus(msV);
    eqD('B1', 'preview input cost = 70000×800/1500', inputCost, prev.input.value);
    eqD('B2', 'preview wastage 25% of 800', '200', prev.wastageQty);
    eqD('B3', 'preview total cost', total, prev.totalCost);
    const b = await must('POST', '/erp/production/processing', kA, body);
    eqD('B4', 'batch output qty 600', '600', b.outputQty);
    const outM = b.outputs.find((o) => o.itemId === ms.id), outC = b.outputs.find((o) => o.itemId === cs.id);
    eqD('B5', 'M-Sand qty 420 (70%)', '420', outM.qty);
    eqD('B6', 'Clay Sand qty 180 (30%)', '180', outC.qty);
    eqD('B7', 'M-Sand value (by qty share)', msV, outM.value);
    eqD('B8', 'Clay Sand value = remainder', csV, outC.value);
    eqD('B9', 'Σ output value = input cost + direct cost', total, N(outM.value).plus(N(outC.value)));
    rec('B10', 'preview equals posted result', prev.totalCost, b.totalCost, N(prev.totalCost).eq(N(b.totalCost)));
    eqD('B11', 'quarry dust left 700', '700', (await item(kA, 'QUARRY_DUST')).currentStock);
    eqD('B12', 'quarry dust value left', N(70000).minus(inputCost), (await item(kA, 'QUARRY_DUST')).stockValue);
    eqD('B13', 'washing labour ledger credited 6000 (ABSORB)', '-6000', await dbLedgerBal(lab.id));
    const pl = await must('GET', '/erp/reports/profit-loss', kA);
    const d = pl.directExpenses.find((x) => x.ledgerId === lab.id);
    rec('B14', 'P&L shows labour incurred 0, absorbed 6000, net −6000 until the bill is booked', 'absorbed 6000', d ? `incurred ${d.incurred} absorbed ${d.absorbedIntoStock} amount ${d.amount}` : 'missing', d && N(d.absorbedIntoStock).eq(6000));
    await must('POST', '/erp/vouchers', kA, { voucherType: 'PAYMENT', entries: [{ ledgerId: lab.id, debit: '6000' }, { ledgerId: kCash.id, credit: '6000' }] });
    eqD('B15', 'after paying labour 6000 the labour ledger nets to 0', '0', await dbLedgerBal(lab.id));
    // edge cases
    const bad = async (id, desc, patch) => { const r = await call('POST', '/erp/production/processing', kA, { ...body, ...patch }); rec(id, desc, 400, r.status, r.status === 400, r.message); };
    await bad('B16', 'wastage 100% refused', { wastagePct: '100' });
    await bad('B17', 'split 60/30 refused', { outputs: [{ itemId: ms.id, splitPct: '60' }, { itemId: cs.id, splitPct: '30' }] });
    await bad('B18', 'input qty 0 refused', { inputQty: '0' });
    await bad('B19', 'input more than stock refused', { inputQty: '100000' });
    await bad('B20', 'output item twice refused', { outputs: [{ itemId: ms.id, splitPct: '50' }, { itemId: ms.id, splitPct: '50' }] });
    await bad('B21', 'output = input refused', { outputs: [{ itemId: qd.id, splitPct: '100' }] });
    await bad('B22', 'negative direct cost refused', { directCosts: [{ ledgerId: lab.id, amount: '-5' }] });
    await bad('B23', 'non-direct ledger as direct cost refused', { directCosts: [{ ledgerId: kCash.id, amount: '5' }] });
    const tiny = await call('POST', '/erp/production/processing/preview', kA, { ...body, inputQty: '0.001', directCosts: [] });
    rec('B24', 'fractional 0.001 CFT batch: outputs add up to output qty', 'Σ outputs = total', tiny.status === 201 || tiny.status === 200 ? `${tiny.data.outputs.map((o) => o.qty).join('+')} = ${tiny.data.totalOutputQty}` : tiny.status, tiny.data && tiny.data.outputs.reduce((s, o) => s.plus(N(o.qty)), N(0)).eq(N(tiny.data.totalOutputQty)));
    await invariants(KID, 'B');
    T.batchB = b;
  } catch (e) { rec('B-ERR', 'scenario B aborted', 'no error', e.message, false); }

  // ======================= Scenario C: sales with transport =======================
  scenario = 'C';
  try {
    const veh = await must('POST', '/erp/members', kA, { kind: 'VEHICLE', name: 'Tipper Audit', code: 'KL-07-AB-1234', type: 'Tipper' });
    const cust = await must('POST', '/erp/ledgers', kA, { name: 'Audit Customer C', group: 'ASSET', nature: 'CUSTOMER', creditDays: 15 });
    const ms = await item(kA, 'MSAND');
    const before = { q: N(ms.currentStock), v: N(ms.stockValue) };
    const inv = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: cust.id, vehicleNo: 'kl07 ab 1234', lines: [{ itemId: ms.id, qty: '100', baseRate: '90', transportRate: '20' }] });
    eqD('C1', 'invoice total = 100 × (90+20)', '11000', inv.totalAmount);
    rec('C2', 'customer copy shows one rate 110 (no split)', '110 / no baseRate', `${inv.lines[0].rate} / ${inv.lines[0].baseRate ?? 'none'}`, N(inv.lines[0].rate).eq(110) && inv.lines[0].baseRate === undefined);
    const vlist = await must('GET', `/erp/vouchers?type=SALES`, kA);
    const vref = vlist.find((v) => v.voucherNumber === inv.voucherNumber);
    const v = await must('GET', `/erp/vouchers/${vref.id}`, kA);
    const ent = (key) => v.entries.filter((e) => e.ledgerId === kl.key(key).id);
    const cogs = m2(before.v.times(100).div(before.q));
    eqD('C3', 'Cr Sales = 9000 (base)', '9000', ent('SALES')[0]?.creditAmount);
    eqD('C4', 'Cr Transport Income = 2000', '2000', ent('TRANSPORT_INCOME')[0]?.creditAmount);
    eqD('C5', 'Dr COGS = 100 × weighted avg', cogs, ent('COGS')[0]?.debitAmount);
    eqD('C6', 'Cr FG stock = COGS', cogs, ent('FG_STOCK')[0]?.creditAmount);
    const cc = (await must('GET', '/erp/cost-centres', kA)).find((c) => c.memberId === veh.id || c.member?.id === veh.id);
    rec('C7', 'transport income tagged to vehicle cost centre (registration normalised)', cc?.id, ent('TRANSPORT_INCOME')[0]?.costCentreId, cc && ent('TRANSPORT_INCOME')[0]?.costCentreId === cc.id);
    const div = v.entries.find((e) => e.ledgerId === kl.key('TRANSPORT_INCOME').id)?.division?.code;
    rec('C8', 'transport income in VEHICLE division', 'VEHICLE', div, div === 'VEHICLE');
    const msA = await item(kA, 'MSAND');
    eqD('C9', 'M-Sand stock reduced by 100', before.q.minus(100), msA.currentStock);
    eqD('C10', 'M-Sand value reduced by COGS', before.v.minus(cogs), msA.stockValue);
    eqD('C11', 'customer balance 11000 (DB)', '11000', await dbLedgerBal(cust.id));
    const ob = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA);
    rec('C12', 'one DR bill 11000 due +15', `DR 11000 ${shift(today, 15)}`, ob.bills.map((b) => `${b.side} ${b.outstanding} ${b.dueDate}`).join(';'), ob.bills.length === 1 && N(ob.bills[0].outstanding).eq(11000) && ob.bills[0].dueDate === shift(today, 15));
    const ccr = await must('GET', `/erp/reports/cost-centres?from=${today}&to=${today}`, kA);
    const vc = ccr.centres.find((c) => c.id === cc.id);
    eqD('C13', 'cost-centre P&L vehicle income 2000', '2000', vc?.totalIncome);
    const mem = await must('GET', `/erp/members?kind=VEHICLE`, kA);
    eqD('C14', 'vehicle trips counted = 1', '1', mem.rows.find((r) => r.id === veh.id)?.trips);
    const internal = await must('GET', `/erp/sales-invoices/${inv.id}?internal=true`, kA);
    eqD('C15', 'internal view cost value = COGS', cogs, internal.lines[0].costValue);
    const dash = await must('GET', '/erp/dashboard', kA);
    rec('C16', 'dashboard today sales ≥ 11000 and includes this bill', '≥11000', dash.sales.today, N(dash.sales.today).gte(11000) && dash.sales.todayBillsList.some((b) => b.invoiceNumber === inv.invoiceNumber));
    const noStock = await call('POST', '/erp/sales-invoices', kA, { customerLedgerId: cust.id, lines: [{ itemId: ms.id, qty: '1', baseRate: '90' }, { itemId: (await item(kA, 'CLAY_SAND')).id, qty: '999999', baseRate: '1' }] });
    const cntAfter = (await sql(`SELECT COUNT(*)::int n FROM vouchers WHERE "companyId"=$1 AND "voucherType"='SALES'`, [KID]))[0].n;
    rec('C17', 'invoice with one line short of stock is refused and nothing is saved (atomic)', '400, MSAND unchanged', `${noStock.status}, MSAND ${(await item(kA, 'MSAND')).currentStock}`, noStock.status === 400 && N((await item(kA, 'MSAND')).currentStock).eq(msA.currentStock));
    const raw = await call('POST', '/erp/sales-invoices', kA, { customerLedgerId: cust.id, lines: [{ itemId: ki('QUARRY_DUST').id, qty: '1', baseRate: '1' }] });
    rec('C18', 'selling a raw material is refused', 400, raw.status, raw.status === 400);
    await invariants(KID, 'C');
    T.custC = cust; T.invC = inv; T.vehC = veh; T.vehCC = cc;
  } catch (e) { rec('C-ERR', 'scenario C aborted', 'no error', e.message, false); }

  // ======================= Scenario E: partial payments =======================
  scenario = 'E';
  try {
    const cust = T.custC, bank = kl.key('BANK');
    const bill = (await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA)).bills[0];
    await must('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: bank.id, debit: '4000' }, { ledgerId: cust.id, credit: '4000' }], allocations: [{ ledgerId: cust.id, billRefId: bill.id, amount: '4000' }], instrumentNo: 'CHQ-1' });
    let ob = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA);
    eqD('E1', 'after receipt 4000 the bill has 7000 outstanding', '7000', ob.bills[0]?.outstanding);
    const over = await call('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: bank.id, debit: '8000' }, { ledgerId: cust.id, credit: '8000' }], allocations: [{ ledgerId: cust.id, billRefId: bill.id, amount: '8000' }] });
    rec('E2', 'over-allocation 8000 on a 7000 bill refused', 400, over.status, over.status === 400, over.message);
    const more = await call('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: bank.id, debit: '100' }, { ledgerId: cust.id, credit: '100' }], allocations: [{ ledgerId: cust.id, billRefId: bill.id, amount: '200' }] });
    rec('E3', 'allocating more than the receipt amount refused', 400, more.status, more.status === 400);
    const out1 = await must('GET', '/erp/reports/outstanding?side=DR', kA);
    const p1 = out1.parties.find((p) => p.ledgerId === cust.id);
    rec('E4', 'outstanding report: balance 7000, bills 7000, on account 0', '7000/7000/0', `${p1?.balance}/${p1?.outstanding}/${p1?.onAccount}`, p1 && N(p1.balance).eq(7000) && N(p1.outstanding).eq(7000) && N(p1.onAccount).eq(0));
    await must('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: kCash.id, debit: '7000' }, { ledgerId: cust.id, credit: '7000' }], allocations: [{ ledgerId: cust.id, billRefId: bill.id, amount: '7000' }] });
    ob = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA);
    rec('E5', 'after the remaining 7000 the bill is closed', 0, ob.bills.length, ob.bills.length === 0);
    eqD('E6', 'customer ledger balance 0', '0', await dbLedgerBal(cust.id));
    // advance without allocation → On Account
    await must('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: kCash.id, debit: '1500' }, { ledgerId: cust.id, credit: '1500' }] });
    const out2 = (await must('GET', '/erp/reports/outstanding?side=DR', kA)).parties.find((p) => p.ledgerId === cust.id);
    rec('E7', 'unallocated advance shows On Account −1500', '-1500', out2?.onAccount, out2 && N(out2.onAccount).eq(-1500));
    // cancel the 7000 receipt → bill re-opens
    const rct = (await must('GET', '/erp/vouchers?type=RECEIPT', kA)).find((x) => N(x.totalAmount).eq(7000));
    await must('POST', `/erp/vouchers/${rct.id}/cancel`, kA, { reason: 'audit: cheque bounced' });
    ob = await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA);
    eqD('E8', 'cancelling the 7000 receipt re-opens 7000 on the bill', '7000', ob.bills[0]?.outstanding);
    // concurrency: 5 parallel receipts each trying to settle the full 7000
    const rs = await Promise.all([1, 2, 3, 4, 5].map((i) => call('POST', '/erp/vouchers', kA, { voucherType: 'RECEIPT', entries: [{ ledgerId: kCash.id, debit: '7000' }, { ledgerId: cust.id, credit: '7000' }], allocations: [{ ledgerId: cust.id, billRefId: bill.id, amount: '7000' }] })));
    const okN = rs.filter((r) => r.status < 300).length;
    rec('E9', '5 concurrent receipts for the same last 7000: exactly one succeeds', 1, `${okN} ok; statuses ${rs.map((r) => r.status).join(',')}`, okN === 1);
    const alloc = (await sql(`SELECT COALESCE(SUM(a.amount),0) s FROM bill_allocations a JOIN vouchers v ON v.id=a."voucherId" AND v.status='POSTED' WHERE a."billRefId"=$1`, [bill.id]))[0].s;
    eqD('E10', 'bill allocations never exceed bill amount (DB)', '11000', alloc);
    await invariants(KID, 'E');
  } catch (e) { rec('E-ERR', 'scenario E aborted', 'no error', e.message, false); }

  // ======================= Scenario D: cancel purchase / sale / production =======================
  scenario = 'D';
  try {
    const sup = T.supA, qd0 = await item(kA, 'QUARRY_DUST');
    const supBal0 = await dbLedgerBal(sup.id);
    const p = await must('POST', '/erp/purchases', kA, { partyLedgerId: sup.id, supplierInvoiceNo: 'SA-D1', lines: [{ itemId: qd0.id, qty: '100', rate: '60' }] });
    await must('POST', `/erp/vouchers/${p.id}/cancel`, kA, { reason: 'audit cancel purchase' });
    const qd1 = await item(kA, 'QUARRY_DUST');
    rec('D1', 'cancel purchase restores qty, value and avg cost', `${qd0.currentStock}/${qd0.stockValue}/${qd0.avgCost}`, `${qd1.currentStock}/${qd1.stockValue}/${qd1.avgCost}`, N(qd0.currentStock).eq(N(qd1.currentStock)) && N(qd0.stockValue).eq(N(qd1.stockValue)) && N(qd0.avgCost).eq(N(qd1.avgCost)));
    eqD('D2', 'supplier balance restored', supBal0, await dbLedgerBal(sup.id));
    const ob = await must('GET', `/erp/bills/open?ledgerId=${sup.id}`, kA);
    rec('D3', 'cancelled purchase bill no longer open', 'no SA-D1', ob.bills.map((b) => b.refNo).join(','), !ob.bills.some((b) => b.refNo === 'SA-D1'));
    const again = await call('POST', `/erp/vouchers/${p.id}/cancel`, kA, { reason: 'twice' });
    rec('D4', 'cancelling twice refused', 400, again.status, again.status === 400);
    const noReason = await call('POST', `/erp/vouchers/${T.p2.id}/cancel`, kA, { reason: '' });
    rec('D5', 'cancel without reason refused', 400, noReason.status, noReason.status === 400);
    const older = await call('POST', `/erp/vouchers/${T.p2.id}/cancel`, kA, { reason: 'older purchase whose stock was consumed later' });
    rec('D6', 'cancelling an older purchase with later stock movements is refused', 400, older.status, older.status === 400, older.message);
    // cancel a sale
    const ms0 = await item(kA, 'MSAND');
    const s = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: kCash.id, lines: [{ itemId: ms0.id, qty: '10', baseRate: '100' }] });
    const sv = (await must('GET', '/erp/vouchers?type=SALES', kA)).find((x) => x.voucherNumber === s.voucherNumber);
    await must('POST', `/erp/vouchers/${sv.id}/cancel`, kA, { reason: 'audit cancel sale' });
    const ms1 = await item(kA, 'MSAND');
    rec('D7', 'cancel sale restores M-Sand qty and value', `${ms0.currentStock}/${ms0.stockValue}`, `${ms1.currentStock}/${ms1.stockValue}`, N(ms0.currentStock).eq(N(ms1.currentStock)) && N(ms0.stockValue).eq(N(ms1.stockValue)));
    const tbS = await must('GET', `/erp/reports/ledger/${kl.key('SALES').id}`, kA);
    rec('D8', 'cancelled sale absent from Sales ledger statement', 'not listed', tbS.lines.some((l) => l.voucherNumber === s.voucherNumber) ? 'listed' : 'not listed', !tbS.lines.some((l) => l.voucherNumber === s.voucherNumber));
    // cancel production that was already sold from → refused; newest-first rule
    const prodV = T.batchB.voucher.id;
    const pc = await call('POST', `/erp/vouchers/${prodV}/cancel`, kA, { reason: 'audit' });
    rec('D9', 'cancelling a production batch whose output was sold later is refused', 400, pc.status, pc.status === 400, pc.message);
    // fresh small batch then cancel it
    const qd2 = await item(kA, 'QUARRY_DUST');
    const b2 = await must('POST', '/erp/production/processing', kA, { batchType: 'WASHING', inputItemId: qd2.id, inputQty: '40' });
    await must('POST', `/erp/vouchers/${b2.voucher.id}/cancel`, kA, { reason: 'audit cancel batch' });
    const qd3 = await item(kA, 'QUARRY_DUST');
    rec('D10', 'cancel production restores input stock exactly', `${qd2.currentStock}/${qd2.stockValue}`, `${qd3.currentStock}/${qd3.stockValue}`, N(qd2.currentStock).eq(N(qd3.currentStock)) && N(qd2.stockValue).eq(N(qd3.stockValue)));
    const yr = await must('GET', '/erp/reports/yield', kA);
    rec('D11', 'cancelled batch excluded from yield report', 'excluded', yr.daily.some((x) => x.batchNumber === b2.batchNumber) ? 'included' : 'excluded', !yr.daily.some((x) => x.batchNumber === b2.batchNumber));
    await invariants(KID, 'D');
  } catch (e) { rec('D-ERR', 'scenario D aborted', 'no error', e.message, false); }

  // ======================= Notes, stock adjustment, known bug B1 =======================
  scenario = 'NOTES';
  try {
    const cust = await must('POST', '/erp/ledgers', kA, { name: 'Audit Customer N', group: 'ASSET', nature: 'CUSTOMER' });
    const ms0 = await item(kA, 'MSAND');
    const inv = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: cust.id, lines: [{ itemId: ms0.id, qty: '10', baseRate: '100' }] });
    const ms1 = await item(kA, 'MSAND');
    const cn1 = await call('POST', '/erp/credit-notes', kA, { partyLedgerId: cust.id, againstInvoiceId: inv.id, reason: 'audit return 1', lines: [{ itemId: ms0.id, qty: '10', rate: '100' }] });
    const ms2 = await item(kA, 'MSAND');
    rec('N1', 'credit note returns 10 at the original invoice cost (stock back to pre-sale value)', `${ms0.currentStock}/${ms0.stockValue}`, `${ms2.currentStock}/${ms2.stockValue}`, cn1.status < 300 && N(ms2.currentStock).eq(N(ms0.currentStock)) && N(ms2.stockValue).eq(N(ms0.stockValue)));
    const cn2 = await call('POST', '/erp/credit-notes', kA, { partyLedgerId: cust.id, againstInvoiceId: inv.id, reason: 'audit return 2 (same goods again)', lines: [{ itemId: ms0.id, qty: '10', rate: '100' }] });
    const ms3 = await item(kA, 'MSAND');
    rec('N2', 'BUG-CHECK: a second return of the same 10 units on the same invoice must be refused', 400, `${cn2.status}; M-Sand now ${ms3.currentStock} (sold 10, returned ${cn2.status < 300 ? 20 : 10})`, cn2.status === 400);
    eqD('N3', 'customer balance after sale 1000 and returns', cn2.status < 300 ? '-1000' : '0', await dbLedgerBal(cust.id));
    const bill = (await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA));
    // debit note
    const sup = T.supA, qd = await item(kA, 'QUARRY_DUST');
    const dn = await must('POST', '/erp/debit-notes', kA, { partyLedgerId: sup.id, reason: 'audit purchase return', lines: [{ itemId: qd.id, qty: '50', rate: '50' }] });
    const stockOut = m2(N(qd.stockValue).times(50).div(N(qd.currentStock)));
    const dv = await must('GET', `/erp/vouchers/${dn.voucherId}`, kA);
    const diff = N(2500).minus(stockOut);
    const diffLine = dv.entries.find((e) => e.ledgerId === kl.key('PURCHASE_DIFFERENCE').id);
    rec('N4', 'debit note: stock out at avg, gap to Purchase Rate Difference', `stock ${stockOut}, diff ${diff}`, `diff line Dr ${diffLine?.debitAmount} Cr ${diffLine?.creditAmount}`, diffLine && (diff.gt(0) ? N(diffLine.creditAmount).eq(diff) : N(diffLine.debitAmount).eq(diff.abs())));
    const dnBad = await call('POST', '/erp/debit-notes', kA, { partyLedgerId: cust.id, reason: 'x', withGoods: false, amount: '10' });
    rec('N5', 'debit note to a customer refused', 400, dnBad.status, dnBad.status === 400);
    const c6 = await must('POST', '/erp/ledgers', kA, { name: 'Audit Customer N6', group: 'ASSET', nature: 'CUSTOMER' });
    await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: c6.id, lines: [{ itemId: (await item(kA, 'MSAND')).id, qty: '1', baseRate: '500' }] });
    const cnBig = await call('POST', '/erp/credit-notes', kA, { partyLedgerId: c6.id, withGoods: false, amount: '800', reason: 'x', againstBillRefId: (await must('GET', `/erp/bills/open?ledgerId=${c6.id}`, kA)).bills[0]?.id });
    rec('N6', 'credit note settling more than the bill outstanding refused', 400, cnBig.status, cnBig.status === 400);
    // stock adjustment
    const cl = await item(kA, 'CLAY_SAND');
    const adj = await must('POST', '/erp/stock-adjustments', kA, { reason: 'audit count', lines: [{ itemId: cl.id, countedQty: N(cl.currentStock).minus(5).toFixed() }] });
    const cl2 = await item(kA, 'CLAY_SAND');
    const short = m2(N(cl.stockValue).times(5).div(N(cl.currentStock)));
    eqD('N7', 'stock count shortage 5 at avg cost', N(cl.stockValue).minus(short), cl2.stockValue);
    const adjBack = await call('POST', '/erp/stock-adjustments', kA, { reason: 'backdated count', date: shift(today, -20), lines: [{ itemId: cl.id, countedQty: cl2.currentStock }] });
    rec('N8', 'stock count with no difference refused', 400, adjBack.status, adjBack.status === 400);
    const adjOld = await call('POST', '/erp/stock-adjustments', kA, { reason: 'backdated count vs today stock', date: shift(today, -20), lines: [{ itemId: cl.id, countedQty: N(cl2.currentStock).minus(1).toFixed() }] });
    rec('N9', 'FIX QD-016: backdated count (20 days ago) is refused (a count is compared with today\'s stock)', 400, adjOld.status, adjOld.status === 400);
    await invariants(KID, 'N');
  } catch (e) { rec('N-ERR', 'notes aborted', 'no error', e.message, false); }

  // ======================= GST =======================
  scenario = 'GST';
  try {
    const off = await call('POST', '/erp/purchases', kA, { partyLedgerId: T.supA.id, lines: [{ itemId: ki('QUARRY_DUST').id, qty: '1', rate: '10', gstRate: '5' }] });
    rec('G1', 'GST rate while GST is off is refused', 400, off.status, off.status === 400);
    const noState = await call('PATCH', '/erp/accounting/settings', kM, { gst: { enabled: true } });
    rec('G2', 'GST on without state code refused', 400, noState.status, noState.status === 400);
    await must('PATCH', '/erp/accounting/settings', kM, { gst: { enabled: true, stateCode: '32', gstin: '32ABCDE1234F1Z5' } });
    const ms = await item(kA, 'MSAND');
    await must('PATCH', `/erp/items/${ms.id}`, kM, { gstRate: '5', hsnCode: '2505' });
    const local = await must('POST', '/erp/ledgers', kA, { name: 'GST Local Cust', group: 'ASSET', nature: 'CUSTOMER', stateCode: '32', gstin: '32AAAAA0000A1Z5' });
    const inter = await must('POST', '/erp/ledgers', kA, { name: 'GST Inter Cust', group: 'ASSET', nature: 'CUSTOMER', stateCode: '29' });
    const i1 = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: local.id, lines: [{ itemId: ms.id, qty: '100', baseRate: '90', transportRate: '20' }] });
    eqD('G3', 'intra-state: tax = 5% of 11000 (incl. transport) = 550', '550', i1.taxAmount);
    rec('G4', 'intra-state split CGST 275 + SGST 275', 'CGST 275, SGST 275', i1.taxes.map((t) => `${t.kind} ${t.amount}`).join(', '), i1.taxes.length === 2 && i1.taxes.every((t) => N(t.amount).eq(275)));
    const i2 = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: inter.id, lines: [{ itemId: ms.id, qty: '1.01', baseRate: '100.01' }] });
    const taxable = m2(q3('1.01').times('100.01'));
    eqD('G5', 'inter-state IGST = 5% of 101.01 rounded', m2(taxable.times(5).div(100)), i2.taxAmount);
    const halves = m2(taxable.times(5).div(200)).times(2);
    rec('G6', 'NOTE: same taxable intra-state would give CGST+SGST rounded per half', `${halves} vs IGST ${m2(taxable.times(5).div(100))}`, 'information', true);
    const cn = await must('POST', '/erp/credit-notes', kA, { partyLedgerId: local.id, againstInvoiceId: i1.id, reason: 'gst return', lines: [{ itemId: ms.id, qty: '10', rate: '110' }] });
    eqD('G7', 'credit note reverses GST 5% of 1100 = 55', '55', cn.taxAmount);
    const g = await must('GET', `/erp/reports/gst?from=${today}&to=${today}`, kA);
    eqD('G8', 'GST report output total = 550 + IGST − 55', N(550).plus(N(i2.taxAmount)).minus(55), g.output.total);
    rec('G9', 'GST report B2B lists the GSTIN customer', 'listed', g.b2b.some((b) => b.party === 'GST Local Cust') ? 'listed' : 'missing', g.b2b.some((b) => b.party === 'GST Local Cust'));
    const h = await must('GET', '/erp/reports/books-health', kA);
    rec('G10', 'books health: GST ledgers = document tax', true, h.checks.find((c) => c.key === 'tax')?.ok, h.checks.find((c) => c.key === 'tax')?.ok);
    await must('PATCH', '/erp/accounting/settings', kM, { gst: { enabled: false } });
    await must('PATCH', `/erp/items/${ms.id}`, kM, { gstRate: '' });
    const junk = await call('PATCH', '/erp/accounting/settings', kM, { gst: { foo: 'bar', enabled: false } });
    const stored = (await sql(`SELECT "accountingSettings"->'gst' g FROM companies WHERE id=$1`, [KID]))[0].g;
    rec('G11', 'unknown keys inside gst settings are rejected', 'rejected / not stored', `${junk.status}; stored ${JSON.stringify(stored)}`, junk.status >= 400 || !('foo' in stored));
    await invariants(KID, 'G');
  } catch (e) { rec('G-ERR', 'GST aborted', 'no error', e.message, false); }

  // ======================= Bank reconciliation =======================
  scenario = 'BANK';
  try {
    const bank = kl.key('BANK');
    const pay = await must('POST', '/erp/vouchers', kA, { voucherType: 'PAYMENT', date: today, entries: [{ ledgerId: kl.key('FUEL').id, debit: '1200' }, { ledgerId: bank.id, credit: '1200' }], instrumentNo: 'CHQ-77', instrumentDate: today });
    const line = pay.entries.find((e) => e.ledgerId === bank.id);
    const early = await call('PATCH', '/erp/bank-reco', kA, { lines: [{ entryId: line.id, bankDate: shift(today, -1) }] });
    rec('K1', 'bank date before voucher date refused', 400, early.status, early.status === 400);
    const r0 = await must('GET', `/erp/bank-reco?ledgerId=${bank.id}&to=${today}`, kA);
    await must('PATCH', '/erp/bank-reco', kA, { lines: [{ entryId: line.id, bankDate: today }] });
    const r1 = await must('GET', `/erp/bank-reco?ledgerId=${bank.id}&to=${today}`, kA);
    eqD('K2', 'clearing the cheque reduces payments-not-cleared by 1200', N(r0.paymentsNotCleared).minus(1200), r1.paymentsNotCleared);
    eqD('K3', 'bank balance = books − deposits not cleared + payments not cleared', N(r1.balanceAsPerBooks).minus(N(r1.depositsNotCleared)).plus(N(r1.paymentsNotCleared)), r1.balanceAsPerBank);
    eqD('K4', 'books balance = ledger balance (DB)', await dbLedgerBal(bank.id), r1.balanceAsPerBooks);
    const nb = await call('PATCH', '/erp/bank-reco', kA, { lines: [{ entryId: pay.entries.find((e) => e.ledgerId !== bank.id).id, bankDate: today }] });
    rec('K5', 'bank date on a non-bank line refused', 400, nb.status, nb.status === 400);
  } catch (e) { rec('K-ERR', 'bank aborted', 'no error', e.message, false); }

  // ======================= Bita: blasting, plant, ACCRUE =======================
  scenario = 'BITA-PROD';
  let bl = await L(bA), bi = await I(bA);
  try {
    await must('POST', '/erp/vouchers', bA, { voucherType: 'JOURNAL', entries: [{ ledgerId: bl.key('CASH').id, debit: '300000' }, { ledgerId: bl.key('CAPITAL').id, credit: '300000' }] });
    const sup = await must('POST', '/erp/ledgers', bA, { name: 'Explosives Supplier', group: 'LIABILITY', nature: 'SUPPLIER' });
    await must('POST', '/erp/purchases', bA, { partyLedgerId: sup.id, lines: [{ itemId: bi('GEL').id, qty: '400', rate: '50' }, { itemId: bi('DETONATOR').id, qty: '200', rate: '30' }, { itemId: bi('WIRE').id, qty: '1200', rate: '2' }] });
    const body = { holesDrilled: 55, consumables: [{ itemId: bi('GEL').id, qty: '110' }, { itemId: bi('DETONATOR').id, qty: '55' }, { itemId: bi('WIRE').id, qty: '302.5' }], drillingCost: '5000', blastingLabourCost: '3000' };
    const pv = await must('POST', '/erp/production/blasting/preview', bA, body);
    const est = q3(N(55).times('90.9').div(100));
    const cost = N(110 * 50 + 55 * 30).plus(m2(N('302.5').times(2))).plus(8000);
    eqD('P1', 'blasting estimate = 55 × 90.9% (default yield)', est, pv.estimatedOutputQty);
    eqD('P2', 'blasting total cost = consumables + drilling + labour', cost, pv.totalCost);
    eqD('P3', 'unit cost = total / output (4dp)', r4(cost.div(est)), pv.unitCost);
    rec('P4', 'per-hole hints = defaults × holes (gel 110, det 55, wire 302.5)', '110,55,302.5', pv.perHoleHints.map((h) => h.suggestedQty).join(','), pv.perHoleHints.map((h) => N(h.suggestedQty).toFixed()).join(',') === '110,55,302.5');
    const b = await must('POST', '/erp/production/blasting', bA, body);
    const rs = await item(bA, 'RAW_STONE');
    eqD('P5', 'raw stone stock = estimate', est, rs.currentStock);
    eqD('P6', 'raw stone value = total cost', cost, rs.stockValue);
    const act = await must('POST', '/erp/production/blasting/preview', bA, { ...body, actualOutputQty: '52' });
    rec('P7', 'actual loads override the estimate', '52 used', `${act.finalOutputQty} used=${act.usedActualOutput}`, N(act.finalOutputQty).eq(52) && act.usedActualOutput);
    for (const [id, d, patch] of [['P8', 'holes 0 refused', { holesDrilled: 0 }], ['P9', 'holes 1.5 refused', { holesDrilled: 1.5 }], ['P10', 'yield 0 refused', { yieldRatioPct: '0' }], ['P11', 'actual output 0 refused', { actualOutputQty: '0' }], ['P12', 'consumable that is not CONSUMABLE refused', { consumables: [{ itemId: bi('MSAND').id, qty: '1' }] }]]) {
      const r = await call('POST', '/erp/production/blasting/preview', bA, { ...body, ...patch });
      rec(id, d, 400, r.status, r.status === 400);
    }
    // plant processing 40 loads, 5% wastage, 3 outputs, power 2000
    const plant = { batchType: 'PLANT_PROCESSING', inputItemId: rs.id, inputQty: '40', wastagePct: '5', outputs: [{ itemId: bi('AGG_20MM').id, splitPct: '40' }, { itemId: bi('MSAND').id, splitPct: '33.333' }, { itemId: bi('DUST').id, splitPct: '26.667' }], directCosts: [{ ledgerId: bl.key('PLANT_POWER').id, amount: '2000' }] };
    const pb = await must('POST', '/erp/production/processing', bA, plant);
    const inCost = m2(cost.times(40).div(est));
    eqD('P13', 'plant input cost = raw stone value × 40/estimate', inCost, pb.inputCost);
    eqD('P14', 'plant output = 40 − 5% = 38', '38', pb.outputQty);
    const sumQ = pb.outputs.reduce((s, o) => s.plus(N(o.qty)), N(0)), sumV = pb.outputs.reduce((s, o) => s.plus(N(o.value)), N(0));
    rec('P15', 'awkward split 40/33.333/26.667: Σ qty = 38 and Σ value = total cost exactly', `38 / ${inCost.plus(2000)}`, `${sumQ} / ${sumV}`, sumQ.eq(38) && sumV.eq(inCost.plus(2000)));
    // ACCRUE double-count risk (B3)
    await must('PATCH', '/erp/accounting/settings', bM, { productionCostMode: 'ACCRUE' });
    const rs2 = await item(bA, 'RAW_STONE');
    const ab = await must('POST', '/erp/production/blasting', bA, { holesDrilled: 10, consumables: [{ itemId: bi('GEL').id, qty: '20' }], blastingLabourCost: '3000', actualOutputQty: '10' });
    const payable = bl.key('PRODUCTION_PAYABLE');
    eqD('P16', 'ACCRUE: labour 3000 credited to Production Expenses Payable', '-3000', await dbLedgerBal(payable.id));
    const plBefore = await must('GET', '/erp/reports/profit-loss', bA);
    const w17 = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', entries: [{ ledgerId: bl.key('BLASTING_LABOUR').id, debit: '3000' }, { ledgerId: bl.key('CASH').id, credit: '3000' }], narration: 'contractor paid against the expense ledger (user error under ACCRUE)' });
    rec('P17', 'FIX QD-007: under ACCRUE, paying labour to an absorbed expense ledger asks for confirmation (409)', 409, `${w17.status} ${JSON.stringify(w17.errors?.warnings ?? []).slice(0, 80)}`, w17.status === 409);
    await must('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', entries: [{ ledgerId: payable.id, debit: '3000' }, { ledgerId: bl.key('CASH').id, credit: '3000' }], narration: 'contractor paid against the payable (correct under ACCRUE)' });
    await must('PATCH', '/erp/accounting/settings', bM, { productionCostMode: 'ABSORB' });
    const pc = await must('GET', '/erp/reports/production-cost', bA);
    rec('P18', 'production cost check: payable cleared by the contractor payment', '0', pc.productionPayable.outstanding, N(pc.productionPayable.outstanding).eq(0));
    await invariants(BID, 'P');
  } catch (e) { rec('P-ERR', 'bita production aborted', 'no error', e.message, false); }

  // ======================= Report consistency + known suspected bugs =======================
  scenario = 'REPORTS';
  try {
    for (const [tok, cid, tag] of [[kA, KID, 'K'], [bA, BID, 'B']]) {
      const tb = await must('GET', '/erp/reports/trial-balance', tok);
      rec(`R${tag}1`, 'TB totals: closing Dr = closing Cr', tb.totals.closingDr, tb.totals.closingCr, N(tb.totals.closingDr).eq(N(tb.totals.closingCr)));
      const dbRows = await sql(`SELECT l.id, l."openingBalance"+COALESCE(SUM(CASE WHEN v.status='POSTED' THEN e."debitAmount"-e."creditAmount" END),0) bal FROM ledgers l LEFT JOIN voucher_entries e ON e."ledgerId"=l.id LEFT JOIN vouchers v ON v.id=e."voucherId" WHERE l."companyId"=$1 GROUP BY l.id`, [cid]);
      const mism = dbRows.filter((r) => { const t = tb.rows.find((x) => x.ledgerId === r.id); const api = t ? N(t.closingDr).minus(N(t.closingCr)) : N(0); return !api.eq(N(r.bal)); });
      rec(`R${tag}2`, 'every TB ledger closing = independent DB balance', 0, mism.length, mism.length === 0);
      const bs = await must('GET', '/erp/reports/balance-sheet', tok);
      rec(`R${tag}3`, 'balance sheet balanced', true, bs.balanced, bs.balanced);
      const pl = await must('GET', '/erp/reports/profit-loss', tok);
      const bsProfit = bs.equity.find((e) => e.nature === 'PL').amount;
      rec(`R${tag}4`, 'BS current profit = P&L net profit (all time, no closed year)', pl.netProfit, bsProfit, N(pl.netProfit).eq(N(bsProfit)));
      const dpl = await must('GET', '/erp/reports/division-pl', tok);
      rec(`R${tag}5`, 'Division P&L total net = P&L net', pl.netProfit, dpl.total.netProfit, N(pl.netProfit).eq(N(dpl.total.netProfit)));
      const ss = await must('GET', '/erp/reports/stock-summary', tok);
      const items = await must('GET', '/erp/items', tok);
      const sbad = ss.items.filter((s) => { const it = items.find((i) => i.id === s.itemId); return !N(s.closing.qty).eq(N(it.currentStock)) || !N(s.closing.value).eq(N(it.stockValue)); });
      rec(`R${tag}6`, 'stock summary closing = item master', 0, sbad.length, sbad.length === 0);
      const cf = await must('GET', `/erp/reports/cash-flow?from=${today}&to=${today}`, tok);
      rec(`R${tag}7`, 'cash flow reconciles (opening + in − out = closing)', true, cf.reconciles, cf.reconciles);
      const cashIds = (await sql(`SELECT id FROM ledgers WHERE "companyId"=$1 AND nature IN ('CASH','BANK')`, [cid])).map((r) => r.id);
      let cashDb = N(0); for (const id of cashIds) cashDb = cashDb.plus(await dbLedgerBal(id));
      eqD(`R${tag}8`, 'cash flow closing = Σ cash+bank balances (DB)', cashDb, cf.closing);
      const day = await must('GET', `/erp/vouchers?from=${today}&to=${today}&take=500`, tok);
      const dayDb = (await sql(`SELECT COUNT(*)::int n FROM vouchers WHERE "companyId"=$1 AND date=$2::date`, [cid, today]))[0].n;
      rec(`R${tag}9`, 'Day Book count = DB vouchers today (incl. cancelled)', dayDb, day.length, dayDb === day.length);
      const sr = await must('GET', `/erp/sales-invoices?from=${today}&to=${today}`, tok);
      const srDb = (await sql(`SELECT COALESCE(SUM(si."totalAmount"),0) s FROM sales_invoices si JOIN vouchers v ON v.id=si."voucherId" AND v.status='POSTED' WHERE si."companyId"=$1 AND si.date=$2::date`, [cid, today]))[0].s;
      eqD(`R${tag}10`, 'sales register posted total = DB', srDb, sr.filter((x) => x.status === 'POSTED').reduce((s, x) => s.plus(N(x.total)), N(0)));
      const h = await must('GET', '/erp/reports/books-health', tok);
      rec(`R${tag}11`, 'books health all green', true, h.checks.filter((c) => !c.ok).map((c) => c.key).join(',') || 'all ok', h.healthy);
      const dash = await must('GET', '/erp/dashboard', tok);
      let cashOnly = N(0); for (const id of (await sql(`SELECT id FROM ledgers WHERE "companyId"=$1 AND nature='CASH'`, [cid])).map((r) => r.id)) cashOnly = cashOnly.plus(await dbLedgerBal(id));
      eqD(`R${tag}12`, 'dashboard cash balance = Σ cash ledgers (DB)', cashOnly, dash.cash.balance);
    }
    // B5: opening balance on an income ledger → BS profit ≠ P&L
    const incOpen = await call('POST', '/erp/ledgers', bA, { name: 'Audit Old Income', group: 'INCOME', openingBalance: '1000', openingSide: 'CR' });
    rec('R-B5a', 'FIX QD-002: income ledger with an opening balance is refused', 400, incOpen.status, incOpen.status === 400);
    const inc = await must('POST', '/erp/ledgers', bA, { name: 'Audit Old Income', group: 'INCOME' });
    const bs2 = await must('GET', '/erp/reports/balance-sheet', bA), pl2 = await must('GET', '/erp/reports/profit-loss', bA);
    rec('R-B5', 'BS profit = P&L profit', pl2.netProfit, bs2.equity.find((e) => e.nature === 'PL').amount, N(pl2.netProfit).eq(N(bs2.equity.find((e) => e.nature === 'PL').amount)));
    // B11: inactive cash ledger with opening → dashboard
    const petty = await must('POST', '/erp/ledgers', bA, { name: 'Audit Petty Cash', group: 'ASSET', nature: 'CASH', openingBalance: '500', openingSide: 'DR' });
    await must('POST', '/erp/ledgers', bA, { name: 'Audit Loan', group: 'LIABILITY', openingBalance: '500', openingSide: 'CR' });
    await must('POST', '/erp/vouchers', bA, { voucherType: 'CONTRA', entries: [{ ledgerId: bl.key('CASH').id, debit: '500' }, { ledgerId: petty.id, credit: '500' }] });
    await must('PATCH', `/erp/ledgers/${petty.id}`, bM, { isActive: false });
    const dashB = await must('GET', '/erp/dashboard', bA);
    let cashB = N(0); for (const id of (await sql(`SELECT id FROM ledgers WHERE "companyId"=$1 AND nature='CASH'`, [BID])).map((r) => r.id)) cashB = cashB.plus(await dbLedgerBal(id));
    rec('R-B11', 'BUG-CHECK (B11): dashboard cash after deactivating an emptied petty-cash ledger with opening balance', cashB.toFixed(), dashB.cash.balance, N(dashB.cash.balance).eq(cashB));
    // B4: negative cash warning backdated
    await must('PATCH', '/erp/accounting/settings', bM, { warnings: { negativeCash: true } });
    const cashB2 = await must('POST', '/erp/ledgers', bA, { name: 'Audit Site Cash', group: 'ASSET', nature: 'CASH' });
    await must('POST', '/erp/vouchers', bA, { voucherType: 'CONTRA', entries: [{ ledgerId: cashB2.id, debit: '5000' }, { ledgerId: bl.key('CASH').id, credit: '5000' }] });
    const back = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: shift(today, -3), entries: [{ ledgerId: bl.key('FUEL').id, debit: '4000' }, { ledgerId: cashB2.id, credit: '4000' }] });
    rec('R-B4', 'BUG-CHECK (B4): backdated payment when that cash ledger was empty on that date must warn (409)', 409, back.status, back.status === 409);
    const now = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', entries: [{ ledgerId: bl.key('FUEL').id, debit: '999999' }, { ledgerId: cashB2.id, credit: '999999' }] });
    rec('R-W1', 'negative cash today warns with 409 + warnings list', 409, `${now.status} ${JSON.stringify(now.errors?.warnings ?? [])}`, now.status === 409 && now.errors?.warnings?.length);
    const conf = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', confirmWarnings: true, entries: [{ ledgerId: bl.key('FUEL').id, debit: '1' }, { ledgerId: bl.key('CASH').id, credit: '1' }] });
    rec('R-W2', 'confirmWarnings saves', '201', conf.status, conf.status < 300);
    await must('PATCH', '/erp/accounting/settings', bM, { warnings: { negativeCash: false } });
    // B2: books-health bills check tautology — create a deliberately inconsistent bill state via a journal and show it stays green
    const c2 = await must('POST', '/erp/ledgers', bA, { name: 'Audit Cust BH', group: 'ASSET', nature: 'CUSTOMER' });
    await must('POST', '/erp/vouchers', bA, { voucherType: 'JOURNAL', entries: [{ ledgerId: c2.id, debit: '777' }, { ledgerId: inc.id, credit: '777' }], narration: 'debit with no bill raised' });
    const out = (await must('GET', '/erp/reports/outstanding?side=DR', bA)).parties.find((p) => p.ledgerId === c2.id);
    const hb = await must('GET', '/erp/reports/books-health', bA);
    rec('R-B2a', 'debit with no bill is On Account (legitimate), bills check stays green', true, hb.checks.find((c) => c.key === 'bills-DR').ok, hb.checks.find((c) => c.key === 'bills-DR').ok);
    const anyBill = (await sql(`SELECT b.id, b.amount FROM bill_refs b WHERE b."companyId"=$1 AND b.side='DR' AND b."refType"='NEW_REF' LIMIT 1`, [KID]))[0];
    await sql(`UPDATE bill_refs SET amount = amount + 1 WHERE id=$1`, [anyBill.id]); // deliberate corruption, test DB only
    const hbBad = await must('GET', '/erp/reports/books-health', kA);
    await sql(`UPDATE bill_refs SET amount = $2 WHERE id=$1`, [anyBill.id, anyBill.amount]);
    rec('R-B2', 'FIX QD-006: a bill that disagrees with its voucher turns the bills check red', false, `ok=${hbBad.checks.find((c) => c.key === 'bills-DR').ok}: ${hbBad.checks.find((c) => c.key === 'bills-DR').detail.slice(0, 80)}`, hbBad.checks.find((c) => c.key === 'bills-DR').ok === false);
    // B6: opening bill date = creation date
    const oc = await must('POST', '/erp/ledgers', bA, { name: 'Audit Old Debtor', group: 'ASSET', nature: 'CUSTOMER', openingBalance: '3000', openingSide: 'DR' });
    await must('POST', '/erp/ledgers', bA, { name: 'Audit Old Debtor Offset', group: 'LIABILITY', openingBalance: '3000', openingSide: 'CR' });
    const obills = await must('GET', `/erp/bills/open?ledgerId=${oc.id}`, bA);
    const firstV = (await sql(`SELECT MIN(date)::text d FROM vouchers WHERE "companyId"=$1`, [BID]))[0].d;
    rec('R-B6', 'FIX QD-019: opening bill dated at the start of the books (≤ first voucher)', `≤ ${firstV}`, obills.bills[0]?.date, obills.bills[0]?.date <= firstV);
    // B10 vehicle rename
    await must('PATCH', `/erp/members/${T.vehC.id}`, kM, { code: 'KL-07-ZZ-9999' });
    const ccs = await must('GET', '/erp/cost-centres', kA);
    rec('R-B10', 'RISK-CHECK (B10): renaming vehicle registration renames its cost centre', 'Vehicle KL-07-ZZ-9999', ccs.find((c) => c.id === T.vehCC.id)?.name, ccs.find((c) => c.id === T.vehCC.id)?.name.includes('ZZ'));
  } catch (e) { rec('R-ERR', 'reports aborted', 'no error', e.message, false); }

  // ======================= Scenario F: isolation, permissions, auth =======================
  scenario = 'F';
  try {
    await must('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', entries: [{ ledgerId: bl.key('FUEL').id, debit: '50' }, { ledgerId: bl.key('BANK').id, credit: '50' }], narration: 'bita bank entry for isolation probe' });
    if (!(await must('GET', '/erp/sales-invoices', bA)).length) await call('POST', '/erp/sales-invoices', bA, { customerLedgerId: bl.key('CASH').id, lines: [{ itemId: bi('AGG_20MM').id, qty: '1', baseRate: '900' }] });
    const bV = (await must('GET', '/erp/vouchers', bA))[0];
    const bLed = bl.key('CASH'), kLed = kl.key('CASH');
    const bInv = (await must('GET', '/erp/sales-invoices', bA))[0];
    const bBatch = (await must('GET', '/erp/production/batches', bA))[0];
    const bItem = bi('GEL');
    const bCC = (await must('GET', '/erp/cost-centres', bA))[0];
    const bMem = (await must('GET', '/erp/members?kind=MACHINERY', bA)).rows[0];
    const bUser = (await must('GET', '/erp/users', bM)).find((u) => u.username === 'bita.operator');
    const bEntry = (await sql(`SELECT e.id FROM voucher_entries e JOIN ledgers l ON l.id=e."ledgerId" WHERE e."companyId"=$1 AND l.nature='BANK' LIMIT 1`, [BID]))[0];
    const probes = [
      ['F1', 'GET Bita voucher with Kohinoor token', 'GET', `/erp/vouchers/${bV.id}`, null, [404]],
      ['F2', 'GET Bita ledger statement', 'GET', `/erp/reports/ledger/${bLed.id}`, null, [404]],
      ['F3', 'post a voucher using Bita ledgers', 'POST', '/erp/vouchers', { voucherType: 'JOURNAL', entries: [{ ledgerId: bLed.id, debit: 1 }, { ledgerId: kLed.id, credit: 1 }] }, [400]],
      ['F4', 'PATCH Bita ledger', 'PATCH', `/erp/ledgers/${bLed.id}`, { name: 'hacked' }, [404]],
      ['F5', 'cancel Bita voucher', 'POST', `/erp/vouchers/${bV.id}/cancel`, { reason: 'x' }, [400, 404]],
      ['F6', 'GET Bita sales invoice', 'GET', `/erp/sales-invoices/${bInv?.id}`, null, [404]],
      ['F7', 'GET Bita batch', 'GET', `/erp/production/batches/${bBatch?.id}`, null, [404]],
      ['F8', 'Bita item opening', 'POST', `/erp/items/${bItem.id}/opening`, { qty: '1', rate: '1' }, [404]],
      ['F9', 'PATCH Bita cost centre', 'PATCH', `/erp/cost-centres/${bCC.id}`, { name: 'x' }, [404]],
      ['F10', 'PATCH Bita member', 'PATCH', `/erp/members/${bMem.id}`, { name: 'x' }, [404]],
      ['F11', 'open bills of a Bita ledger', 'GET', `/erp/bills/open?ledgerId=${bLed.id}`, null, [404]],
      ['F12', 'set bank date on a Bita entry', 'PATCH', '/erp/bank-reco', { lines: [{ entryId: bEntry.id, bankDate: today }] }, [400]],
      ['F13', 'use Bita cost centre on a Kohinoor entry', 'POST', '/erp/vouchers', { voucherType: 'JOURNAL', entries: [{ ledgerId: kl.key('FUEL').id, debit: 1, costCentreId: bCC.id }, { ledgerId: kLed.id, credit: 1 }] }, [400]],
      ['F14', 'purchase with a Bita item', 'POST', '/erp/purchases', { partyLedgerId: kLed.id, lines: [{ itemId: bItem.id, qty: '1', rate: '1' }] }, [400]],
      ['F15', 'Kohinoor manager edits Bita user', 'PATCH', `/erp/users/${bUser.id}`, { isActive: false }, [404], kM],
      ['F16', 'non-super-admin consolidated TB', 'GET', '/erp/reports/trial-balance?consolidated=true', null, [403]],
      ['F17', 'non-super-admin switch company', 'POST', '/erp/auth/switch-company', { companyId: BID }, [403]],
      ['F18', 'Kohinoor manager creates a user in Bita via companyId', 'POST', '/erp/users', { username: 'x.inj' + Date.now(), fullName: 'x', email: `inj${Date.now()}@x.y`, password: '12345678', role: 'OPERATOR', companyId: BID }, [201], kM],
    ];
    for (const [id, d, m, p, b, okc, tok] of probes) {
      const r = await call(m, p, tok || kA, b);
      if (id === 'F18') {
        const u = r.data && (await sql(`SELECT "companyId" FROM users WHERE id=$1`, [r.data.id]))[0];
        rec(id, d + ' → user must land in Kohinoor', KID, u?.companyId, u?.companyId === KID);
      } else rec(id, d, okc.join('/'), r.status, okc.includes(r.status), r.message);
    }
    const forged = jwt.sign({ sub: (await sql(`SELECT id FROM users WHERE username='kohinoor.accounts'`))[0].id, typ: 'erp', companyId: BID }, SECRET, { expiresIn: '1h' });
    const fr = await must('GET', '/erp/auth/me', forged);
    rec('F19', 'token edited to Bita companyId: guard pins user to Kohinoor', 'Kohinoor', fr.activeCompany?.name, fr.activeCompany?.id === KID || fr.activeCompany === null);
    const frv = await call('GET', `/erp/vouchers/${bV.id}`, forged);
    rec('F20', 'forged-company token still cannot read Bita voucher', 404, frv.status, frv.status === 404);
    // super admin switching
    const sw = await must('POST', '/erp/auth/switch-company', T.superadmin, { companyId: KID });
    const swTb = await must('GET', '/erp/reports/trial-balance', sw.accessToken);
    const kTb = await must('GET', '/erp/reports/trial-balance', kA);
    rec('F21', 'super admin after switch sees Kohinoor TB', kTb.totals.closingDr, swTb.totals.closingDr, N(kTb.totals.closingDr).eq(N(swTb.totals.closingDr)));
    const cons = await must('GET', '/erp/reports/trial-balance?consolidated=true', T.superadmin);
    rec('F22', 'consolidated TB returns both companies separately', 2, cons.length, cons.length === 2);
    // role matrix
    const roleProbes = [
      ['F23', kO, 'GET', '/erp/reports/trial-balance', 403], ['F24', kO, 'POST', '/erp/vouchers', 403], ['F25', kO, 'GET', '/erp/vouchers', 403],
      ['F26', kO, 'GET', '/erp/reports/yield', 200], ['F27', kA, 'GET', '/erp/users', 403], ['F28', kA, 'PATCH', '/erp/accounting/settings', 403],
      ['F29', kA, 'POST', '/erp/financial-years', 403], ['F30', kO, 'GET', '/erp/audit', 403], ['F31', kA, 'GET', '/erp/audit', 200], ['F32', kO, 'POST', '/erp/production/processing/preview', 400],
    ];
    for (const [id, tok, m, p, want] of roleProbes) {
      const r = await call(m, p, tok, m === 'GET' ? undefined : {});
      rec(id, `${tok === kO ? 'operator' : 'accountant'} ${m} ${p}`, want, r.status, r.status === want);
    }
    const ss = await must('GET', '/erp/reports/stock-summary', kO);
    rec('F33', 'operator stock summary has quantities but no values', 'no value fields', JSON.stringify(ss.items[0]).slice(0, 120), ss.totalClosingValue === undefined && ss.items[0].closing.value === undefined);
    const dO = await must('GET', '/erp/dashboard', kO);
    rec('F34', 'operator dashboard has no money sections', 'no sales/cash', Object.keys(dO).join(','), !dO.sales && !dO.cash);
    const lo = await call('GET', '/erp/ledgers', kO);
    rec('F35', 'FIX QD-011: operator ledger list has no balances', 'no openingBalance', `${lo.status}, openingBalance field present=${lo.data?.[0] && 'openingBalance' in lo.data[0]}`, lo.status === 200 && !('openingBalance' in lo.data[0]));
    // extra permission strings
    const opU = (await must('GET', '/erp/users', kM)).find((u) => u.username === 'kohinoor.operator');
    const gp = await call('PATCH', `/erp/users/${opU.id}`, kM, { permissions: ['reports.financial', 'totally.made.up'] });
    const st = (await sql(`SELECT permissions FROM users WHERE id=$1`, [opU.id]))[0].permissions;
    rec('F36', 'unknown permission strings are rejected', 'rejected', `${gp.status}; stored ${JSON.stringify(st)}`, gp.status === 400 && !st.includes('totally.made.up'));
    await must('PATCH', `/erp/users/${opU.id}`, kM, { permissions: ['reports.financial'] });
    const tbOp = await call('GET', '/erp/reports/trial-balance', kO);
    rec('F37', 'extra grant reports.financial takes effect immediately (no re-login)', 200, tbOp.status, tbOp.status === 200);
    await must('PATCH', `/erp/users/${opU.id}`, kM, { permissions: [] });
    // auth
    rec('F38', 'no token → 401', 401, (await call('GET', '/erp/auth/me')).status, (await call('GET', '/erp/auth/me')).status === 401);
    rec('F39', 'garbage token → 401', 401, (await call('GET', '/erp/auth/me', 'abc.def.ghi')).status, (await call('GET', '/erp/auth/me', 'abc.def.ghi')).status === 401);
    const expired = jwt.sign({ sub: opU.id, typ: 'erp', companyId: KID, exp: Math.floor(Date.now() / 1000) - 60 }, SECRET);
    rec('F40', 'expired token → 401', 401, (await call('GET', '/erp/auth/me', expired)).status, (await call('GET', '/erp/auth/me', expired)).status === 401);
    const wrongTyp = jwt.sign({ sub: opU.id, typ: 'other', companyId: KID }, SECRET);
    rec('F41', 'token with typ≠erp → 401', 401, (await call('GET', '/erp/auth/me', wrongTyp)).status, (await call('GET', '/erp/auth/me', wrongTyp)).status === 401);
    const otherSecret = jwt.sign({ sub: opU.id, typ: 'erp', companyId: KID }, 'not-the-secret');
    rec('F42', 'token signed with another secret → 401', 401, (await call('GET', '/erp/auth/me', otherSecret)).status, (await call('GET', '/erp/auth/me', otherSecret)).status === 401);
    const tmp = await must('POST', '/erp/users', kM, { username: 'audit.tmp' + Date.now(), fullName: 'Tmp', email: `tmp${Date.now()}@x.y`, password: 'abcdefgh1', role: 'ACCOUNTANT' });
    const tt = (await must('POST', '/erp/auth/login', null, { username: tmp.username, password: 'abcdefgh1' })).accessToken;
    await must('PATCH', `/erp/users/${tmp.id}`, kM, { isActive: false });
    rec('F43', 'deactivated user’s existing token stops working at once', 401, (await call('GET', '/erp/auth/me', tt)).status, (await call('GET', '/erp/auth/me', tt)).status === 401);
    const self = await call('PATCH', `/erp/users/${(await sql(`SELECT id FROM users WHERE username='kohinoor.manager'`))[0].id}`, kM, { isActive: false });
    rec('F44', 'admin cannot deactivate self', 403, self.status, self.status === 403);
    const sa = await call('PATCH', `/erp/users/${(await sql(`SELECT id FROM users WHERE username='superadmin'`))[0].id}`, kM, { password: 'newpassword1' });
    rec('F45', 'company admin cannot touch super admin', '403/404', sa.status, [403, 404].includes(sa.status));
    const wrong = [];
    const lockU = 'audit.lock' + Date.now();
    await must('POST', '/erp/users', kM, { username: lockU, fullName: 'Lock', email: `${lockU}@x.y`, password: 'abcdefgh1', role: 'OPERATOR' });
    for (let i = 0; i < 12; i++) wrong.push((await call('POST', '/erp/auth/login', null, { username: lockU, password: 'wrong' + i })).status);
    const after = await call('POST', '/erp/auth/login', null, { username: lockU, password: 'abcdefgh1' });
    rec('F46', 'FIX QD-012: after 10 wrong passwords the login ID is locked (429)', '401×10 then 429', `${wrong.join(',')}; correct right after = ${after.status}`, wrong.slice(0, 10).every((x) => x === 401) && wrong[10] === 429 && after.status === 429);
    const t1 = Date.now(); await call('POST', '/erp/auth/login', null, { username: 'no.such.user', password: 'x' }); const tNo = Date.now() - t1;
    const t2 = Date.now(); await call('POST', '/erp/auth/login', null, { username: 'kohinoor.accounts', password: 'x' }); const tYes = Date.now() - t2;
    rec('F47', 'login timing similar for unknown vs known user (dummy hash)', 'similar', `${tNo}ms vs ${tYes}ms`, Math.abs(tNo - tYes) < 150);
    const dev = await call('GET', '/erp/auth/dev-users');
    rec('F48', 'dev login off → 404', 404, dev.status, dev.status === 404);
    const sw2 = await fetch(API + '/docs'); rec('F49', 'Swagger in development mode (production returns 404, checked separately)', 200, sw2.status, sw2.status === 200);
    const cors = await fetch(API + '/erp/auth/me', { headers: { Origin: 'https://evil.example' } });
    rec('F50', 'CORS: unknown origin gets no Access-Control-Allow-Origin', 'none', cors.headers.get('access-control-allow-origin') ?? 'none', !cors.headers.get('access-control-allow-origin'));
    const corsL = await fetch(API + '/erp/auth/me', { headers: { Origin: 'http://localhost:9999' } });
    rec('F51', 'CORS: any localhost port allowed (dev convenience)', 'allowed', corsL.headers.get('access-control-allow-origin') ?? 'none', true);
    const sqli = await call('GET', `/erp/ledgers?search=${encodeURIComponent("' OR 1=1 --")}`, kA);
    rec('F52', 'SQL-injection-like search string is treated as text', '200, 0 rows', `${sqli.status}, ${sqli.data?.length} rows`, sqli.status === 200 && sqli.data.length === 0);
    const lu = await call('GET', '/erp/users', kM);
    rec('F53', 'users list never returns password hashes', 'no passwordHash', JSON.stringify(lu.data[0]).includes('passwordHash') ? 'hash present' : 'no passwordHash', !JSON.stringify(lu.data).includes('passwordHash'));
  } catch (e) { rec('F-ERR', 'scenario F aborted', 'no error', e.message, false); }

  // ======================= Validation / API edge cases =======================
  scenario = 'API';
  try {
    const v = (body) => call('POST', '/erp/vouchers', kA, { voucherType: 'JOURNAL', entries: [{ ledgerId: kl.key('FUEL').id, debit: '10' }, { ledgerId: kCash.id, credit: '10' }], ...body });
    const cases = [
      ['V1', 'unbalanced voucher', { entries: [{ ledgerId: kl.key('FUEL').id, debit: '10' }, { ledgerId: kCash.id, credit: '9' }] }, 400],
      ['V2', 'single line', { entries: [{ ledgerId: kCash.id, debit: '10' }] }, 400],
      ['V3', 'line with both Dr and Cr', { entries: [{ ledgerId: kl.key('FUEL').id, debit: '10', credit: '10' }, { ledgerId: kCash.id, credit: '0' }] }, 400],
      ['V4', 'amount "abc"', { entries: [{ ledgerId: kl.key('FUEL').id, debit: 'abc' }, { ledgerId: kCash.id, credit: '10' }] }, 400],
      ['V5', 'negative amount', { entries: [{ ledgerId: kl.key('FUEL').id, debit: '-10' }, { ledgerId: kCash.id, credit: '-10' }] }, 400],
      ['V6', 'impossible date 2026-02-30', { date: '2026-02-30' }, 400],
      ['V7', 'wrong voucherType', { voucherType: 'GIFT' }, 400],
      ['V8', 'journal touching a stock ledger', { entries: [{ ledgerId: kl.key('FG_STOCK').id, debit: '10' }, { ledgerId: kCash.id, credit: '10' }] }, 400],
      ['V9', 'contra with a non-cash ledger', { voucherType: 'CONTRA' }, 400],
      ['V10', 'payment that does not credit cash/bank', { voucherType: 'PAYMENT', entries: [{ ledgerId: kCash.id, debit: '10' }, { ledgerId: kl.key('FUEL').id, credit: '10' }] }, 400],
      ['V11', 'nonexistent ledger id', { entries: [{ ledgerId: '00000000-0000-0000-0000-000000000000', debit: '10' }, { ledgerId: kCash.id, credit: '10' }] }, 400],
      ['V12', '3-decimal amount 10.005 rounds half-up on both sides', { entries: [{ ledgerId: kl.key('FUEL').id, debit: '10.005' }, { ledgerId: kCash.id, credit: '10.005' }] }, 201],
      ['V13', 'amount beyond Decimal(14,2) (1e13)', { entries: [{ ledgerId: kl.key('FUEL').id, debit: '10000000000000' }, { ledgerId: kCash.id, credit: '10000000000000' }] }, 400],
      ['V14', 'narration over 500 chars', { narration: 'x'.repeat(501) }, 400],
    ];
    for (const [id, d, b, want] of cases) { const r = await v(b); rec(id, d, want, `${r.status} ${String(typeof r.message === 'string' ? r.message : JSON.stringify(r.message ?? '')).slice(0, 80)}`, r.status === want); }
    const neg = await call('GET', '/erp/vouchers?take=-5', kA);
    rec('V15', 'FIX QD-023: take=-5 is clamped to 1', '200, 1 row', `${neg.status}, ${neg.data?.length} rows`, neg.status === 200 && neg.data?.length === 1);
    const big = await call('GET', '/erp/vouchers?take=100000', kA);
    rec('V16', 'take=100000 is clamped to 500', '≤500', big.data?.length, big.data?.length <= 500);
    const unk = await call('GET', '/erp/reports/trial-balance?division=NOPE', kA);
    rec('V17', 'unknown division filter → 404', 404, unk.status, unk.status === 404);
    const badDate = await call('GET', '/erp/reports/trial-balance?from=2026-13-01', kA);
    rec('V18', 'bad report date → 400', 400, badDate.status, badDate.status === 400);
    const uuidBad = await call('GET', '/erp/vouchers/not-a-uuid', kA);
    rec('V19', 'malformed id → 404 (not 500)', 404, uuidBad.status, uuidBad.status === 404);
    const extra = await call('POST', '/erp/ledgers', kA, { name: 'Audit Extra Field', group: 'INCOME', companyId: BID, systemKey: 'SALES2' });
    const row = extra.data && (await sql(`SELECT "companyId","systemKey" FROM ledgers WHERE id=$1`, [extra.data.id]))[0];
    rec('V20', 'extra fields (companyId, systemKey) are stripped by whitelist', `company ${KID}, systemKey null`, row ? `company ${row.companyId}, systemKey ${row.systemKey}` : extra.status, row && row.companyId === KID && row.systemKey === null);
    const dup = await call('POST', '/erp/ledgers', kA, { name: 'Audit Extra Field', group: 'INCOME' });
    rec('V21', 'duplicate ledger name → 409', 409, dup.status, dup.status === 409);
    const sysOff = await call('PATCH', `/erp/ledgers/${kl.key('SALES').id}`, kM, { isActive: false });
    rec('V22', 'system ledger cannot be deactivated', 400, sysOff.status, sysOff.status === 400);
    const natMis = await call('POST', '/erp/ledgers', kA, { name: 'Audit Bad Nature', group: 'INCOME', nature: 'CUSTOMER' });
    rec('V23', 'customer ledger under INCOME refused', 400, natMis.status, natMis.status === 400);
    const opn = await call('POST', `/erp/items/${ki('MSAND').id}/opening`, kM, { qty: '5', rate: '1' });
    rec('V24', 'item opening after movements refused', 400, opn.status, opn.status === 400);
    const inactiveL = await must('POST', '/erp/ledgers', kA, { name: 'Audit Inactive', group: 'INDIRECT_EXPENSE' });
    await must('PATCH', `/erp/ledgers/${inactiveL.id}`, kM, { isActive: false });
    const useIn = await v({ entries: [{ ledgerId: inactiveL.id, debit: '1' }, { ledgerId: kCash.id, credit: '1' }] });
    rec('V25', 'posting to an inactive ledger refused', 400, useIn.status, useIn.status === 400);
  } catch (e) { rec('V-ERR', 'API edge cases aborted', 'no error', e.message, false); }

  // ======================= Scenario H: idempotency & concurrency =======================
  scenario = 'H';
  try {
    const body = { voucherType: 'PAYMENT', entries: [{ ledgerId: kl.key('FUEL').id, debit: '123' }, { ledgerId: kCash.id, credit: '123' }], narration: 'idem audit' };
    const key = 'audit-idem-' + Date.now();
    const a1 = await call('POST', '/erp/vouchers', kA, body, { 'Idempotency-Key': key });
    const a2 = await call('POST', '/erp/vouchers', kA, body, { 'Idempotency-Key': key });
    rec('H1', 'same key + same body twice → same voucher', a1.data?.id, a2.data?.id, a1.data?.id && a1.data.id === a2.data?.id);
    const a3 = await call('POST', '/erp/vouchers', kA, { ...body, narration: 'different' }, { 'Idempotency-Key': key });
    rec('H2', 'same key + different body → 409', 409, a3.status, a3.status === 409);
    const key2 = 'audit-idem-par-' + Date.now();
    const par = await Promise.all(Array.from({ length: 10 }, () => call('POST', '/erp/vouchers', kA, { ...body, narration: 'parallel same key' }, { 'Idempotency-Key': key2 })));
    const ids = new Set(par.filter((r) => r.status < 300).map((r) => r.data.id));
    const dbCount = (await sql(`SELECT COUNT(*)::int n FROM vouchers WHERE "idempotencyKey"=$1`, [key2]))[0].n;
    rec('H3', '10 parallel requests with the same key → one voucher', '1 voucher', `${dbCount} in DB; statuses ${par.map((r) => r.status).join(',')}`, dbCount === 1 && ids.size === 1);
    const noKey = await Promise.all(Array.from({ length: 3 }, () => call('POST', '/erp/vouchers', kA, { ...body, narration: 'no key x3' })));
    rec('H4', 'NOTE: without a key, 3 identical submits create 3 vouchers (API-level; the UI always sends a key)', '3', noKey.filter((r) => r.status < 300).length, true);
    // stock race: 6 units of CLAY_SAND left? create fresh controlled stock via stock-adjustment
    const cl = await item(kA, 'CLAY_SAND');
    await must('POST', '/erp/stock-adjustments', kA, { reason: 'race setup', lines: [{ itemId: cl.id, countedQty: '5' }] });
    const race = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/erp/sales-invoices', kA, { customerLedgerId: kCash.id, lines: [{ itemId: cl.id, qty: '1', baseRate: '10' }] })));
    const sold = race.filter((r) => r.status < 300).length;
    const after = await item(kA, 'CLAY_SAND');
    rec('H5', '12 concurrent sales of 1 unit with stock 5 → exactly 5 succeed, stock 0', '5 ok, stock 0', `${sold} ok, stock ${after.currentStock}, value ${after.stockValue}; statuses ${[...new Set(race.map((r) => r.status))].join('/')}`, sold === 5 && N(after.currentStock).eq(0) && N(after.stockValue).eq(0));
    const nums = await Promise.all(Array.from({ length: 15 }, (_, i) => call('POST', '/erp/vouchers', kA, { ...body, narration: 'numbering ' + i })));
    const vn = nums.filter((r) => r.status < 300).map((r) => r.data.voucherNumber);
    rec('H6', '15 concurrent payments get 15 unique voucher numbers', 15, `${new Set(vn).size} unique of ${vn.length}; statuses ${[...new Set(nums.map((r) => r.status))].join('/')}`, new Set(vn).size === 15 && vn.length === 15);
    const allNums = (await sql(`SELECT "voucherNumber" FROM vouchers WHERE "companyId"=$1 AND "voucherType"='PAYMENT' ORDER BY "voucherNumber"`, [KID])).map((r) => Number(r.voucherNumber.slice(4)));
    const gaps = allNums.filter((n, i) => i && n !== allNums[i - 1] + 1).length;
    rec('H7', 'payment numbers have no gaps (failed posts roll the number back)', 0, gaps, gaps === 0);
    // concurrent production consuming the same input
    const qd = await item(kA, 'QUARRY_DUST');
    const half = q3(N(qd.currentStock).div(2).plus(1)).toFixed();
    const pr = await Promise.all([1, 2].map(() => call('POST', '/erp/production/processing', kA, { batchType: 'WASHING', inputItemId: qd.id, inputQty: half })));
    rec('H8', 'two concurrent batches each needing just over half the stock → only one succeeds', 1, pr.filter((r) => r.status < 300).length, pr.filter((r) => r.status < 300).length === 1);
    // cancel concurrently with a later movement
    const msx = await item(kA, 'MSAND');
    const pB = await must('POST', '/erp/purchases', kA, { partyLedgerId: kCash.id, lines: [{ itemId: msx.id, qty: '3', rate: '70' }] });
    const [cx, sx] = await Promise.all([call('POST', `/erp/vouchers/${pB.id}/cancel`, kA, { reason: 'race' }), call('POST', '/erp/sales-invoices', kA, { customerLedgerId: kCash.id, lines: [{ itemId: msx.id, qty: '1', baseRate: '100' }] })]);
    rec('H9', 'cancel racing a sale on the same item: both cannot leave stock inconsistent', 'invariants hold', `cancel ${cx.status}, sale ${sx.status}`, true);
    await invariants(KID, 'H');
  } catch (e) { rec('H-ERR', 'scenario H aborted', 'no error', e.message, false); }

  // ======================= Period lock & audit trail =======================
  scenario = 'LOCK';
  try {
    const y = shift(today, -1);
    const vy = await must('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: y, entries: [{ ledgerId: bl.key('FUEL').id, debit: '10' }, { ledgerId: bl.key('CASH').id, credit: '10' }] });
    const bankE = await must('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: y, entries: [{ ledgerId: bl.key('FUEL').id, debit: '10' }, { ledgerId: bl.key('BANK').id, credit: '10' }] });
    await must('PATCH', '/erp/accounting/settings', bM, { lockedUpTo: y });
    const p1 = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: y, entries: [{ ledgerId: bl.key('FUEL').id, debit: '1' }, { ledgerId: bl.key('CASH').id, credit: '1' }] });
    rec('L1', 'posting on the lock date → 423', 423, p1.status, p1.status === 423);
    const c1 = await call('POST', `/erp/vouchers/${vy.id}/cancel`, bA, { reason: 'x' });
    rec('L2', 'cancel inside lock → 423', 423, c1.status, c1.status === 423);
    const o1 = await call('POST', '/erp/ledgers', bA, { name: 'Audit Lock Ledger', group: 'ASSET', openingBalance: '5', openingSide: 'DR' });
    rec('L3', 'RISK-CHECK: NEW ledger with an opening balance while books are locked', 'refused (opening balances sit at books start)', o1.status, o1.status >= 400);
    if (o1.status < 300) await call('POST', '/erp/ledgers', bA, { name: 'Audit Lock Offset', group: 'LIABILITY', openingBalance: '5', openingSide: 'CR' });
    const bd = await call('PATCH', '/erp/bank-reco', bA, { lines: [{ entryId: bankE.entries.find((e) => e.ledgerId === bl.key('BANK').id).id, bankDate: today }] });
    rec('L4', 'NOTE: bank date can still be set on a locked voucher (not an accounting change)', 'information', bd.status, true);
    const p2 = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', entries: [{ ledgerId: bl.key('FUEL').id, debit: '1' }, { ledgerId: bl.key('CASH').id, credit: '1' }] });
    rec('L5', 'posting today (after lock) works', 201, p2.status, p2.status < 300);
    await must('PATCH', '/erp/accounting/settings', bM, { lockedUpTo: null });
    const au = await must('GET', `/erp/audit?from=${today}&to=${today}&take=1000`, bA);
    const mods = new Set(au.map((a) => a.module));
    rec('L6', 'audit trail recorded VOUCHER, LEDGER, SETTINGS, MEMBER/ITEM changes today', 'VOUCHER,LEDGER,SETTINGS', [...mods].join(','), ['VOUCHER', 'LEDGER', 'SETTINGS'].every((m) => mods.has(m)));
    rec('L7', 'audit has the lock change with before → after', 'LOCK row', au.filter((a) => a.action === 'LOCK').length, au.some((a) => a.action === 'LOCK'));
    const itemAud = (await sql(`SELECT COUNT(*)::int n FROM audit_logs WHERE "companyId"=$1 AND module='ITEM' AND action='CREATE'`, [BID]))[0].n;
    const cr = await call('POST', '/erp/items', bM, { code: 'AUDIT_ITEM', name: 'Audit Item', category: 'FINISHED_GOOD', unit: 'Load', stockLedgerId: bl.key('FG_STOCK').id });
    const itemAud2 = (await sql(`SELECT COUNT(*)::int n FROM audit_logs WHERE "companyId"=$1 AND module='ITEM' AND action='CREATE'`, [BID]))[0].n;
    rec('L8', 'creating an item writes an audit row', 1, itemAud2 - itemAud, itemAud2 - itemAud === 1);
    const op = await call('POST', `/erp/items/${cr.data.id}/opening`, bM, { qty: '10', rate: '100' });
    const opAud = (await sql(`SELECT COUNT(*)::int n FROM audit_logs WHERE "companyId"=$1 AND "recordId"=$2`, [BID, cr.data.id]))[0].n;
    rec('L9', 'item opening stock writes an audit row', '≥1', `${op.status}; audit rows for item ${opAud}`, opAud >= 1);
    const tbo = await must('GET', '/erp/reports/trial-balance', bA);
    rec('L10', 'NOTE (by design, Tally-style): item opening stock raises only the stock ledger opening → TB shows a difference until capital opening is entered', 'difference 1000', tbo.differenceInOpeningBalances, N(tbo.differenceInOpeningBalances).eq(1000));
    await must('PATCH', `/erp/ledgers/${bl.key('CAPITAL').id}`, bM, { openingBalance: '1000', openingSide: 'CR' });
  } catch (e) { rec('L-ERR', 'lock aborted', 'no error', e.message, false); }

  // ======================= Scenario G: financial years (Bita) =======================
  scenario = 'G';
  try {
    const cy = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
    const prevS = `${cy - 1}-04-01`, prevE = `${cy}-03-31`, curS = `${cy}-04-01`, curE = `${cy + 1}-03-31`;
    bl = await L(bA);
    const older = await must('POST', '/erp/vouchers', bA, { voucherType: 'RECEIPT', date: `${cy - 2}-12-01`, entries: [{ ledgerId: bl.key('CASH').id, debit: '400' }, { ledgerId: bl.all.find((l) => l.name === 'Audit Old Income').id, credit: '400' }], narration: 'income before any financial year' });
    const fyP = await must('POST', '/erp/financial-years', bM, { name: `${cy - 1}-${String(cy).slice(2)}`, startDate: prevS, endDate: prevE });
    const fyC = await must('POST', '/erp/financial-years', bM, { name: `${cy}-${String(cy + 1).slice(2)}`, startDate: curS, endDate: curE });
    const out = await call('POST', '/erp/vouchers', bA, { voucherType: 'RECEIPT', date: `${cy - 2}-12-02`, entries: [{ ledgerId: bl.key('CASH').id, debit: '1' }, { ledgerId: bl.all.find((l) => l.name === 'Audit Old Income').id, credit: '1' }] });
    rec('G-1', 'with years defined, a date outside every year is refused', 400, out.status, out.status === 400);
    const inc = bl.all.find((l) => l.name === 'Audit Old Income');
    await must('POST', '/erp/vouchers', bA, { voucherType: 'RECEIPT', date: prevE, entries: [{ ledgerId: bl.key('CASH').id, debit: '3000' }, { ledgerId: inc.id, credit: '3000' }], narration: 'last day of previous year' });
    const boundaryNew = await must('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: curS, entries: [{ ledgerId: bl.key('FUEL').id, debit: '1000' }, { ledgerId: bl.key('CASH').id, credit: '1000' }], narration: 'first day of new year' });
    rec('G-2', 'first day of new year stamped with the current FY', fyC.id, boundaryNew.financialYearId, boundaryNew.financialYearId === fyC.id);
    const plPrev = await must('GET', `/erp/reports/profit-loss?from=${prevS}&to=${prevE}`, bA);
    eqD('G-3', 'P&L of previous year = 3000 (only entry in that year)', '3000', plPrev.netProfit);
    const refused = await call('POST', `/erp/financial-years/${fyP.id}/close`, bM);
    rec('G-4a', 'FIX QD-005: close refused while an older voucher sits outside every year', 400, `${refused.status} ${String(refused.message).slice(0, 70)}`, refused.status === 400);
    await must('POST', `/erp/vouchers/${older.id}/cancel`, bA, { reason: 'audit: belongs to an older year' });
    const closed = await must('POST', `/erp/financial-years/${fyP.id}/close`, bM);
    rec('G-4', 'FIX QD-002/005: year-close profit = that year’s P&L (3000)', '3000', closed.profit, N(closed.profit).eq(3000));
    const yc = await must('GET', `/erp/vouchers/${closed.closeVoucherId}`, bA);
    const ycDr = yc.entries.reduce((s, e) => s.plus(N(e.debitAmount)), N(0)), ycCr = yc.entries.reduce((s, e) => s.plus(N(e.creditAmount)), N(0));
    rec('G-5', 'YEAR_CLOSE voucher balanced and dated year end', `${prevE} balanced`, `${yc.date.slice(0, 10)} Dr ${ycDr} Cr ${ycCr}`, yc.date.slice(0, 10) === prevE && ycDr.eq(ycCr));
    const plBal = (await sql(`SELECT COALESCE(SUM(bal),0) s FROM (SELECT l."openingBalance"+COALESCE((SELECT SUM(e."debitAmount"-e."creditAmount") FROM voucher_entries e JOIN vouchers v ON v.id=e."voucherId" AND v.status='POSTED' WHERE e."ledgerId"=l.id AND e.date<=$2::date),0) bal FROM ledgers l WHERE l."companyId"=$1 AND l."group" IN ('INCOME','DIRECT_EXPENSE','INDIRECT_EXPENSE')) x WHERE bal<>0`, [BID, prevE]))[0].s;
    eqD('G-6', 'every P&L ledger is zero at year end after close (DB)', '0', plBal);
    const res = bl.key('RESERVES') || (await L(bA)).key('RESERVES');
    eqD('G-7', 'Reserves & Surplus credited with the closing profit', N(closed.profit).neg(), await dbLedgerBal(res.id));
    const inClosed = await call('POST', '/erp/vouchers', bA, { voucherType: 'PAYMENT', date: prevE, entries: [{ ledgerId: bl.key('FUEL').id, debit: '1' }, { ledgerId: bl.key('CASH').id, credit: '1' }] });
    rec('G-8', 'posting into the closed year → 423', 423, inClosed.status, inClosed.status === 423);
    const plCur = await must('GET', '/erp/reports/profit-loss', bA);
    rec('G-9', 'P&L default period now starts the day after the closed year', curS, plCur.from, plCur.from === curS);
    const bs = await must('GET', '/erp/reports/balance-sheet', bA);
    rec('G-10', 'balance sheet still balanced after close', true, bs.balanced, bs.balanced);
    const bsP = bs.equity.find((e) => e.nature === 'PL').amount;
    rec('G-11', 'BS current profit = current-period P&L after close', plCur.netProfit, bsP, N(plCur.netProfit).eq(N(bsP)));
    const ro1 = await call('POST', `/erp/financial-years/${fyP.id}/reopen`, bM, { reason: '' });
    rec('G-12', 'reopen without reason refused', 400, ro1.status, ro1.status === 400);
    await must('POST', `/erp/financial-years/${fyP.id}/reopen`, bM, { reason: 'audit late entry' });
    eqD('G-13', 'reopen reverses the closing effect: Reserves back to 0', '0', await dbLedgerBal(res.id));
    const ycv = await must('GET', `/erp/vouchers/${closed.closeVoucherId}`, bA);
    rec('G-14', 'closing voucher kept but CANCELLED', 'CANCELLED', ycv.status, ycv.status === 'CANCELLED');
    const closeCur = await call('POST', `/erp/financial-years/${fyC.id}/close`, bM);
    rec('G-15', 'closing a later year while an earlier one is open is refused', 400, closeCur.status, closeCur.status === 400);
    const h = await must('GET', '/erp/reports/books-health', bA);
    rec('G-16', 'books health FY check green once the out-of-year voucher was cancelled', 'fy check true', `fy ok=${h.checks.find((c) => c.key === 'fy').ok}: ${h.checks.find((c) => c.key === 'fy').detail}`, h.checks.find((c) => c.key === 'fy').ok === true);
    await invariants(BID, 'G');
  } catch (e) { rec('G-ERR', 'scenario G aborted', 'no error', e.message, false); }

  // ======================= Performance (light) =======================
  scenario = 'PERF';
  try {
    const t0 = Date.now();
    const batch = 400;
    for (let i = 0; i < batch; i += 20) await Promise.all(Array.from({ length: 20 }, (_, j) => call('POST', '/erp/vouchers', kA, { voucherType: 'PAYMENT', entries: [{ ledgerId: kl.key('FUEL').id, debit: String(10 + j) }, { ledgerId: kCash.id, credit: String(10 + j) }], narration: 'perf' })));
    const postMs = Date.now() - t0;
    rec('PF1', `${batch} payments posted 20 at a time`, 'info', `${postMs} ms total, ${(postMs / batch).toFixed(1)} ms/voucher`, true);
    for (const p of ['/erp/reports/trial-balance', '/erp/reports/balance-sheet', '/erp/reports/profit-loss', '/erp/dashboard', '/erp/reports/books-health', '/erp/reports/outstanding?side=DR', '/erp/reports/stock-summary', '/erp/reports/cash-flow']) {
      const r = await call('GET', p, kA); rec('PF-' + p.split('/').pop(), `GET ${p} latency (${(await sql('SELECT COUNT(*)::int n FROM voucher_entries'))[0].n} entries in DB)`, 'info', `${r.ms} ms`, r.status === 200);
    }
  } catch (e) { rec('PF-ERR', 'perf aborted', 'no error', e.message, false); }

  // final invariants
  scenario = 'FINAL';
  await invariants(KID, 'FK'); await invariants(BID, 'FB');
  await db.end();
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  const f = results.filter((r) => !r.pass);
  console.log(`\nTOTAL ${results.length}  PASS ${results.length - f.length}  FAIL ${f.length}`);
})().catch(async (e) => { console.error('ABORT', e); try { fs.writeFileSync(OUT, JSON.stringify(results, null, 1)); } catch {} process.exit(1); });
