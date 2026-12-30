# 08 · Quarry Accounting Integration

Rule: **formulas in `backend/src/erp/engine/costing.ts` do not change.** This document only defines how their outputs map to accounting and which gaps around them are closed.

## 1. Existing mapping (kept)

| Operation | Engine output | Accounting [EXISTS] |
|---|---|---|
| Blasting | estimated / actual loads, consumables value, drilling, labour, total cost, cost per load | Dr Raw Stone Stock / Cr Consumables Inventory / Cr Drilling / Cr Blasting Labour |
| Crushing (Bita) | input value, wastage qty, output split, unit cost | Dr output stock / Cr Raw Stone Stock / Cr direct expenses |
| Washing (Kohinoor) | 25 % wastage, 70/30 split, unit cost (wastage absorbed) | Dr Finished Goods (M-Sand, Clay Sand) / Cr Raw Material (Quarry Dust) / Cr direct expenses |
| Raw material consumption | weighted average value | Stock credit as above |
| Finished goods | value by quantity | Stock debit as above |
| Sales of finished goods | COGS at weighted average | Dr COGS / Cr Finished Goods |
| Division | batch division, ledger default division | Division P&L |

## 2. Gap 1 — production direct costs (risk R1)

Today a batch credits the direct-expense ledger with whatever cost is typed, with no link to a booked expense. Design (company chooses per ledger) [CONFIRM F5 in questionnaire]:

| Mode | Batch credit goes to | Settlement | Control |
|---|---|---|---|
| **ABSORB** (default, current behaviour) | the direct-expense ledger | expense booked by Payment / Journal before or after | Warning when, for the FY-to-date, absorbed > booked on that ledger; month-end report "Absorbed vs Incurred" |
| **ACCRUE** | `Production Expenses Payable` (liability) with the ledger kept on `production_batch_costs` | Payment Dr Production Expenses Payable / Cr Cash | Payable balance shows unpaid production costs |

No historical batch is reposted; the mode applies from the switch date.

## 3. Gap 2 — wastage visibility (optional) [CONFIRM F1, F2]

| Option | Posting | Formula change? |
|---|---|---|
| A. Absorb (current) | none | No |
| C. Normal + abnormal | Up to standard % absorbed (as today); wastage above standard: value at unit cost → Dr Abnormal Process Loss / Cr output stock in the same voucher | No change to `computeProcessingBatch`; an extra split of its result |

Wastage quantity reporting (Stock Summary, Yield) stays as is.

## 4. Gap 3 — by-products [CONFIRM F3]
If washed clay / slurry is sold, add it as an output item with its own split % (already supported by the engine). No new logic.

## 5. Expenses by operation

| Expense | Ledger | Division | Cost centre [NEW] |
|---|---|---|---|
| Drilling, blasting labour | Quarry Direct group | QUARRY | site (if multiple quarries) |
| Explosives consumed | via blasting batch | QUARRY | site |
| Crusher labour / power | Plant Direct group | PLANT | machine (optional) |
| Washing labour / power-water | Plant Direct group | PLANT | — |
| Diesel, repairs, tyres, batta | Vehicle Running – each | VEHICLE | that vehicle |
| Spares, service | Machinery Maintenance – each | PLANT / QUARRY | that machine |
| Salaries | Salaries + Staff A/c | per employee division | — |
| Transport income | Transport Income | VEHICLE | vehicle from the invoice's vehicle picker |

Cost-centre P&L per vehicle = transport income tagged to the vehicle − its running costs.

## 6. Inter-company (Bita ↔ Kohinoor) [CONFIRM E3]
Bita sells quarry dust to Kohinoor: Bita sales invoice + Kohinoor purchase invoice, created together by an "inter-company transfer" action, linked by a shared reference; consolidated reports eliminate the inter-company sale and purchase.

## 7. Production cost reports
Yield (daily, monthly average) [EXISTS], Absorbed vs Incurred per direct ledger [NEW], Cost per load trend by division / site [NEW], Abnormal loss report (if option C) [NEW].
