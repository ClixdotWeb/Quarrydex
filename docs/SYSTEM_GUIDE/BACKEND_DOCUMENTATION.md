# Backend Documentation

NestJS 10, a single feature module (`ErpModule`), with Prisma on PostgreSQL. All file paths are under `backend/src/`.

## 1. Server start-up

1. **Docker CMD** (`backend/Dockerfile`):
   - `prisma migrate deploy`, retried up to 40 times, 3 s apart, while the DB starts.
   - `ERP_SEED_ONLY_SUPERADMIN=1 npm run seed:erp`.
   - `node dist/main.js`.
2. **`main.ts`**:
   - `NestFactory.create(AppModule)`, global prefix `api`.
   - CORS: an allow-list of localhost ports, plus `CORS_ORIGIN` (comma list), plus any `http://localhost:*`. Unknown origins get no CORS headers; they do not get an error. Allowed headers include `Idempotency-Key`.
   - Global `ValidationPipe({ whitelist: true, transform: true })`: unknown fields are silently dropped.
   - Global `TransformInterceptor` and `AllExceptionsFilter`.
   - Swagger at `/api/docs` outside production only (`ERP_SWAGGER=1` forces it on).
   - `cookie-parser`: the browser session is the httpOnly `qd_session` cookie.
3. **`PrismaService.onModuleInit`** connects. If the DB is unreachable, the app fails to start.
4. **`AccountingService.onModuleInit`** runs `ensure(companyId)` for every company. It is idempotent and can be skipped with `ERP_SKIP_ACCOUNTING_SETUP=1`. Errors are logged and do not stop the server. Steps:
   1. Seed the 19-node group tree (`GROUP_TREE`). An existing group with the same name is adopted.
   2. Create the 11 system ledgers (`SYSTEM_LEDGERS`: RESERVES, STOCK_ADJUSTMENT, PURCHASE_DIFFERENCE, PRODUCTION_PAYABLE, BANK_CHARGES, OUTPUT_/INPUT_ CGST/SGST/IGST). An existing ledger with the same name and group is adopted; otherwise the new one gets " (system)" added to its name.
   3. Put every ledger with no group into its default group (`defaultGroupKey`).
   4. Create cost centres for vehicles and machines that do not have one.
   5. Once only (flag `billRefsBackfilled` in settings): `BillsService.backfill` creates bills for opening balances, posted sales invoices and posted purchases.

## 2. Request pipeline

| Stage | Code | Behaviour |
|---|---|---|
| Validation | `ValidationPipe` + `dto.ts` | 400 with an array of messages. Numbers must match `^-?\d+(\.\d+)?$` and are converted to strings first (`NumField`). Dates must be `YYYY-MM-DD` |
| Guard | `ErpAuthGuard` (`common/erp-auth.ts`) | Skips routes marked `@ErpPublic`. Reads `Authorization: Bearer`. Verifies the JWT (`typ` must be `'erp'`). **Reloads the user from the DB on every request** (inactive → 401). Sets `req.erpUser`. Checks the `@RequirePermission` list → 403 |
| Controller | `erp.controller.ts` | Passes the `@CurrentErpUser()` user and the DTO to a service |
| Error mapping | `ErpErrorInterceptor` | `PeriodLockedError`→423, `WarningsError`→409 with `errors.warnings`, `IdempotencyConflictError`→409, other `EngineError`→400, Prisma P2002→409 ("That X already exists."), P2025→404 |
| Success shape | `TransformInterceptor` | `{ success: true, data, timestamp }` |
| Error shape | `AllExceptionsFilter` | `{ success: false, statusCode, message, errors, path, timestamp }`. Unknown errors become 500 with a generic message and are logged with their stack |

There is no other middleware: no request logging, no helmet. Failed logins are limited in `ErpAuthService` (10 per login ID per 15 min → 429).

## 3. The posting core (`erp/core/posting.service.ts`)

### `PostingService`

