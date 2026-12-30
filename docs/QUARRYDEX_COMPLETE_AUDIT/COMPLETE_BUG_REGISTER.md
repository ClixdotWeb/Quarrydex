# Complete Bug Register

**Scope and environment.**
- Audit date: 25 Dec 2026. Code audited: the working tree on `main` = commit `2840632` **plus** 34 modified and 24 untracked files (the uncommitted accounting system).
- Tests ran only on isolated local databases `qd_audit`, `qd_audit2` and `qd_audit3` (embedded Postgres on :5434). Backends ran on :4001–:4003 and the frontend test build on :3005.
- No production or user database was touched. No application code was changed.

**How to read this register.**
- **Status:**
  - **Confirmed** = reproduced by an executed test. The ID is in [END_TO_END_TEST_RESULTS.md](END_TO_END_TEST_RESULTS.md) and in `evidence/probe.log`.
  - **Code-confirmed** = proven by reading the code, not executed.
  - **Suspected** = a risk that depends on how the system is used.
- **Severity:** as defined in the audit brief. **No CRITICAL** issue was found: no data corruption, no cross-company exposure, and no unbalanced or partially-saved transaction in any test.

## Summary

| Severity | Count | IDs |
|---|---|---|
| CRITICAL | 0 | — |
| HIGH | 3 | QD-001, QD-002, QD-003 |
| MEDIUM | 14 | QD-004 … QD-017 |
| LOW | 18 | QD-018 … QD-035 |

---

## HIGH

### QD-001: The same goods can be returned more than once against one invoice
- **Severity:** HIGH. **Module:** Accounting / Credit notes. **Status:** Confirmed (test N2).
- **Where:** `backend/src/erp/services/notes.service.ts:66-71` (`createCreditNote`).
- **Root cause:** the limit check is `q.gt(soldQty)`, where `soldQty` is the quantity billed on the invoice. Quantities already returned by earlier POSTED credit notes against the same invoice are not subtracted. `ReturnNote` stores `againstRef` text only, with no invoice id, so earlier returns cannot even be looked up by invoice.
- **Reproduce:**
  1. Sell 10 M-Sand on an invoice.
  2. Credit note: 10 units against that invoice.
  3. Credit note: 10 units against the same invoice again.
- **Expected:** step 3 is refused ("only 0 left to return").
- **Actual:** step 3 is accepted (201). M-Sand stock rose by 20 for 10 sold (320 → 330 in the test). Sales and COGS were reversed twice, and the customer was credited ₹2,000 on a ₹1,000 sale (balance −1000).
- **Impact:** inflated stock and an understated profit; the customer is given money not owed. A typing mistake is enough to cause it.
- **Fix:** store `againstInvoiceId` on `return_notes`. Then sum earlier POSTED return quantities per invoice and item inside the transaction (lock the invoice row) and refuse anything above sold − returned.
- **Regression test:** two returns of the full quantity → the second gets 400; a partial 6 + 4 is accepted; 6 + 5 is refused; cancelling the first return allows it again.

### QD-002: The P&L ignores opening balances of income/expense ledgers, but the Balance Sheet and year close include them
- **Severity:** HIGH. **Module:** Accounting reports / Year close. **Status:** Confirmed (tests R-B5 and G-4).
- **Where:**
  - `reports.service.ts:375-388` (`plLedgers` joins only voucher entries).
  - `reports.service.ts:315-317` (`balanceSheet` profit uses closing balances, including `openingBalance`).
  - `accounting.service.ts:239-245` (`closeFinancialYear` sums `openingBalance` + entries).
- **Root cause:** three formulas for "profit" disagree on whether a P&L ledger's opening balance counts. The API allows an opening balance on INCOME and EXPENSE ledgers (`auth-masters.service.ts:212-233`).
- **Reproduce:**
  1. Create an income ledger with an opening balance of 1,000 Cr, offset by an asset of 1,000 Dr.
  2. Compare the P&L net profit with the Balance Sheet's "current profit".
  3. Close a year.
