# Testing and Quality Audit

These findings come from reading the code. No code was changed. Test results are from the 24 Dec 2026 runs recorded in `docs/ACCOUNTING_BUILD/DELIVERY_REPORT.md`; they were **not** re-run for this guide.

## 1. Tests that exist

| Kind | File | How to run | What it covers | Last result |
|---|---|---|---|---|
| Unit (pure engine) | `backend/src/erp/engine/engine.spec.ts` | `npm run test:erp-engine` (Node test runner, no DB) | Washing example, exact value allocation, bad splits, blasting yield, monthly average, weighted average, sales line, double-entry validation, merge, GST intra/inter, ageing, year close, allocation limit (15 tests) | 15/15 |
| API e2e (core ERP) | `backend/test-erp-e2e.js` | `node test-erp-e2e.js` against a running backend on a **test** DB | Kohinoor and Bita flows, statements, dashboard, cancellation, settings, users, Load purchase, members, classic data (126 checks) | all pass |
| API e2e (accounting) | `backend/test-erp-accounting-e2e.js` | `npm run test:erp-accounting` | Sections A–N: groups, idempotency, bill-wise incl. a concurrent race, notes, stock count, warnings, GST, ACCRUE, cost centres, bank reco, audit, permissions and company isolation, cash flow and health, year close and lock (97 checks) | all pass |
| UI e2e | `frontend/tests/erp-ui.test.js` | `npm run test:erp-ui` (playwright-core driving Edge, headless) | Sections A–O: login, F9 purchase, washing preview, sales, journal auto-balance, reports, Day Book cancel, Esc, operator limits, super-admin blasting, rebinding, classic screens, accounting screens by keyboard, no console errors (76 checks) | 76/76 |
| Route smoke | `frontend/test-routes.js` | `node test-routes.js` | **Outdated.** Checks routes that no longer exist | — |
| Type checks | — | `tsc --noEmit` in both apps, `next build` | — | clean |

**Not present:** service-level unit tests with a mocked DB, component tests (no Jest or Vitest), load tests, CI pipeline (no GitHub Actions file).

## 2. Missing test coverage

- **Credit-note return limit:** the same invoice can be returned twice (finding B1) and no test catches it.
- **Backdating:** a backdated stock adjustment, and the negative-cash warning on a backdated payment.
- **Opening bills:** opening bill ageing with real past dates.
- **P&L vs Balance Sheet:** when an income or expense ledger has an **opening balance** (finding B5).
- **Masters:** member rename and its cost-centre name; GST settings with unexpected keys.
- **Permissions:** company admin granting arbitrary permission strings.
- **Error paths:** 500-level errors and DB-down behaviour.
- **Edge cases:** very large data volumes in reports.

## 3. Logic findings (ranked)

