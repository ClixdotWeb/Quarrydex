# Developer Onboarding Guide

## Part A: Get it running locally (safe, no live data)

1. **Start the local DB:**
   - In `C:\Users\user\quarrydex-localdb`, run `node start.mjs`. Postgres 17 runs on port 5434.
   - There are two databases: `quarrydex` (automated-test data) and `quarrydex_fresh` (the clean one you test by hand).
2. **Backend:**
   1. `cd backend && npm install`.
   2. Check `backend/.env`: `DATABASE_URL`, `JWT_SECRET`, `ERP_SEED_PASSWORD`, optionally `ERP_DEV_LOGIN=1`.
   3. `npx prisma migrate deploy`, then `npm run seed:erp`.
   4. `npm run start:dev` serves on :4000; Swagger is at `/api/docs`.
3. **Frontend:** `cd frontend && npm install && npm run dev` serves on :3000. Alternatively, run `npm run dev` at the root to start both.
4. **Log in** as `superadmin`, with the `ERP_SEED_PASSWORD` value. In dev mode you can pick a user from the list.
5. **Tests:** run them against a **separate test DB and a second backend**. Never run them against the DB you use by hand, and never against the server.
   - `npm run test:erp-engine`
   - `node test-erp-e2e.js` and `npm run test:erp-accounting` (with `API_URL=http://localhost:4001/api`)
   - `npm run test:erp-ui` (with `UI_BASE=...`)

**Safety rules:**
- Never point tests at the live database.
- `prisma migrate reset` deletes everything; use it only on a throwaway DB.
- Back up before any migration.
- Never commit `.env`.

## Part B: Learning path

Work through the modules in order. Each one builds on the previous ones.

---

### Module 1: The big picture
- **What to understand:** the three tiers, the two companies, why everything is a voucher.
- **Why it exists:** you need a mental map before reading any code.
- **Files:** `README.md`, `docker-compose.yml`, `frontend/next.config.ts`, `backend/src/main.ts`, [COMPLETE_ARCHITECTURE.md](COMPLETE_ARCHITECTURE.md).
- **How it works:** the browser calls `/api/erp/...`. Next.js forwards the call on the server; locally the browser calls :4000 directly. NestJS handles the request, and Prisma talks to Postgres.
- **Concepts:** REST, JWT, monorepo with two apps, Docker Compose.
- **Example:** open the Network tab while saving a receipt. You will see `POST /api/erp/vouchers` with an `Idempotency-Key` header.
- **Check yourself:**
  - Why does the backend have no public domain on Coolify?
  - What does `NEXT_PUBLIC_API_URL` change, and when is it read?
  - Which response shape does every success use?

### Module 2: Exact money and the pure engine
- **What to understand:** why floats are banned; how the costing formulas work.
- **Why it exists:** rounding errors in money are unacceptable, and pure functions are easy to test.
- **Files:** `backend/src/erp/engine/decimal.ts`, `engine/posting.ts`, `engine/costing.ts`, `engine/accounting.ts`, `engine/engine.spec.ts`.
- **How it works:**
  - `money()`, `qty()` and `rate()` round half-up to 2, 3 and 4 decimal places.
  - `allocate()` gives the remainder to the last part, so the parts always add up exactly.
  - `validateEntries()` enforces double entry.
- **Concepts:** decimal arithmetic, weighted average, remainder allocation.
- **Example:** the test "washing: 800 → 200 wastage → 600 → 420 / 180" and the test "processing: values always add up to total cost exactly".
- **Check yourself:**
  - Why does `stockOutward` take the *whole* value when the whole quantity leaves?
  - What does `allocate` return for a total of 100.00 split by weights 1:1:1?
  - Why does `NumField` turn numbers into strings?

### Module 3: The database
- **What to understand:** the ERP tables and how a voucher, its entries, item movements and documents connect.
- **Why it exists:** every report is a query over these tables.
- **Files:** `backend/prisma/schema.prisma` from line 1014, the migrations, `prisma/seed-erp.ts`, [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md).
- **How it works:**
  - `vouchers` 1→n `voucher_entries` (the money).
  - `vouchers` 1→n `item_movements` (the stock).
  - One optional document per voucher: a batch, an invoice, or a note.
  - Ledgers carry `systemKey` for the engine and `nature` for the rules.