- **Expected:** one profit figure everywhere.
- **Actual:**
  - P&L 7,000 vs Balance Sheet 8,000 (R-B5).
  - The year close posted a profit of 4,400 while that year's P&L showed 3,000 (G-4). The 1,000 opening balance and a 400 pre-year entry (QD-005) were swept into Reserves.
- **Impact:** owners and accountants see different profits on different screens; Reserves are overstated by the year close.
- **Fix:** either refuse opening balances on P&L ledgers (Tally behaviour: P&L ledgers start at zero), or include them consistently in the P&L "from the beginning" view. Validate this in `createLedger`/`updateLedger`, and add a Books Health check that compares the BS profit with the P&L profit.
- **Regression test:** an income ledger with an opening balance is refused (or the P&L equals the BS profit); the year-close profit equals that year's P&L.

### QD-003: Day Book silently shows only the first 100 vouchers of a day, with totals over those 100
- **Severity:** HIGH. **Module:** Frontend reports / Vouchers API. **Status:** Confirmed (API returned 100 of 4,455 vouchers for one day).
- **Where:**
  - `frontend/app/erp/daybook/page.tsx:31` (no `take`).
  - `backend/src/erp/services/vouchers.service.ts:331` (`take: Math.min(q.take ?? 100, 500)`).
  - Page totals at `daybook/page.tsx:109`.
- **Root cause:** a default page size of 100 with no pagination and no "more rows" indicator. The hard maximum of 500 means even `take` cannot show a busy day in full.
- **Reproduce:** post more than 100 vouchers on one day, then open the Day Book (Alt+D).
- **Expected:** every voucher of the day, or clear paging with correct day totals.
- **Actual:** 100 rows, no warning, and the totals are wrong.
- **Impact:** the main daily checking screen under-reports. A busy plant (many sales bills per day) reaches 100 easily.
- **Fix:** server-side pagination with a total count and day totals computed in SQL; show "x of y".
- **Regression test:** 150 vouchers in a day → the page shows 150 (or paging) and the totals match the TB movement.

---

## MEDIUM