| Method | What it does |
|---|---|
| `run(fn)` | `prisma.$transaction(fn, {timeout: 20s, maxWait: 10s})`. Retries once on P2034 or "deadlock detected" |
| `nextNumber(tx, companyId, type, prefix)` | Upserts `number_sequences` and increments. Returns e.g. `RCT-000012` (pad 6). Runs inside the voucher transaction, so the number is rolled back if the voucher fails |
| `division(tx, companyId, idOrCode, fallback)` | Accepts an id or a code (QUARRY…ADMIN) |
| `ledgerByKey(tx, companyId, systemKey)` | Finds a system ledger, e.g. `SALES`, `COGS`, `OUTPUT_CGST` |
| `ledgers(tx, companyId, ids, allowInactive)` | Every id must belong to this company and be active |
| `settings(tx, companyId)` | Reads `companies.accountingSettings` through `readSettings` (defaults filled in) |
| `guardDate(tx, companyId, date, {cancel, systemPosting})` | Date ≤ `lockedUpTo` → 423. Inside a CLOSED year → 423. No year covers the date while some year exists → 400 (not checked when cancelling). Returns `financialYearId` |
| `audit(tx, {...})` | Inserts into `audit_logs`, with old and new values as JSON text |
| `idempotent(companyId, idem, load, create)` | Looks up a voucher by `[companyId, idempotencyKey]`. Same hash → returns the old result. Different hash → 409. On a P2002 race, looks up again |
| `currentBalances(tx, companyId, ledgerIds)` | Signed balance over all posted entries plus the opening balance |
| `cancelVoucher(tx, …)` | See workflow W10 in [BUSINESS_WORKFLOWS.md](BUSINESS_WORKFLOWS.md) |
| `postVoucher(tx, args)` | See below |

### `postVoucher` step by step

1. `validateEntries`: at least 2 lines; each line one-sided, non-negative, non-zero; ΣDr = ΣCr. Amounts rounded to 2 dp.
2. `guardDate` gives the `financialYearId`.
3. `ledgers()`: the ledgers belong to the company and are active. YEAR_CLOSE (`systemPosting`) may use inactive ledgers.
4. Cost centres: explicit ones must be active and in the company. A line on a vehicle's or machine's own ledger is tagged with that member's cost centre automatically.
5. `mergeEntries`: lines with the same ledger, side, division and cost centre are combined.
6. Stock-ledger guard: if `allowStockLedgers` is not set, any line on a ledger with nature `STOCK` → 400.
7. Default division: lines with no division take their ledger's `defaultDivision` (for example, Drilling → QUARRY). All divisions must belong to the company.
8. Warnings: the caller's warnings plus the negative cash/bank check (when switched on). If any exist and `confirmWarnings` is not set, throw `WarningsError` (409).
9. `nextNumber` with prefix `PUR- SAL- PAY- RCT- JV- CON- PRD- CN- DN- ADJ- YC-`.
10. Insert the voucher (`totalAmount` = `displayAmount` or ΣDr) and its entries (each copies the date, company and division).
11. Write an audit row (CREATE, VOUCHER).

### `StockBook` (one per transaction)

- `load(itemIds)`: `SELECT … FOR UPDATE` on the item rows, then loads them. Items must be active and belong to the company.
- `priceOutflows(lines)`: simulates outward moves to find their values *before* the voucher is built (so the COGS and stock lines are known).
- `move(id, 'in'|'out', qty, inValue, meta)`: applies `stockInward` / `stockOutward`, updates `items` (`currentStock`, `stockValue`, `avgCost`), and inserts an `item_movements` row (with an auto-increment `seq`).
- Weighted average: an item stores **both** qty and value. An outward move takes `value × q / qty`; taking the whole stock takes the whole remaining value. So the stock ledger balance equals Σ item `stockValue`, and Books Health checks this.

## 4. Pure engine (`erp/engine/`)

| Function | Formula / rule |
|---|---|
| `computeProcessingBatch` | wastage = input × w% (0 ≤ w < 100); output = input − wastage; split outputs (must total 100 ± 0.001); total cost = input cost + direct costs; values are allocated by qty with the last part taking the remainder (`allocate`), so values always add up exactly |
| `computeBlastingBatch` | estimate = holes × yield% / 100; final = actual ?? estimate; total = consumables + drilling + labour; unit = total / final |
| `monthlyAverageCost` | ΣCost / ΣOutput (not the average of daily rates) |
| `computeSalesLine` | billedRate = base + transport; lineTotal = qty × billed; transportAmount = qty × transport |
| `splitGst` | Intra-state: CGST = SGST = round(taxable × rate / 200). Inter-state: IGST = round(taxable × rate / 100) |
| `isInterState` | Both state codes are known **and** differ |
| `ageingBucket` | 0-30 / 31-60 / 61-90 / 90+ days past the due date (or the bill date) |
| `yearCloseEntries` | Reverses each P&L ledger balance; the net goes to Reserves (credit for a profit) |
| `checkAllocation` | Requested > 0 and ≤ open amount |

## 5. Services, one by one

