# 02 · Accounting Workflow Trace

Each trace: user input → calculation → records → Dr/Cr → stock + accounts together? → failure → duplicates.
Common to every posting workflow [FACT, `PostingService.run`]: everything happens inside **one database transaction**; any error rolls back the voucher, lines, stock and batch together; deadlocks are retried once. **No workflow has duplicate-submission protection on the server** — the only guard is the Save button being disabled while busy (`busy` state in each page) [FACT].

---

## 1. Quarry material purchase (e.g. Quarry Dust, gel, detonator, wire)

| | |
|---|---|
| Screen | `/erp/purchase` (F9) → `POST /api/erp/purchases` → `VouchersService.createPurchase` |
| User enters | Date, party (supplier / cash / bank), supplier bill no., division, lines: item, unit (CFT or Load if item has a second unit), qty, rate, narration |
| Calculation | `value = qty × rate` (2 dp). If Load: `stock qty = loads × altFactor` (default 100), value unchanged |
| Records | `vouchers` (PURCHASE, PUR-######), `voucher_entries`, `item_movements` (PURCHASE), `items` stock/value/avg updated |
| Entries | **Dr** item's stock ledger (e.g. Raw Material Inventory) · **Cr** supplier (credit) or Cash/Bank (paid now) |
| Together? | Yes — `StockBook.move` and `postVoucher` in the same transaction |
| Failure | Rolled back entirely |
| Duplicates | Not prevented; same supplier bill no. can be entered twice [FACT] |

## 2. Supplier payment

| | |
|---|---|
| Screen | `/erp/voucher/payment` (F5) → `POST vouchers` (type PAYMENT) |
| User enters | Dr line: supplier ledger + amount; Cr line: Cash/Bank; reference, narration |
| Rules | Must credit a cash or bank ledger; Σ Dr = Σ Cr |
| Entries | **Dr** Supplier · **Cr** Cash/Bank |
| Bill link | **None** — payment reduces the supplier's running balance only; it is not tied to a purchase bill [FACT] |
| Duplicates | Not prevented |

## 3. Finished goods sales

| | |
|---|---|
| Screen | `/erp/sales` (F8) → `POST sales-invoices` → `createSalesInvoice` |
| User enters | Date, customer (or cash/bank), vehicle no., lines: item, qty, base rate (pre-filled from item sale rate), transport rate |
| Calculation | `line = qty × (base + transport)`; transport part = `qty × transport`; COGS = qty × weighted average (in line order) |
| Records | `sales_invoices` (INV-), `sales_invoice_items`, `vouchers` (SALES, SAL-), `voucher_entries`, `item_movements` (SALE) |
| Entries | **Dr** Customer (total) · **Cr** Sales (base, SALES div) · **Cr** Transport Income (transport, VEHICLE div) · **Dr** Cost of Goods Sold · **Cr** stock ledger |
| Together? | Yes; invariant check that COGS equals stock value moved |
| Stock check | Overselling refused |
| Duplicates | Not prevented |

## 4. Customer receipt

| | |
|---|---|
| Screen | `/erp/voucher/receipt` (F6) |
| Entries | **Dr** Cash/Bank · **Cr** Customer (must debit cash/bank) |
| Bill link | None (running balance only) |
| Partial payment | Works only as "balance reduces"; no record of which invoice is partly paid |

## 5. Quarry production (Bita blasting)

| | |
|---|---|
| Screen | `/erp/production` → Daily blasting → `POST production/blasting` |
| User enters | Holes, yield %, consumables used (pre-filled per hole), drilling cost, blasting labour, actual loads (optional) |
| Calculation | `estimated = holes × yield%`; `output = actual ?? estimated`; `cost = consumables + drilling + labour`; `cost/load = cost / output` |
| Records | `production_batches` (BLS-), consumable `item_movements` (PRODUCTION_OUT), raw stone movement (PRODUCTION_IN), PRODUCTION voucher |
| Entries | **Dr** Raw Stone Stock (total cost) · **Cr** Blasting Consumables Inventory (consumables at avg) · **Cr** Drilling Charges · **Cr** Blasting Labour |
| Together? | Yes |

## 6. Washing / crushing production

| | |
|---|---|
| Screen | `/erp/production` → Washing (Kohinoor) / Plant processing (Bita) → `POST production/processing` |
| User enters | Input item & qty, wastage %, output split %, direct costs (ledger + amount) |
| Calculation | `wastage = input × w%`; `output = input − wastage`; `total cost = input value + direct`; outputs share total cost by quantity |
| Entries | **Dr** each output's stock ledger · **Cr** input stock ledger (input value) · **Cr** each direct-expense ledger used |
| Together? | Yes |

## 7. Material wastage

- No separate voucher or ledger. The wastage quantity is recorded on the batch (`wastageQty`) and in Stock Summary; its **cost stays inside the output value** (absorbed) [FACT].
- Effect: wastage is never visible as a loss in P&L; it raises the unit cost of good output. [CONFIRM policy — see 05.]

## 8. Production expenses (drilling, labour, power) — ⚠ important

How it actually works [FACT, `production.service.ts` lines 166–170 and 296–301]:
1. When the bill is paid: user enters Payment **Dr Drilling Charges / Cr Cash** (expense).
2. When the batch is posted, the batch **credits Drilling Charges** by the cost typed in the batch and debits stock.
3. Net: expense moved into stock value (absorption). P&L shows "incurred − absorbed".

Gap: step 2 does **not check** that step 1 happened. If the batch cost is typed but the expense is never booked (or booked for a different amount), the direct-expense ledger ends with a **credit balance**, stock value is raised, and **profit is overstated with no liability recorded**. See 07 (risk R1).

## 9. Vehicle and transport expenses

| Route | Entries |
|---|---|
| Members → Vehicles → **Spend** (opens Payment with the vehicle's ledger pre-filled) | **Dr** "Vehicle Running – <reg no>" (VEHICLE division) · **Cr** Cash/Bank |
| Or Payment F5 with generic ledgers | Dr Fuel / Diesel or Vehicle Maintenance or Driver Batta · Cr Cash/Bank |
| Transport income | Comes from the transport part of each sales invoice (Cr Transport Income, VEHICLE division) |

Result: Division P&L "Vehicle" = transport income − vehicle costs [FACT]. Two parallel ways to book diesel (generic "Fuel / Diesel" vs per-vehicle ledger) — [CONFIRM which one staff should use].

## 10. Cash and bank transfers

| Screen | `/erp/voucher/contra` (F4) |
|---|---|
| Rule | Every line must be cash or bank [FACT] |
| Entries | Deposit: **Dr** Bank · **Cr** Cash. Withdrawal: **Dr** Cash · **Cr** Bank |

## 11. Stock adjustments

**Not implemented** [FACT]. `ItemMovementType` has only OPENING, PURCHASE, PRODUCTION_IN, PRODUCTION_OUT, SALE. There is no way to record a physical-count difference, damage, or theft except:
- opening stock (only before any movement), or
- cancelling and re-entering vouchers.
Legacy enums `ADJUSTMENT_IN/OUT` exist in old unused tables only.

## Summary

| Workflow | Auto entries | Stock + accounts atomic | Duplicate guard | Bill-wise |
|---|---|---|---|---|
| Purchase | Yes | Yes | No | No |
| Supplier payment | Manual | n/a | No | No |
| Sales | Yes | Yes | No | No |
| Customer receipt | Manual | n/a | No | No |
| Blasting | Yes | Yes | No | n/a |
| Washing / crushing | Yes | Yes | No | n/a |
| Wastage | Absorbed (no entry) | — | — | — |
| Production expenses | Absorption credit | Yes | No | **Not reconciled to incurred cost** |
| Vehicle expense | Manual | n/a | No | No |
| Contra | Manual | n/a | No | n/a |
| Stock adjustment | **Not available** | — | — | — |