| ID | Title | Where | Status | Expected vs actual | Fix | Regression test |
|---|---|---|---|---|---|---|
| QD-004 | Registers silently capped: sales and purchase registers 500, notes 500, production register 300, Activities 500 | `reports.service.ts:730`, `:757`; `notes.service.ts:284`; `production.service.ts:415`; `reports/activities/page.tsx:46` | Code-confirmed (same pattern as QD-003) | A full period vs the first N rows with no notice | Paginate with a total count | 600 invoices in a month → all reachable |
| QD-005 | The first year close also sweeps P&L entries dated **before** any financial year into that year's profit | `accounting.service.ts:239-245` (cumulative to the end date, no start date) | Confirmed (G-4: 400 of the 4,400) | Profit of that year vs everything before its end | Close only `startDate…endDate` plus the prior Reserves, or refuse a close while vouchers lie outside every year (Books Health already flags them, G-16) | Pre-year entry → refused or excluded |
| QD-006 | Books Health "open bills + On Account = balance" can never fail | `bills.service.ts:198` (`onAccount = balance − outstanding`) and `accounting-reports.service.ts:280` | Confirmed (R-B2: a customer debited 777 with no bill → still green) | A check that can detect bill/ledger drift vs a tautology | Compare Σ(bill amount − posted allocations) with bill-raising and settling entries per party; or remove the check | Inject a mismatch → red |
| QD-007 | Under ACCRUE, booking the contractor's bill to the expense ledger (not Production Expenses Payable) counts the cost twice; nothing warns | `production.service.ts:164-170`; no guard in `vouchers.service.ts` | Confirmed as a risk (P17: P&L fell by 3,000 while stock also carried 3,000; payable stayed 3,000) | Guarded vs silently accepted | Under ACCRUE, warn or refuse a debit to a direct-cost ledger that is used for absorption; or show it in Production Cost Check | ACCRUE + expense debit → warning |
| QD-008 | An amount beyond `Decimal(14,2)` crashes with HTTP 500 | `dto.ts:19-29` (`NUM` regex has no size limit); `ErpErrorInterceptor` has no mapping | Confirmed (V13: 10,000,000,000,000 → 500) | 400 "amount too large" vs 500 | Add a maximum-digits rule to `NumField`; map P2020/22003 to 400 | 1e13 → 400 |
| QD-009 | An unknown `division` filter on reports crashes with 500 | `reports.service.ts:219-225` (`code: division as any` reaches Prisma enum validation) | Confirmed (V17) | 404 vs 500 | Check against `DivisionCode` first (as `PostingService.division` does) | `?division=NOPE` → 404 |
| QD-010 | A **new** ledger can be created with an opening balance while the books are locked; editing one is refused | `auth-masters.service.ts:212-233` vs `:257` | Confirmed (L3) | Refused vs 201 | Apply the lock rule in `createLedger` too | Lock + create with opening → 400 |
| QD-011 | Operators can read every ledger, including opening balances, through `GET /erp/ledgers` (`masters.read`) | `erp.controller.ts:177-180`; `auth-masters.service.ts` `ledgers()` | Confirmed (F35). The UI hides money (`masters/ledgers/page.tsx:67`) | No money data for operators vs full ledger rows | Strip `openingBalance` (and bank details) without `reports.financial` | Operator GET /ledgers → no balances |
| QD-012 | No login throttling or lockout | `erp.controller.ts:118-122`; no throttler | Confirmed (F46: 25 wrong passwords, then the correct one worked) | Throttled vs unlimited | `@nestjs/throttler` on `auth/login` plus a temporary lockout | 10 fast failures → 429 |
| QD-013 | Session token kept in `localStorage` (readable by any XSS) | `frontend/lib/erp/api.ts:4-20` | Code-confirmed | httpOnly cookie vs script-readable | Move to an httpOnly SameSite cookie, or keep the expiry short (12h in compose) and add a CSP | — |
| QD-014 | Creating an item and setting item opening stock write **no** audit row | `auth-masters.service.ts:286` (`createItem`), `:348` (`itemOpening`) | Confirmed (L8, L9) | Audit rows vs none | Call `posting.audit` in both | Create item and opening → 2 audit rows |
| QD-015 | The dashboard cash card is wrong when an inactive cash ledger has an opening balance | `reports.service.ts:55-62` (opening counts active ledgers only, movements count all) | Confirmed (R-B11: shows 297,000; the true total is 297,500) | Σ cash ledgers vs a different figure | Use the same set of ledgers for both parts | Deactivated petty cash → card = TB |
| QD-016 | A backdated stock count compares with **today's** stock | `notes.service.ts:233-236` | Confirmed (N9: accepted) | Book stock on that date vs today's | Refuse a date other than today, or compute stock as of that date | Backdated count → 400 or correct diff |
| QD-017 | Reports scan every entry from the beginning; the ledger statement and cash flow are not paginated; the dashboard is slowest | `reports.service.ts:229-252` (`FAR_PAST`), `:652`; `accounting-reports.service.ts:47` | Measured (see the performance doc: dashboard 136 ms → 960 ms from ~1k to ~9k entries) | Flat latency vs linear growth | Paginate the statement; summary tables or opening snapshots per closed year; reduce dashboard queries | Latency budget test at 50k entries |

---

## LOW

