# Existing Business Logic

Every formula below is copied from source, not assumed. File references are relative to `backend/src/erp`.

## 1. Numbers and dates [FACT, `engine/decimal.ts`, `core/posting.service.ts`]

- Money rounded to 2 dp, quantity to 3 dp, rates to 4 dp, using exact decimals (no floats).
- Business "today" = date in `BUSINESS_TZ` (default Asia/Kolkata).
- Any real calendar date is accepted on a voucher (past or future). **No period / financial-year lock exists.**

## 2. Stock valuation — weighted average [FACT, `engine/costing.ts` `stockInward/stockOutward`, `core/posting.service.ts` `StockBook`]

- Each item keeps `currentStock`, `stockValue`, `avgCost = stockValue / currentStock`.
- Inward (purchase, production output, opening): add qty and value.
- Outward (sale, production input, consumables): value = qty × current average; the last unit takes the remaining value so the ledger never drifts.
- Rows are locked (`SELECT … FOR UPDATE`) during posting. Negative stock is refused.
- Every movement is written to `ItemMovement` with a running balance and a global `seq`.
- Invariant: each STOCK ledger balance = sum of its items' `stockValue` (asserted in e2e tests).

## 3. Kohinoor washing / Bita plant processing [FACT, `engine/costing.ts` `computeProcessingBatch`]

```
wastage_qty   = input_qty × wastage% / 100
output_qty    = input_qty − wastage_qty
input_cost    = value of input taken from stock at weighted average
total_cost    = input_cost + Σ direct costs (labour, power/water …)
unit_cost     = total_cost / output_qty          ← wastage cost is absorbed
output_i qty  = output_qty split by split% (must total 100 %)
output_i value= total_cost split by output qty
```

Example verified in tests: 800 CFT Quarry Dust @ ₹50 + ₹8,000 direct → 200 wastage, 600 out → M-Sand 420 + Clay Sand 180, **₹80/CFT**.

Defaults (editable in Settings, stored in `companies.productionDefaults`):
- Kohinoor washing: input QUARRY_DUST, wastage 25 %, M-Sand 70 % / Clay Sand 30 %.
- Bita plant processing: input RAW_STONE; wastage % and split typed per batch ("until the plant gives standard figures") [CONFIRM standard crusher splits].

**Posting (PRODUCTION voucher):** Dr each output's stock ledger (value) / Cr input stock ledger (input cost) / Cr each direct-expense ledger (absorption). Wastage has **no separate ledger** — its cost lives inside the output value.

## 4. Bita blasting [FACT, `computeBlastingBatch`]

```
estimated_output = holes × yield% / 100          (default yield 90.9 % ≈ 55 holes → 50 loads)
final_output     = actual loads counted, if typed, else estimated
total_cost       = consumables (gel, detonator, wire at weighted avg) + drilling + blasting labour
cost_per_load    = total_cost / final_output
```
Per-hole hints: Gel 2, Detonator 1, Wire 5.5 m (editable per batch and in Settings).
Posting: Dr Raw Stone Stock / Cr Blasting Consumables Inventory / Cr Drilling Charges / Cr Blasting Labour.

Monthly average cost = Σ total cost / Σ output (Yield Report) — smooths day-to-day rock / rain variance.

## 5. Purchase [FACT, `services/vouchers.service.ts` `createPurchase`]

- Party must be SUPPLIER, CASH or BANK nature.
- Line value = qty × rate (2 dp). If bought in the item's second unit (Load): stock qty = loads × factor (item default, e.g. 100 CFT, or a per-line factor); **amount stays loads × rate**.
- Posting: Dr item stock ledger(s) / Cr party. Stock moves in at that value.
- Not checked: duplicate supplier bill number, GST.

## 6. Sales invoice [FACT, `createSalesInvoice`, `engine/costing.ts` `computeSalesLine`]

- Customer must be CUSTOMER, CASH or BANK.
- Line billed rate = base rate + transport rate; customer copy shows one rate.
- Posting:
  - Dr customer (total)
  - Cr Sales (base part) — SALES division
  - Cr Transport Income (transport part) — VEHICLE division
  - Dr Cost of Goods Sold / Cr stock ledger at weighted average (repeated items on one bill priced in order)
- Overselling (more than stock) is refused.
- Voucher amount shown = invoice total (COGS lines are excluded from the display amount).

## 7. Payment / Receipt / Journal / Contra [FACT, `engine/posting.ts` `validateEntries`, `createVoucher`]

- ≥ 2 lines; each line is Dr or Cr, > 0; Σ Dr = Σ Cr exactly.
- STOCK ledgers cannot be used (stock only moves via purchase / production / sales).
- Contra: cash and bank ledgers only.
- Division: voucher default (Payment/Journal/Contra → ADMIN, Receipt → SALES); each line takes its ledger's `defaultDivision` when the ledger has one (e.g. Drilling Charges → QUARRY, Vehicle Running – X → VEHICLE).
- **Not checked:** cash / bank going negative (no warning).

## 8. Cancellation [FACT, `PostingService.cancelVoucher`]

- No edit, no delete. Cancel = status `CANCELLED` + who / when / reason; lines stay but every report filters `status = 'POSTED'`.
- Stock vouchers: stock is restored; refused if a later movement exists on the same item ("cancel newest first") or if stock would go negative.

## 9. Numbering [FACT, `nextNumber`]

Per company and type, atomic counter in `number_sequences`: PUR-, SAL-, PAY-, RCT-, JV-, CON-, PRD-, INV-, WSH-, BLS-, PLT- + 6 digits. No yearly reset.

## 10. Members (employees, vehicles, machines) [FACT, `services/members.service.ts`]

| Kind | Auto ledger | Group | Default division |
|---|---|---|---|
| Employee | "<name> – Staff A/c" | LIABILITY | ADMIN (editable) |
| Vehicle | "Vehicle Running – <reg no>" | INDIRECT_EXPENSE | VEHICLE |
| Machinery | "Machinery Maintenance – <name>" | INDIRECT_EXPENSE | PLANT |

- Salary: Journal Dr Salaries / Cr Staff A/c; payment Dr Staff A/c / Cr Cash. Balance Cr = due, Dr = advance.
- Vehicle trips = count of posted sales invoices whose vehicle no. matches the registration (letters/digits only).
- Deactivating a member deactivates its ledger.

## 11. Reports [FACT, `services/reports.service.ts`]

- All balances from `voucher_entries` of POSTED vouchers + ledger opening balance (signed, Dr +).
- Balance Sheet: Assets vs Capital + Liabilities + **Profit & Loss A/c (cumulative since start)**; stock-in-hand item-wise; difference in opening balances shown separately.
- P&L: direct expenses shown net of what production absorbed into stock (so it is not double counted with COGS).
- Division P&L: same by division; ledger opening balances excluded from division views.
- Consolidated: same report per company side by side (Super Admin).

## 12. Which operations create accounting entries

| Operation | Accounting? | Why |
|---|---|---|
| Purchase | Yes | Stock + party |
| Production batch (washing / plant / blasting) | Yes (PRODUCTION voucher) | Moves value from inputs and direct costs to outputs |
| Wastage | **No separate entry** | Cost absorbed into output (company policy as built) [CONFIRM if a "normal loss" ledger is wanted] |
| Sales invoice | Yes | Revenue, transport income, COGS |
| Payment / receipt / journal / contra | Yes | |
| Yield %, per-hole hints, defaults, sale rate, Load factor | No | Operational settings |
| Vehicle trips | No | Derived from invoices |