- **Concepts:** signed opening balances (Dr +), `@db.Date`, unique keys per company.
- **Example:** open Prisma Studio (`npx prisma studio`) on the local DB and follow one sales invoice to its voucher, entries and movements.
- **Check yourself:**
  - Where is an item's current stock stored, and how do reports rebuild it?
  - Why does `voucher_entries` copy `date` and `companyId`?
  - What makes a ledger a "system" ledger?

### Module 4: Authentication and permissions
- **What to understand:** login → JWT → guard → permission; company pinning.
- **Why it exists:** two companies and four roles share one app.
- **Files:** `erp/common/erp-auth.ts`, `services/auth-masters.service.ts` (`ErpAuthService`), `frontend/lib/erp/session.tsx`, `frontend/lib/erp/api.ts`, [AUTHENTICATION_AND_PERMISSIONS.md](AUTHENTICATION_AND_PERMISSIONS.md).
- **How it works:** `ErpAuthGuard` verifies the token, reloads the user and checks `@RequirePermission`.
- **Concepts:** decorators and metadata (`SetMetadata`, `Reflector`), bcrypt, stateless tokens.
- **Example:** log in as `bita.operator` and call `GET /api/erp/reports/trial-balance`. You get a 403 naming `reports.financial`.
- **Check yourself:**
  - Why can an accountant not see the other company even with an edited token?
  - What happens immediately when an admin deactivates a user?
  - Where is dev login switched off?

### Module 5: The posting core
- **What to understand:** `PostingService.run`, `postVoucher`, `guardDate`, `idempotent`, `StockBook`, `cancelVoucher`.
- **Why it exists:** this is the single gate every financial change goes through.
- **Files:** `erp/core/posting.service.ts`, `core/accounting-settings.ts`, [BACKEND_DOCUMENTATION.md §3](BACKEND_DOCUMENTATION.md).
- **How it works:** follow the 11 steps of `postVoucher`. `StockBook` locks the item rows and prices outflows before the voucher is built.
- **Concepts:** DB transactions, row locks (`FOR UPDATE`), idempotency keys, period locks.
- **Example:** double-click Save on a receipt. Only one voucher is created, because the same key is sent twice.
- **Check yourself:**
  - Why must stock ledgers never be touched by a journal?
  - What blocks cancelling an old purchase?
  - What does HTTP 423 mean here?

### Module 6: Masters and members
- **What to understand:** ledgers, groups, items, opening stock, employees, vehicles and machines.
- **Files:** `MastersService`, `members.service.ts`, `accounting.service.ts` (`GROUP_TREE`, `defaultGroupKey`, `ensure`), `frontend/app/erp/masters/*`, `components/erp/MembersScreen.tsx`.
- **How it works:** each member gets its own ledger plus a cost centre; opening stock also raises the stock ledger's opening balance.
- **Example:** add a vehicle, then use "Spend" to post diesel. The line is tagged with that vehicle's cost centre automatically.
- **Check yourself:**
  - Why is the item opening refused after the first movement?
  - What happens on start-up to a ledger with no group?

### Module 7: Buying, producing, selling
- **What to understand:** W3, W4 and W5 in [BUSINESS_WORKFLOWS.md](BUSINESS_WORKFLOWS.md).
- **Files:** `vouchers.service.ts` (`createPurchase`, `createSalesInvoice`), `production.service.ts`, `frontend/app/erp/purchase`, `/production`, `/sales`.
- **How it works:**
  - Purchase raises the weighted average.
  - A batch moves value from the input (and direct costs) into the outputs.
  - A sale posts revenue split into Sales and Transport, plus COGS at the average cost.
- **Concepts:** ABSORB vs ACCRUE, bundled transport, the COGS invariant.
- **Example (on the test DB):** buy 6 Loads of quarry dust, wash 600 CFT, sell 100 CFT M-Sand with transport, then compare the P&L and the stock summary.
- **Check yourself:**
  - Where does wastage cost go?
  - Why is COGS priced *before* posting?
  - How is a vehicle trip counted?