| ID | Title | Where | Status | Note / fix |
|---|---|---|---|---|
| QD-018 | The negative-cash warning uses today's balance, not the balance on the voucher date | `core/posting.service.ts:424` | Confirmed (R-B4: backdated payment from an empty ledger, no warning) | Compute the balance as of `a.date` (and later). The switch is off by default |
| QD-019 | An OPENING bill is dated the day the ledger was created, so ageing restarts | `bills.service.ts:114` | Confirmed (R-B6) | Use the books start date (first FY start) or let the user enter bill-wise openings |
| QD-020 | Renaming a vehicle's registration does not rename its cost centre | `members.service.ts:128-140` | Confirmed (R-B10) | Rename the linked cost centre in `update` |
| QD-021 | `users.permissions` accepts any strings | `auth-masters.service.ts:112`, `:134`; `dto.ts` `CreateUserDto.permissions` | Confirmed (F36) | `@IsIn` the known permission list |
| QD-022 | Unknown keys inside `gst` settings are stored | `accounting.service.ts:174` | Confirmed (G11) | Pick only `enabled`, `stateCode`, `gstin` |
| QD-023 | `take=-5` is accepted (Prisma returns the last 5) | `erp.controller.ts:249`, `:589` | Confirmed (V15) | Clamp to ≥1 or validate |
| QD-024 | Cancelling another company's voucher returns 400 "Voucher not found" instead of 404 | `core/posting.service.ts:314` | Confirmed (F5). No data leaks | Throw `NotFoundException` |
| QD-025 | Swagger UI is public, in production too | `main.ts:67` | Confirmed (F49) | Mount only when `NODE_ENV !== 'production'`, or behind auth |
| QD-026 | Tally shortcuts (F4–F9, Alt+T…) do not work on classic pages (`/members/*`, `/reports/*`, `/sale/bill`, …) | Only `app/erp/layout.tsx` wraps `ErpShell` | Confirmed (crawl KEYS2: Alt+T on `/members/parties` did nothing; on `/erp/daybook` it opened TB) | Move the hotkey binding to `AppShell` |
| QD-027 | InsideNav tooltips say "Shortcut: N" but no handler exists | `components/layout/InsideNav.tsx:57` | Code-confirmed | Implement it or remove the text |
| QD-028 | Sidebar group shortcuts (Alt+1…9) jump to a default link that ignores permission: Alt+3 / `/office` sends an accountant to `/erp/users` ("cannot manage users") | `Sidebar.tsx:97` (`defaultHref: '/erp/users'`), `:82` | Confirmed (crawl) | Use the first permitted item of the group |
| QD-029 | A debit note is not checked against the original purchase (quantity or rate) | `notes.service.ts:124-193` | Code-confirmed; untested | Optional `againstPurchaseId` with the same remaining-quantity rule as QD-001 |
| QD-030 | Item opening stock raises only the stock ledger's opening, so the TB shows a "difference in opening balances" until a capital opening is entered | `auth-masters.service.ts:364` | Confirmed (L10). By design (Tally-like) | Show a hint on the item opening dialog and in Books Health |
| QD-031 | No DB-level guarantee that an entry's ledger, division and cost centre belong to the same company (service checks only); deleting a company cascades through 54 relations | `schema.prisma` (no composite FKs; `onDelete: Cascade` ×54) | Code-confirmed; integrity SQL found 0 violations | Optional composite FKs; restrict company deletion |
| QD-032 | The production preview opens a transaction with item row locks on every refresh | `production.service.ts` `previewProcessing` / `previewBlasting` | Code-confirmed | Preview without `FOR UPDATE` |
| QD-033 | Broken or outdated scripts: root `npm test` → missing `backend/test-e2e.js`; `prisma:seed` → missing `prisma/seed.ts`; `frontend/test-routes.js` checks removed routes; no CI | `package.json:14`, `backend/package.json:17` | Code-confirmed | Point them at real suites; add CI |
| QD-034 | Dead code: 33 legacy Prisma models; `components/ui/{Badge,Button,Card,Input,Modal,Select}`; `lib/sound-effects.ts`; a mounted but unused Toast; unused npm packages | see `docs/SYSTEM_GUIDE/FOLDER_AND_FILE_GUIDE.md` | Code-confirmed | Remove in a cleanup release |
| QD-035 | The README API table and the "demo screens removed" note are outdated; `.env.example` lists unused variables | `README.md`, `backend/.env.example` | Code-confirmed | Update after deploy |

## Process risks (not code defects)

| Risk | Evidence |
|---|---|
| The whole accounting system (≈1,900 changed lines plus new services) is **uncommitted** on one machine | `git status`: 34 modified, 24 untracked |
| The deployed server runs an older version; **its state was not inspected** in this audit (no server access was used) | Last commit `2840632` |
| Business decisions are still open (GST on transport, FY dates, warnings, ABSORB/ACCRUE, opening bills, Abu Dhabi format) | `docs/ACCOUNTING_BUILD/DELIVERY_REPORT.md` §5 |
