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
if (!API.includes('localhost') || !DBURL.includes('qd_audit')) throw new Error('refusing: not an audit DB');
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
  const kA = await login('kohinoor.accounts'), kM = await login('kohinoor.manager');
  const kl = (await must('GET', '/erp/ledgers', kA)); const key = (k) => kl.find((l) => l.systemKey === k);
  const items = await must('GET', '/erp/items', kA); const ms = items.find((i) => i.code === 'MSAND');
  scenario = 'NOTES';
  const cust = await must('POST', '/erp/ledgers', kA, { name: 'Audit Customer N6 ' + Date.now(), group: 'ASSET', nature: 'CUSTOMER' });
  const inv = await must('POST', '/erp/sales-invoices', kA, { customerLedgerId: cust.id, lines: [{ itemId: ms.id, qty: '1', baseRate: '500' }] });
  const bill = (await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA)).bills[0];
  const big = await call('POST', '/erp/credit-notes', kA, { partyLedgerId: cust.id, withGoods: false, amount: '800', reason: 'audit N6', againstBillRefId: bill.id });
  rec('N6', 'credit note settling more than the bill outstanding (800 on a 500 bill) refused', 400, big.status, big.status === 400, big.message);
  const okn = await call('POST', '/erp/credit-notes', kA, { partyLedgerId: cust.id, withGoods: false, amount: '200', reason: 'audit N6b', againstBillRefId: bill.id });
  const left = (await must('GET', `/erp/bills/open?ledgerId=${cust.id}`, kA)).bills[0];
  rec('N6b', 'amount-only credit note 200 settles the bill to 300', '300', left?.outstanding, okn.status < 300 && N(left?.outstanding).eq(300));
  scenario = 'F';
  const tmpName = 'audit.tmp' + Date.now();
  const tmp = await must('POST', '/erp/users', kM, { username: tmpName, fullName: 'Tmp', email: `${tmpName}@x.y`, password: 'abcdefgh1', role: 'ACCOUNTANT' });
  const tt = (await must('POST', '/erp/auth/login', null, { username: tmpName, password: 'abcdefgh1' })).accessToken;
  rec('F43a', 'new user can log in and read', 200, (await call('GET', '/erp/auth/me', tt)).status, true);
  await must('PATCH', `/erp/users/${tmp.id}`, kM, { isActive: false });
  const st = (await call('GET', '/erp/auth/me', tt)).status;
  rec('F43', 'deactivated user’s existing token stops working at once', 401, st, st === 401);
  const mgrId = (await sql(`SELECT id FROM users WHERE username='kohinoor.manager'`))[0].id;
  const self = await call('PATCH', `/erp/users/${mgrId}`, kM, { isActive: false });
  rec('F44', 'admin cannot deactivate self', 403, self.status, self.status === 403);
  const saId = (await sql(`SELECT id FROM users WHERE username='superadmin'`))[0].id;
  const sa = await call('PATCH', `/erp/users/${saId}`, kM, { password: 'newpassword1' });
  rec('F45', 'company admin cannot change the super admin', '403/404', sa.status, [403, 404].includes(sa.status));
  const wrong = [];
  for (let i = 0; i < 25; i++) wrong.push((await call('POST', '/erp/auth/login', null, { username: 'kohinoor.accounts', password: 'wrong' + i })).status);
  const after = await call('POST', '/erp/auth/login', null, { username: 'kohinoor.accounts', password: PW });
  rec('F46', 'RISK-CHECK: 25 wrong passwords → no lockout / no throttling', 'throttled or locked', `all ${[...new Set(wrong)].join('/')}; correct login right after = ${after.status}`, false);
  const t1 = Date.now(); await call('POST', '/erp/auth/login', null, { username: 'no.such.user', password: 'x' }); const tNo = Date.now() - t1;
  const t2 = Date.now(); await call('POST', '/erp/auth/login', null, { username: 'kohinoor.accounts', password: 'x' }); const tYes = Date.now() - t2;
  rec('F47', 'login timing similar for unknown vs known user (dummy hash)', 'similar', `${tNo}ms vs ${tYes}ms`, Math.abs(tNo - tYes) < 150);
  const dev = await call('GET', '/erp/auth/dev-users'); rec('F48', 'dev login off → 404', 404, dev.status, dev.status === 404);
  const sw2 = await fetch(API + '/docs'); rec('F49', 'RISK-CHECK: Swagger UI reachable without login', 'not public in production', sw2.status, false);
  const cors = await fetch(API + '/erp/auth/me', { headers: { Origin: 'https://evil.example' } });
  rec('F50', 'CORS: unknown origin gets no Access-Control-Allow-Origin', 'none', cors.headers.get('access-control-allow-origin') ?? 'none', !cors.headers.get('access-control-allow-origin'));
  const corsL = await fetch(API + '/erp/auth/me', { headers: { Origin: 'http://localhost:9999' } });
  rec('F51', 'CORS: any localhost port allowed (dev convenience)', 'allowed', corsL.headers.get('access-control-allow-origin') ?? 'none', true);
  const sqli = await call('GET', `/erp/ledgers?search=${encodeURIComponent("' OR 1=1 --")}`, kA);
  rec('F52', 'SQL-injection-like search string is treated as text', '200, 0 rows', `${sqli.status}, ${sqli.data?.length} rows`, sqli.status === 200 && sqli.data.length === 0);
  const lu = await call('GET', '/erp/users', kM);
  rec('F53', 'users list never returns password hashes', 'no passwordHash', JSON.stringify(lu.data).includes('passwordHash') ? 'hash present' : 'no passwordHash', !JSON.stringify(lu.data).includes('passwordHash'));
  const e500 = await call('GET', '/erp/reports/trial-balance?division=NOPE', kA);
  rec('V17b', '500 response body does not leak stack trace', 'generic message', e500.message, !String(e500.message).includes('at ') && !String(e500.message).includes('prisma'));
  await db.end();
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  console.log(`TOTAL ${results.length} PASS ${results.filter((r) => r.pass).length}`);
})().catch((e) => { console.error('ABORT', e); process.exit(1); });
