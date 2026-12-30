// Visits every frontend route as 4 roles against the audit backend (:4001 / qd_audit). Read-only navigation.
const { chromium } = require('C:/Clixdot/Projects/querrydex/frontend/node_modules/playwright-core');
const fs = require('fs');
const BASE = 'http://localhost:3005', API = 'http://localhost:4001/api/erp', PW = process.env.ERP_SEED_PASSWORD;
const j = async (p, t, m = 'GET', b) => { const r = await fetch(API + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return (await r.json()).data; };
(async () => {
  const tok = (await j('/auth/login', null, 'POST', { username: 'kohinoor.accounts', password: PW })).accessToken;
  const v = (await j('/vouchers?take=5', tok))[0];
  const inv = (await j('/sales-invoices', tok))[0];
  const batch = (await j('/production/batches', tok))[0];
  const led = (await j('/ledgers', tok)).find((l) => l.systemKey === 'CASH');
  const routes = ['/', '/erp', '/erp/voucher/payment', '/erp/voucher/receipt', '/erp/voucher/journal', '/erp/voucher/contra', '/erp/voucher/bogus', '/erp/sales', `/erp/sales/${inv.id}`, '/erp/purchase', '/erp/notes/credit', '/erp/notes/debit', '/erp/notes', '/erp/stock-adjustment', '/erp/production', '/erp/production/register', `/erp/production/${batch.id}`, '/erp/daybook', `/erp/vouchers/${v.id}`, '/erp/bank-reco', '/erp/masters/ledgers', '/erp/masters/items', '/erp/users', '/erp/settings', '/erp/accounts', '/erp/reports/trial-balance', '/erp/reports/balance-sheet', '/erp/reports/profit-loss', '/erp/reports/expenses', '/erp/reports/division-pl', `/erp/reports/ledger/${led.id}`, '/erp/reports/yield', '/erp/reports/stock-summary', '/erp/reports/outstanding', '/erp/reports/cash-flow', '/erp/reports/gst', '/erp/reports/cost-centres', '/erp/reports/production-cost', '/erp/reports/books-health', '/erp/reports/audit', '/members', '/members/employees', '/members/parties', '/members/vehicles', '/members/machineries', '/members/bank', '/particulars', '/particulars/products', '/sale', '/sale/bill', '/purchase', '/purchase/bill', '/office', '/office/users', '/reports', '/reports/cash', '/reports/inc-expenses', '/reports/accounts', '/reports/activities', '/erp/vouchers/00000000-0000-0000-0000-000000000000', '/no-such-page'];
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const out = [];
  for (const user of ['kohinoor.accounts', 'kohinoor.operator', 'kohinoor.manager', 'superadmin']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    let errs = [];
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errs.push(m.text().slice(0, 160)));
    let failedApi = [];
    page.on('response', (r) => { if (r.url().includes('/api/erp/') && r.status() >= 500) failedApi.push(`${r.status()} ${r.url().split('/api/erp')[1]}`); });
    await page.goto(BASE + '/erp/login');
    await page.getByLabel('Login ID').fill(user); await page.getByLabel('Password').fill(PW); await page.keyboard.press('Enter');
    await page.getByText('Welcome back', { exact: false }).first().waitFor({ timeout: 15000 });
    // sidebar links visible to this role
    const links = await page.$$eval('aside a[href]', (as) => as.map((a) => a.getAttribute('href')));
    for (const r of routes) {
      errs = []; failedApi = [];
      const resp = await page.goto(BASE + r, { waitUntil: 'networkidle' }).catch((e) => null);
      await page.waitForTimeout(400);
      const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
      const url = page.url().replace(BASE, '');
      const errBox = (text.match(/(cannot [^.]{0,60}\.|Request failed[^.]*|Something went wrong|not found[^.]{0,40}|404[^.]{0,40}|This page could not be found)/i) || [])[0] || '';
      out.push({ user, route: r, http: resp ? resp.status() : 'ERR', finalUrl: url, errBox, consoleErrors: errs.slice(0, 3), api5xx: failedApi.slice(0, 3), textLen: text.length });
    }
    // keyboard: F5 on a classic page vs an /erp page
    await page.goto(BASE + '/members/parties', { waitUntil: 'networkidle' }); await page.keyboard.press('F5').catch(() => {}); await page.waitForTimeout(800);
    const afterClassic = page.url().replace(BASE, '');
    await page.goto(BASE + '/erp/daybook', { waitUntil: 'networkidle' }); await page.keyboard.press('Alt+T'); await page.waitForTimeout(800);
    const afterErp = page.url().replace(BASE, '');
    out.push({ user, route: 'KEYS', classicAltT: null, afterF5OnClassic: afterClassic, afterAltTOnErp: afterErp });
    await page.goto(BASE + '/members/parties', { waitUntil: 'networkidle' }); await page.keyboard.press('Alt+T'); await page.waitForTimeout(800);
    out.push({ user, route: 'KEYS2', afterAltTOnClassic: page.url().replace(BASE, '') });
    out.push({ user, route: 'SIDEBAR', links });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  const bad = out.filter((o) => o.route && !o.route.startsWith('KEYS') && o.route !== 'SIDEBAR' && (o.consoleErrors?.length || o.api5xx?.length || (o.http !== 200 && o.http !== 'ERR') || o.errBox));
  for (const b of bad) console.log(b.user, b.route, '→', b.finalUrl, b.http, '|', b.errBox, '|', b.consoleErrors.join(' ; '), '|', b.api5xx.join(';'));
  console.log(out.filter((o) => o.route.startsWith('KEYS')).map((o) => JSON.stringify(o)).join('\n'));
  console.log('visited', out.filter((o) => o.textLen !== undefined).length);
})().catch((e) => { console.error(e); process.exit(1); });