### `ErpAuthService` (`services/auth-masters.service.ts`)
- `login`: username **or** email, case-insensitive. Compares against a dummy bcrypt hash when the user is missing, so timing does not reveal valid usernames. Sets `lastLoginAt` and signs `{sub, typ:'erp', companyId}`.
- `devUsers` / `devLogin`: only when `ERP_DEV_LOGIN=1` and `NODE_ENV≠production`; otherwise 404.
- `switchCompany` (super admin only), `me`, `listUsers`, `createUser` (bcrypt 10, audit), `updateUser` (cannot deactivate yourself or change your own role; only a super admin can change a super admin; audit), `changePassword` (needs the current password; the new one must differ).

### `MastersService` (same file)
- `createLedger`: nature must match its group (CASH/BANK/CUSTOMER → ASSET, SUPPLIER → LIABILITY). Resolves the sub-group. Signed opening balance. `billWise` defaults to on for customers and suppliers. `syncOpening` keeps one OPENING bill. Audit.
- `updateLedger`: stock ledgers have no editable opening; system ledgers cannot be deactivated; the opening balance cannot change while the books are locked; calls `syncOpening`; audit.
- `createItem` (the stock ledger must have nature STOCK; **no audit**), `updateItem` (sale rate, alt unit and factor, HSN, GST 0–100; audit).
- `itemOpening`: only before any movement of that item. Writes an OPENING movement and adds the value to the stock ledger's opening balance. Respects the lock and closed years. **No audit row.**

### `VouchersService`
- `createVoucher`: type rules (Contra uses only cash/bank; a Payment must credit cash/bank; a Receipt must debit cash/bank), then `postVoucher`, then `bills.allocate`.
- `createPurchase`: lines in the main or alt unit (qty × altFactor); value = entered qty × rate; GST INPUT; duplicate-bill warning; stock in; tax lines; raises a CR bill.
- `createSalesInvoice`: FINISHED_GOOD items only; COGS priced first; Sales (base part, SALES division) + Transport Income (VEHICLE division, vehicle cost centre) + Output GST; Dr COGS / Cr stock; an invariant check that the moved value equals the priced value; invoice number `INV-`; raises a DR bill.
- `cancel`, `getInvoice` (`internal` adds base/transport/cost), `listVouchers` (max 500), `getVoucher`.

### `ProductionService`
- `config` gives defaults, active items and direct-expense ledgers. `updateDefaults` validates the JSON shape: item codes and categories, wastage < 100, splits = 100, no duplicates.
- `previewProcessing` / `previewBlasting` run the same build inside a transaction **without** writing anything (they do take item row locks briefly).
- `createProcessing`: input RAW_MATERIAL → outputs FINISHED_GOOD; Dr output stock / Cr input stock / Cr direct-cost ledgers (ABSORB) or Production Payable (ACCRUE); batch row; movements PRODUCTION_OUT and PRODUCTION_IN.
- `createBlasting`: consumables (CONSUMABLE) → raw stone (RAW_MATERIAL); drilling and labour ledgers default to `DRILLING_COST` / `BLASTING_LABOUR`.
- `directCostPolicy`: ABSORB or ACCRUE, plus the optional "absorbed more than booked" warning.

### `MembersService`
- `create`: makes the ledger first ("<name> – Staff A/c" as LIABILITY, "Vehicle Running – <reg>" or "Machinery Maintenance – <name>" as INDIRECT_EXPENSE), then the member, then the cost centre (vehicle or machine), then an audit row. Vehicles need a registration number.
- `update`: renames the ledger, sets its division and active flag, and syncs the cost centre's active flag. **It does not rename the cost centre** when the registration number changes.
- `list`: the period debit and credit of each member's ledger; for vehicles, the trip count (sales invoices with a matching vehicle number).

### `ReportsService`
- `ledgerBalances` is the shared raw-SQL engine: opening + pre-period + period Dr/Cr, posted vouchers only, optional division filter.
- `trialBalance`, `balanceSheet` (profit = income − expense over all time, including P&L ledger opening balances), `profitLoss` and `divisionPL` (periods default to the day after the last closed year; YEAR_CLOSE excluded; direct expenses split into incurred and absorbed), `expenseAnalysis` (excludes PRODUCTION and YEAR_CLOSE), `yieldReport`, `stockSummary` (from `item_movements` of posted vouchers or openings), `ledgerStatement`, `balances`, `salesRegister`, `purchaseRegister`, `consolidated`, `dashboard`.

### `BillsService`, `TaxService`, `NotesService`, `AccountingService`, `AccountingReportsService`
These are described in [BUSINESS_WORKFLOWS.md](BUSINESS_WORKFLOWS.md), W5–W9 and W11–W16.

## 6. Background work

There are no queues, cron jobs or workers. The only automatic work is the start-up `ensure()` and the seed in the Docker CMD.

Next: [API_REFERENCE.md](API_REFERENCE.md).