| # | Severity | Finding | Where | Effect |
|---|---|---|---|---|
| B1 | **High** | A credit note checks "qty ≤ qty billed on the invoice" but ignores earlier returns against the same invoice | `services/notes.service.ts:69` | The same goods can be returned twice: stock is inflated, and sales and COGS are reversed twice |
| B2 | Medium | The Books Health check "open bills + On Account = balance" can never fail, because On Account is *defined* as balance − open bills | `bills.service.ts:198`, `accounting-reports.service.ts:280` | It gives a false sense of safety. A real check would compare bills against the ledger in another way (for example, Σ bill amounts − Σ allocations vs the sum of the party's bill-raising and settling entries) |
| B3 | Medium | Under ACCRUE, a contractor bill booked to the Labour expense ledger (instead of Production Expenses Payable) counts the cost twice | `production.service.ts:167` (`directCostPolicy`) | Only matters once ACCRUE is switched on. It needs either user training or a guard |
| B4 | Low | The negative cash/bank warning compares against **today's** balance, not the balance on the voucher date | `core/posting.service.ts:424` | Wrong warning (or no warning) on backdated entries. The switch is off by default |
| B5 | Low | The P&L uses only period entries; the Balance Sheet profit also includes the **opening balances** of P&L ledgers | `reports.service.ts:383` vs `:315` | The two show different profits if anyone gives an income or expense ledger an opening balance (the API allows it) |
| B6 | Low | The OPENING bill's date is the ledger's `createdAt`, not the books' start date | `bills.service.ts:114` | Ageing makes old dues look recent |
| B7 | Low | The first year close also sweeps any profit dated before that year into Reserves | `accounting.service.ts` `closeFinancialYear` (cumulative to the end date) | Correct only if the year starts at the first data |
| B8 | Low | A stock adjustment compares the count with today's stock even when backdated | `notes.service.ts:235` | Documented limitation |
| B9 | Low | A debit note has no check against the original purchase (quantity or rate) | `notes.service.ts` `createDebitNote` | Over-returns are caught only by the stock check |
| B10 | Low | Renaming a vehicle's registration renames its ledger but not its cost centre | `members.service.ts:139` area | Cosmetic. Invoice tagging still matches by the member code |
| B11 | Low | The dashboard cash/bank card adds the opening balances of **active** ledgers only, but the movements of all ledgers of that nature | `reports.service.ts:58` | Wrong if an inactive cash or bank ledger has an opening balance |

## 4. Error-handling gaps

- `itemOpening` and `createItem` write no audit row (`auth-masters.service.ts:286`, `:348`), unlike other master changes.
- `PATCH /accounting/settings` merges any keys inside `gst` (`accounting.service.ts:174`); unknown keys are stored.
- `users.permissions` accepts any strings (`auth-masters.service.ts:112`, `:134`).
- The frontend uses `window.confirm` for warnings and discards; this works but cannot be styled or tested in the browser without dialog handling.
- The ToastProvider is mounted but nothing uses it, so success and failure messages are inline only.

## 5. Security findings

| Finding | Where | Risk |
|---|---|---|
| JWT kept in `localStorage` | `frontend/lib/erp/api.ts` | Stolen by any XSS |
| No rate limit or lockout on login | `POST /auth/login` | Password guessing |
| Swagger exposed in production | `main.ts:67` | Shows the API surface |
| The repo is public on GitHub (per earlier sessions) and the superadmin password was shared in chat | — | Make the repo private and change the password |
| `.env.example` contains realistic-looking secret strings | `backend/.env.example` | Placeholders only, but they should look like placeholders |
| No security headers (helmet) | `main.ts` | Minor |
| Positive: bcrypt; timing-safe login; per-request user reload; company pinning in the guard; DTO whitelist; parameterised raw SQL (`Prisma.sql` / tagged templates) | — | — |

## 6. Performance notes

- Every report re-aggregates `voucher_entries` from the beginning of time (`ledgerBalances` with `FAR_PAST`). The indexes `[companyId, ledgerId, date]` help. This is fine at the current scale, but it will slow down after years of data. A year close does not reduce the work because reports still read everything.
- `booksHealth` runs a trial balance plus two full outstanding computations.
- `outstanding` loads every bill of every party into memory.
- `consolidated` runs each report once per company, one after another.
- `ensure()` runs on every backend start with one query per system ledger. It is cheap.
- The dashboard runs about 10 queries per load.
- Production preview opens a transaction with row locks on each keystroke-triggered preview. This is short, but it can make a concurrent save wait briefly.

## 7. Architecture and consistency observations

- **Strengths:** one posting path; pure engine functions that are unit-tested; exact decimals; cancel instead of delete; a strong set of e2e tests; additive migration with a rollback script.
- **One very large controller** (73 routes) and two large services (`reports.service.ts` at 777 lines). Splitting by area would help navigation.
- **Two UI families:** classic pages do not get the F-key shortcuts because only `/erp/*` is wrapped by `ErpShell`.
- **InsideNav** shows "Shortcut: N" tooltips with no key handler (`InsideNav.tsx:57`).
- **The purchase page** never sends a per-line `gstRate` or `altFactor` (`purchase/page.tsx:66`), although the API supports both (partially exposed feature).
- **Unused code and packages:** listed in [FOLDER_AND_FILE_GUIDE.md](FOLDER_AND_FILE_GUIDE.md).
- **Broken scripts:** root `npm test` (`package.json:14`) and backend `prisma:seed` (`backend/package.json:17`) point to files that do not exist.
- **The README** is partly outdated.

## 8. Feature status matrix

| Status | Items |
|---|---|
| **Fully implemented and tested** | Login, roles, company switch; ledgers, items, opening stock; payment/receipt/journal/contra; purchase incl. Load; sales with transport split; washing, plant and blasting batches; members; cancel; all core reports; bill-wise; credit/debit notes; stock count; financial years and close; lock; cost centres; bank reco; audit; idempotency; warnings |
| **Implemented, off until the client decides** | GST, the three warnings, ACCRUE mode |
| **Partially implemented** | Per-line GST rate and per-truck Load factor on purchase (API only); Swagger (no body schemas); Toast system (mounted, unused) |
| **Not implemented** | Abu Dhabi report format; GST portal/e-invoice; refresh tokens; password reset by email; Excel/Tally export; year-vs-year reports; shortcuts saved per user on the server |
| **Unused / dead** | 33 legacy tables; old UI components; several npm packages; `test-routes.js` |

Next: [DEVELOPER_ONBOARDING_GUIDE.md](DEVELOPER_ONBOARDING_GUIDE.md).
