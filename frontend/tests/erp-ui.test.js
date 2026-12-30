// ERP UI walkthrough in the installed Edge (headless). Needs backend + frontend running on a LOCAL database.
//   ERP_SEED_PASSWORD=... npm run test:erp-ui
const { chromium } = require('playwright-core');
const path = require('path');

const BASE = process.env.UI_BASE || 'http://localhost:3000';
const PW = process.env.ERP_SEED_PASSWORD;
const SHOTS = path.join(__dirname, 'erp-ui-shots');
let failures = 0;
const ok = (c, m, x) => {
  console.log(c ? '  ✔' : '  ✖', m, !c && x !== undefined ? JSON.stringify(x) : '');
  if (!c) failures++;
};

let browser, page;
(async () => {
  require('fs').mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && consoleErrors.push(m.text()));
  const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true });
  const text = () => page.locator('main, body').first().innerText();
  const waitText = (t, timeout = 10000) => page.getByText(t, { exact: false }).first().waitFor({ timeout });

  async function login(user) {
    await page.goto(BASE + '/erp/login');
    await page.getByLabel('Login ID').fill(user);
    await page.getByLabel('Password').fill(PW);
    await page.keyboard.press('Enter'); // Enter on last field submits
    await waitText('Welcome back');
  }
  async function pick(input, typed) {
    await input.click();
    await input.fill(typed);
    await page.waitForTimeout(150);
    await page.keyboard.press('Enter');
  }

  console.log('\nA. Login');
  await page.goto(BASE + '/erp');
  await page.waitForURL('**/erp/login');
  ok(true, 'unauthenticated /erp redirects to login');
  await page.getByLabel('Login ID').fill('kohinoor.accounts');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await waitText('Invalid username or password');
  ok(true, 'wrong password shows an error');
  await login('kohinoor.accounts');
  ok((await text()).includes('Kohinoor · Washing plant'), 'Kohinoor dashboard shown');
  await shot('01-gateway');

  console.log('\nB. F9 purchase by keyboard');
  await page.keyboard.press('F9');
  await page.waitForURL('**/erp/purchase');
  const supplier = page.getByRole('combobox', { name: /supplier/i });
  await pick(supplier, 'Dust Supplier');
  const itemBox = page.locator('[data-line-item] input[role="combobox"]').first();
  await pick(itemBox, 'Quarry Dust');
  await page.getByLabel('Qty').first().fill('100');
  await page.getByLabel('Rate').first().fill('50');
  await waitText('Total ₹ 5,000.00');
  await page.keyboard.press('Control+Enter');
  await waitText('Saved PUR-');
  ok(true, 'purchase saved with Ctrl+Enter (5,000.00)');
  // Quarry Dust by the Load, saved with Ctrl+A (Tally)
  await pick(page.getByRole('combobox', { name: /supplier/i }), 'Dust Supplier');
  await pick(page.locator('[data-line-item] input[role="combobox"]').first(), 'Quarry Dust');
  await page.getByLabel('Unit', { exact: true }).first().selectOption({ label: 'Load' });
  await page.getByLabel('Qty').first().fill('2');
  await page.getByLabel('Rate').first().fill('5000');
  await waitText('stock +200 CFT');
  await waitText('Total ₹ 10,000.00');
  ok(true, 'Quarry Dust in Load: 2 Load shows +200 CFT stock, ₹10,000');
  await page.getByLabel('Rate').first().focus();
  await page.keyboard.press('Control+a');
  await waitText('for ₹ 10,000.00');
  ok(true, 'purchase saved with Ctrl+A');

  console.log('\nC. Alt+F7 washing batch with live preview');
  await page.keyboard.press('Alt+F7');
  await page.waitForURL('**/erp/production');
  await page.getByLabel(/Input qty/).waitFor();
  await page.waitForTimeout(300);
  const combos = page.locator('main input[role="combobox"]');
  const shown = await combos.evaluateAll((els) => els.map((e) => e.value));
  ok(shown[0] === 'Quarry Dust' && shown[1] === 'M-Sand' && shown[2] === 'Clay Sand', 'default input and outputs are visible in the pickers', shown);
  await page.getByLabel(/Input qty/).fill('100');
  await waitText('Cost per output unit');
  const prev = await page.locator('section', { hasText: 'Live cost preview' }).innerText();
  ok(/Wastage\s*25 CFT/i.test(prev) && /Output\s*75 CFT/i.test(prev), 'preview: 25 wastage, 75 output', prev.slice(0, 200));
  ok(/M-Sand[\s\S]*52\.5/.test(prev) && /Clay Sand[\s\S]*22\.5/.test(prev), 'preview: 52.5 M-Sand / 22.5 Clay Sand (70/30 of 75)');
  await shot('02-washing-preview');
  await page.keyboard.press('Control+Enter');
  await waitText('Saved batch WSH-');
  ok(true, 'washing batch saved');

  console.log('\nD. F8 sales invoice: bundled transport');
  await page.keyboard.press('F8');
  await page.waitForURL('**/erp/sales');
  await pick(page.getByRole('combobox', { name: /customer/i }), 'Builder Customer');
  await page.getByLabel('Vehicle no.').fill('kl-07-ab-1234');
  await pick(page.locator('[data-line-item] input[role="combobox"]').first(), 'M-Sand');
  await page.getByLabel('Qty').first().fill('10');
  await page.getByLabel('Base rate').first().fill('120');
  await page.getByLabel('Transport / unit').first().fill('20');
  await waitText('Invoice total ₹ 1,400.00');
  ok(true, 'billed rate 140 → total 1,400.00 before saving');
  await page.keyboard.press('Control+Enter');
  await page.waitForURL('**/erp/sales/**');
  await waitText('Authorised signatory');
  const invText = await page.locator('article').innerText();
  ok(invText.includes('140.00') && invText.includes('1,400.00') && !/transport/i.test(invText), 'customer copy: rate 140.00, no transport anywhere', invText);
  ok(invText.includes('KL-07-AB-1234'), 'vehicle number printed in caps');
  ok(/Rupees One Thousand Four Hundred Only/.test(invText), 'amount in words');
  await shot('03-invoice-customer');
  await page.getByRole('button', { name: 'Internal view' }).click();
  await waitText('120.00 + 20.00');
  ok(true, 'internal view shows base + transport split');

  console.log('\nE. F7 journal, Tally-style auto balancing line');
  await page.keyboard.press('F7');
  await page.waitForURL('**/erp/voucher/journal');
  const saveBtn = page.getByRole('button', { name: /Save voucher/ });
  ok(await saveBtn.isDisabled(), 'save disabled while empty');
  const ledgers = page.locator('input[data-row-ledger]');
  await pick(ledgers.nth(0), 'Commission Expense');
  await page.keyboard.type('300'); // focus moved to the Dr amount
  await page.keyboard.press('Enter'); // Dr ≠ Cr → the empty 2nd line gets Cr 300.00, cursor on its ledger
  await page.waitForTimeout(150);
  ok((await page.locator('input[aria-label="Credit amount"]').first().inputValue()) === '300.00', 'empty 2nd line pre-filled with Cr 300.00');
  await page.keyboard.type('Agent Ravi');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter'); // → its amount (300.00, selected)
  await page.keyboard.type('250');
  await page.keyboard.press('Enter'); // last amount, Dr ≠ Cr → auto line with 50.00 on Cr
  await page.waitForTimeout(200);
  ok((await ledgers.count()) === 3, 'third line added automatically');
  const thirdAmount = await page.locator('input[aria-label="Credit amount"]').last().inputValue();
  ok(thirdAmount === '50.00', 'auto line pre-filled with the 50.00 difference', thirdAmount);
  await page.keyboard.type('Dust Supplier');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await waitText('Balanced ✓');
  ok(!(await saveBtn.isDisabled()), 'balanced → save enabled');
  await page.keyboard.press('Control+Enter');
  await waitText('Saved JV-');
  ok(true, 'journal saved');

  console.log('\nF. Reports');
  for (const [key, url, must] of [
    ['Alt+T', 'trial-balance', 'Balanced'],
    ['Alt+B', 'balance-sheet', 'Balanced'],
    ['Alt+P', 'division-pl', 'Net profit'],
    ['Alt+Y', 'yield', 'Monthly average'],
    ['Alt+S', 'stock-summary', 'Total closing value'],
  ]) {
    await page.keyboard.press(key);
    await page.waitForURL(`**/erp/reports/${url}`);
    await waitText(must);
    ok(true, `${key} → ${url} shows “${must}”`);
    if (url === 'trial-balance' || url === 'balance-sheet') await shot('04-' + url);
  }
  // drill down from TB to a ledger statement
  await page.keyboard.press('Alt+T');
  await page.locator('main table').getByRole('link', { name: 'Cash', exact: true }).first().click();
  await waitText('Closing balance');
  ok(true, 'ledger drill-down opens the statement');

  console.log('\nG. Day Book → cancel a voucher');
  await page.keyboard.press('Alt+D');
  await page.waitForURL('**/erp/daybook');
  await waitText('JV-');
  await page.getByRole('link', { name: /^JV-/ }).first().click();
  await waitText('Cancel voucher');
  await page.getByRole('button', { name: 'Cancel voucher' }).click();
  await page.getByLabel('Reason').fill('UI test');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel voucher' }).click();
  await waitText('Not included in any report');
  ok(true, 'voucher cancelled from the UI, banner shown');

  console.log('\nH. Esc goes back to Gateway');
  await page.keyboard.press('F5');
  await page.waitForURL('**/erp/voucher/payment');
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/erp$/);
  ok(true, 'F5 opens Payment (no reload); Esc on an empty voucher returns to Gateway');

  console.log('\nI. Operator restrictions');
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); // leave the app first, so no request of the old page races the logout
  await page.context().clearCookies(); // log out: the session is an httpOnly cookie
  await login('kohinoor.operator');
  const nav = await page.locator('aside').first().innerText();
  ok(!nav.includes('Trial Balance') && !nav.includes('Payment') && nav.includes('Production Batch'), 'operator menu: production yes, accounts no', nav);
  await page.goto(BASE + '/erp/reports/balance-sheet');
  await waitText('cannot do this');
  ok(true, 'operator opening balance sheet URL gets a permission error');
  await page.goto(BASE + '/erp/reports/stock-summary');
  await waitText('Quantities only for your role');
  ok(true, 'operator stock summary: quantities only');

  console.log('\nJ. Super admin: switch to Bita, blasting with per-hole hints');
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); // leave the app first, so no request of the old page races the logout
  await page.context().clearCookies(); // log out: the session is an httpOnly cookie
  await login('superadmin');
  await page.getByTitle('Switch company').click();
  await page.getByRole('listbox').getByRole('button', { name: /Bita/ }).click();
  await waitText('Bita · Quarry');
  await page.keyboard.press('Alt+F7');
  await page.waitForURL('**/erp/production');
  await waitText('Daily blasting');
  await page.getByLabel('Holes drilled').fill('55');
  await page.waitForTimeout(200);
  const gel = await page.getByLabel(/^Gel/).inputValue();
  const wire = await page.getByLabel(/^Wire/).inputValue();
  ok(gel === '110' && wire === '302.5', 'per-hole hints: 110 gel, 302.5 m wire for 55 holes', { gel, wire });
  await page.getByLabel('Drilling cost ₹').fill('8000');
  await waitText('Cost per Load');
  const bprev = await page.locator('section', { hasText: 'Live cost preview' }).innerText();
  ok(/Estimated output\s*49\.995/i.test(bprev), 'estimated 49.995 loads', bprev.slice(0, 160));
  await shot('05-blasting-preview');
  await page.getByRole('tab', { name: /Plant processing/ }).click();
  await waitText('Output split');
  ok(true, 'plant processing tab available for Bita');

  console.log('\nK. Rebind a shortcut');
  await page.keyboard.press('Alt+G');
  await page.waitForURL('**/erp/settings');
  await page.getByRole('button', { name: 'Alt+D', exact: true }).click();
  await waitText('press keys…');
  await page.keyboard.press('Alt+K');
  await page.keyboard.press('Alt+K');
  await page.waitForURL('**/erp/daybook');
  ok(true, 'Day Book rebound to Alt+K and it works');
  await page.goto(BASE + '/erp/settings');
  await page.getByRole('button', { name: 'Reset to Tally defaults' }).click();

  console.log('\nL. Old design with real data');
  await page.goto(BASE + '/erp/reports/trial-balance');
  await waitText('Opening, period debits');
  const side = await page.locator('aside').first().innerText();
  ok(/QUARRY/.test(side) && ['Dashboard', 'Employees', 'Parties', 'Sale Bill', 'Sales Invoice', 'Production Batch', 'Trial Balance'].every((x) => side.includes(x)), 'old sidebar structure with the new sections inside', side.slice(0, 300));
  const head = await page.locator('header').first().innerText();
  ok(!/ABC Granite|Rajesh|Owner Mode/.test(head) && head.includes('Bita') && head.includes('Super Admin'), 'header shows the real company and user, no demo', head);
  const inside = await page.getByRole('navigation', { name: 'Sub-navigation' }).innerText();
  ok(inside.includes('Balance Sheet') && inside.includes('Division P&L'), 'inside-nav pills show the Reports group', inside);
  await page.goto(BASE + '/');
  await page.waitForURL(/\/erp$/);
  await waitText('Welcome back, Super');
  const dashText = await page.locator('main').innerText();
  ok(!/NEW ROXINDOOR|1,18,900|32,94,445|\+12\.8%|Scale System Online|System Health|4 Active/.test(dashText), 'dashboard has none of the old fake figures', dashText.slice(0, 300));
  ok(/Today.s sales/i.test(dashText) && /Production/.test(dashText) && /To collect/.test(dashText), 'dashboard shows sales, production and to-collect sections');
  await shot('07-dashboard');
  const r1 = await page.goto(BASE + '/members/employees');
  await waitText('ADD EMPLOYEE');
  ok(r1.status() === 200 && !(await page.locator('body').innerText()).includes('Not connected yet'), 'old Employees screen works on real data (no notice)');
  ok((await page.goto(BASE + '/weighbridge')).status() === 404, 'weighbridge (old backend) stays removed for now');
  // The session is an httpOnly cookie: page scripts cannot read it (checked here), and logging out = clearing it.
  ok(await page.evaluate(() => !document.cookie.includes('qd_session') && !localStorage.getItem('quarrydex_erp_token')), 'session token is not readable by page scripts (httpOnly cookie)');
  await page.context().clearCookies();
  await page.goto(BASE + '/erp/daybook');
  await page.waitForURL('**/erp/login');
  ok((await page.locator('aside').count()) === 0, 'logged out: login only, no menus');
  await login('superadmin');
  await page.goto(BASE + '/erp/production/register');
  await waitText('Every washing, plant and blasting batch');
  const active = await page.locator('aside a:has(span.bg-\\[\\#FF5A36\\])').allInnerTexts();
  ok(active.length === 1 && /Production Register/.test(active[0]), 'only “Production Register” is active in the sidebar', active);

  console.log('\nN. Classic screens on real data');
  const classic = [
    ['/members/parties', 'To receive (customers)'],
    ['/members/bank', 'Cash in hand'],
    ['/members/machineries', 'Primary Crusher'],
    ['/particulars/products', 'Margin / unit'],
    ['/sale/bill', 'Total sales'],
    ['/purchase/bill', 'Total bought'],
    ['/reports/cash', 'Closing balance'],
    ['/reports/inc-expenses', 'Gross profit'],
    ['/reports/accounts', 'Balanced ✓'],
    ['/reports/activities', 'Entered by'],
  ];
  for (const [url, marker] of classic) {
    await page.goto(BASE + url);
    await waitText(marker);
    const body = await page.locator('main').innerText();
    ok(!/Not connected yet|sample figures/.test(body), `${url} shows real data (“${marker}”)`);
  }
  await shot('08-classic-accounts');
  await page.goto(BASE + '/members/vehicles');
  await waitText('ADD VEHICLE');
  await page.getByRole('button', { name: 'ADD VEHICLE' }).click();
  const reg = 'KL07UI' + Date.now().toString(36).slice(-4).toUpperCase();
  await page.getByLabel('Name', { exact: true }).fill('Tipper UI ' + reg.slice(-4));
  await page.getByLabel('Registration no.').fill(reg);
  await page.keyboard.press('Control+a');
  await waitText(reg);
  ok(true, 'vehicle added from the classic Vehicles screen (Ctrl+A)');
  await shot('09-vehicles');
  await page.goto(BASE + '/office/users');
  await page.waitForURL('**/erp/users');
  ok(true, 'Office → Users opens the real user list');

  console.log('\nO. Accounting screens by keyboard');
  await page.goto(BASE + '/erp');
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); // leave the app first, so no request of the old page races the logout
  await page.context().clearCookies(); // log out: the session is an httpOnly cookie
  await login('kohinoor.manager');
  // receipt that settles a bill: F6, Cash Dr, customer Cr, "Oldest first"
  await page.keyboard.press('F6');
  await page.waitForURL('**/erp/voucher/receipt');
  const rl = page.locator('input[data-row-ledger]');
  await pick(rl.nth(0), 'Cash');
  await page.keyboard.type('100');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  await page.keyboard.type('Builder Customer');
  await page.waitForTimeout(150);
  await page.keyboard.press('Enter');
  await waitText('Bill-wise: settle against');
  ok(true, 'customer line shows its open bills');
  await page.getByRole('button', { name: 'Oldest first' }).click();
  await waitText('Settled: ₹ 100.00');
  ok(true, '"Oldest first" settles the oldest bill');
  await shot('10-receipt-billwise');
  await page.keyboard.press('Control+a');
  await waitText('Saved RCT-');
  ok(true, 'receipt with bill allocation saved (Ctrl+A)');

  await page.keyboard.press('Control+F8');
  await page.waitForURL('**/erp/notes/credit');
  ok(true, 'Ctrl+F8 opens the credit note');
  await pick(page.getByRole('combobox').first(), 'Builder Customer');
  await page.locator('select').filter({ hasText: 'Amount only' }).selectOption('amount');
  await page.getByLabel('Amount (before GST)').fill('250');
  await page.getByLabel('Reason').fill('rate difference');
  await page.keyboard.press('Control+a');
  await waitText('Saved CN-');
  ok(true, 'amount-only credit note saved by keyboard');
  await shot('11-credit-note');

  await page.keyboard.press('Control+F9');
  await page.waitForURL('**/erp/notes/debit');
  ok(true, 'Ctrl+F9 opens the debit note');
  await page.keyboard.press('Alt+F8');
  await page.waitForURL('**/erp/stock-adjustment');
  await waitText('Book stock');
  ok(true, 'Alt+F8 opens the stock count');
  await page.keyboard.press('Alt+q');
  await page.waitForURL('**/erp/reports/outstanding');
  await waitText('Outstanding Receivables');
  await waitText('Builder Customer');
  ok(true, 'Alt+Q outstanding lists the customer');
  await shot('12-outstanding');
  await page.keyboard.press('Alt+k');
  await page.waitForURL('**/erp/bank-reco');
  await waitText('Balance as per bank');
  ok(true, 'Alt+K bank reconciliation');
  await page.keyboard.press('Alt+F12');
  await page.waitForURL('**/erp/accounts');
  await waitText('Financial years');
  await waitText('GST on invoices');
  ok(/period lock/i.test(await text()) && /GST on invoices/i.test(await text()), 'Alt+F12 accounts setup: years, lock, GST');
  await shot('13-accounts-setup');
  for (const [url, t] of [
    ['/erp/reports/cash-flow', 'Money in'],
    ['/erp/reports/gst', 'Net GST payable'],
    ['/erp/reports/cost-centres', 'Cost Centre P&L'],
    ['/erp/reports/production-cost', 'Absorbed into stock'],
    ['/erp/reports/books-health', 'Trial balance agrees'],
    ['/erp/reports/audit', 'Audit Trail'],
    ['/erp/notes', 'Credit / Debit Notes'],
  ]) {
    await page.goto(BASE + url);
    await waitText(t);
    ok(true, `${url} loads`);
  }
  await page.locator('h1').first().click();
  await page.keyboard.press('?');
  await waitText('Keyboard shortcuts');
  ok((await text()).includes('Credit Note'), '"?" shows every shortcut');
  await page.keyboard.press('Escape');

  console.log('\nM. Browser console');
  ok(consoleErrors.length === 0, 'no JavaScript errors in the console', consoleErrors.slice(0, 5));

  await browser.close();
  console.log(failures ? `\n✖ ${failures} UI check(s) failed` : '\n✔ all UI checks passed');
  process.exitCode = failures ? 1 : 0;
})().catch(async (e) => {
  console.error('\n✖ aborted:', e.message.split('\n').slice(0, 6).join('\n'));
  try {
    console.error('at', page.url());
    await page.screenshot({ path: path.join(SHOTS, 'zz-failure.png'), fullPage: true });
    console.error((await page.locator('main').innerText()).slice(0, 800));
  } catch (x) {
    console.error('capture failed', x.message);
  }
  await browser?.close();
  process.exitCode = 1;
});