### Module 8: The accounting layer
- **What to understand:** bill-wise, notes, stock count, GST, years and the lock, bank reco, audit.
- **Files:** `bills.service.ts`, `notes.service.ts`, `tax.service.ts`, `accounting.service.ts`, `frontend/components/erp/accounting.tsx`, `frontend/app/erp/accounts`.
- **How it works:** W6–W9 and W12–W14.
- **Concepts:** DR/CR bills, On Account, CGST/SGST/IGST, closing entries.
- **Example:** two partial receipts against one invoice, then cancel one. The bill re-opens.
- **Check yourself:**
  - Why can a receipt not allocate more than it credits the customer?
  - What does year close post?
  - Why is GST refused while it is switched off?

### Module 9: Reports
- **What to understand:** that all reports are live aggregations over posted vouchers.
- **Files:** `reports.service.ts` (`ledgerBalances` first), `accounting-reports.service.ts`, `frontend/app/erp/reports/*`, `components/erp/Drill.tsx`.
- **How it works:**
  - The TB, BS, P&L and Division P&L share `ledgerBalances` and `plLedgers`.
  - The stock summary reads `item_movements`.
  - Cash flow classifies each voucher by its counter-ledgers.
- **Check yourself:**
  - Why can a TB difference only come from opening balances?
  - Why does the P&L exclude YEAR_CLOSE?
  - What does "absorbed into stock" mean on the P&L?

### Module 10: The frontend system
- **What to understand:** the shells, session, `useData`, `erp.save`, hotkeys, Picker, `LineItems`, the sidebar.
- **Files:** `app/layout.tsx`, `components/layout/*`, `components/erp/ErpShell.tsx`, `lib/erp/*`, `components/erp/ui.tsx`, `Picker.tsx`, `LineItems.tsx`, [FRONTEND_DOCUMENTATION.md](FRONTEND_DOCUMENTATION.md).
- **How it works:**
  - `AppShell` gates login and draws the chrome.
  - `ErpShell` adds the Tally keys.
  - Pages call `useData` to read and `erp.save` to write.
- **Example:** add a new report page by copying `reports/cash-flow/page.tsx`, adding an `ACTIONS` entry and adding a sidebar link.
- **Check yourself:**
  - Where is the token kept?
  - Why do the F-keys not work on `/members/parties`?
  - How does Ctrl+A save on every form?

### Module 11: Tests, deployment and safe change
- **Files:** the 4 test files, `backend/Dockerfile`, `docker-compose.yml`, `docs/ACCOUNTING_BUILD/DELIVERY_REPORT.md`, [TESTING_AND_QUALITY_AUDIT.md](TESTING_AND_QUALITY_AUDIT.md).
- **How to add a feature safely:**
  1. Put the maths in `engine/`, with a unit test.
  2. Put the business rules in a service that posts through `postVoucher`.
  3. Add a DTO and a route with the right permission.
  4. Add the page and a hotkey.
  5. Add an e2e check.
  6. Run all four suites on a test DB.
  7. Make migrations additive only.
  8. Before deploying: `pg_dump`, push, Redeploy, then check Books Health.
- **Check yourself:**
  - What does the Docker CMD do on every start?
  - How do you roll back the accounting migration?

## Part C: Debugging cheatsheet

| Symptom | Look at |
|---|---|
| 401 everywhere | Token expired, or the user was deactivated (`ErpAuthGuard`) |
| 403 "needs X" | `ROLE_PERMISSIONS`, or `users.permissions` |
| 423 Locked | `companies.lockedUpTo`, or a CLOSED financial year |
| 409 with warnings | `accountingSettings.warnings`; resend with `confirmWarnings` |
| "Not enough stock" | `items.currentStock`, and the stock summary for that item |
| "has a later stock entry" | Cancel the newer vouchers on that item first |
| TB not balanced | Ledger opening balances (Books Health shows the difference) |
| Stock ledger ≠ items | Books Health "stock" check. Someone changed a stock ledger opening, or edited data directly |
| Page shows old company data | `companyVersion` / `switchCompany` in `session.tsx` |
