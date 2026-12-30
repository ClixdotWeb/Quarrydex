# 01 · Existing Accounting Overview

Audited: `main` at `2840632` (23 Dec 2026). Audit only — no code, schema or API changed.
Labels: **[FACT]** verified in source/tests · **[ASSUMPTION]** inferred · **[UNKNOWN]** could not be verified.

## 1. Architecture in one paragraph [FACT]

All accounting lives in `backend/src/erp`. Every money or stock event goes through **one write path**: `PostingService.postVoucher` (`core/posting.service.ts`), inside one Prisma database transaction (`PostingService.run`). A voucher (`vouchers`) has ≥ 2 lines (`voucher_entries`) that must balance. Stock is valued at weighted average by `StockBook`, in the same transaction. All reports are computed live from posted voucher lines plus ledger opening balances — no stored running balances.

## 2. Feature map

| Feature | Frontend route | Backend API → service | Tables | Entry generation | Status |
|---|---|---|---|---|---|
| Chart of accounts | `/erp/masters/ledgers`, `/reports/accounts` | `GET/POST/PATCH ledgers` → MastersService | `ledgers` | — | Implemented |
| Account groups | (fixed enum in ledger form) | — | `ledgers.group` (6 values), `ledgers.nature` (6 values) | — | Partial (no sub-groups) |
| Voucher types | — | — | `vouchers.voucherType`: PURCHASE, SALES, PAYMENT, RECEIPT, JOURNAL, CONTRA, PRODUCTION | — | Implemented |
| Purchase | `/erp/purchase` (F9), `/purchase/bill` | `POST/GET purchases` → VouchersService / ReportsService | vouchers, voucher_entries, items, item_movements | Auto (Dr stock / Cr party) | Implemented |
| Purchase payment | `/erp/voucher/payment` (F5), Parties → Statement | `POST vouchers` | vouchers, voucher_entries | Manual Dr supplier / Cr cash-bank | Implemented (running balance only) |
| Sales | `/erp/sales` (F8), `/sale/bill`, `/erp/sales/[id]` | `POST/GET sales-invoices` | sales_invoices, sales_invoice_items, vouchers, voucher_entries, item_movements | Auto (customer, sales, transport, COGS, stock) | Implemented |
| Sales receipt | `/erp/voucher/receipt` (F6) | `POST vouchers` | same | Manual Dr cash-bank / Cr customer | Implemented (running balance only) |
| Payment / Receipt | F5 / F6 | `POST vouchers` (type rules in `createVoucher`) | same | Manual | Implemented |
| Contra / Journal | F4 / F7 | `POST vouchers` | same | Manual | Implemented |
| General ledger | `/erp/reports/ledger/[id]`, `/reports/cash` | `GET reports/ledger/:id` | voucher_entries | — | Implemented |
| Trial Balance | `/erp/reports/trial-balance` | `GET reports/trial-balance` | ledgers, voucher_entries | — | Implemented |
| Profit & Loss | `/erp/reports/profit-loss`, `/reports/inc-expenses` | `GET reports/profit-loss` | same + production_batch_costs (absorbed) | — | Implemented |
| Balance Sheet | `/erp/reports/balance-sheet` | `GET reports/balance-sheet` | same + items | — | Implemented |
| Cash & bank | `/members/bank`, `/reports/cash`, dashboard | `GET reports/balances?nature=CASH,BANK` | ledgers (nature CASH/BANK) | — | Implemented |
| Customer / supplier accounts | `/members/parties` | `GET reports/balances?nature=CUSTOMER,SUPPLIER` | ledgers (nature CUSTOMER/SUPPLIER) | — | Implemented |
| Outstanding balances | Parties (balance per party), dashboard "To collect" | same | — | — | Partial (party totals, not per bill) |
| Production accounting | `/erp/production` (Alt+F7) | `POST production/{processing,blasting}` → ProductionService | production_batches (+inputs/outputs/costs), vouchers | Auto PRODUCTION voucher | Implemented |
| Stock valuation & costing | `/erp/masters/items`, `/erp/reports/stock-summary`, `/erp/reports/yield` | `GET items`, `reports/stock-summary`, `reports/yield` | items, item_movements | Via purchase/production/sales | Implemented (weighted average) |
| Automatic journal generation | — | VouchersService, ProductionService | — | Purchase, Sales, Production | Implemented |
| Opening balances | Ledgers (opening Dr/Cr), Items (Opening stock) | `POST ledgers`, `PATCH ledgers/:id`, `POST items/:id/opening` | ledgers.openingBalance, item_movements (OPENING) | Stored on ledger, not as a voucher | Implemented |

## 3. Chart of accounts seeded per company [FACT, `backend/prisma/seed-erp.ts`]

Common: Cash (CASH), Bank – Current A/c (BANK), Capital Account, Sales, Transport Income, Cost of Goods Sold, Finished Goods Stock, Excavator / Machinery Rent, Fuel / Diesel, Driver Batta, Vehicle Maintenance, Office Rent, General Electricity, Salaries, Commission Expense.
Bita adds: Blasting Consumables Inventory, Raw Stone Stock, Drilling Charges, Blasting Labour, Crusher Direct Labour, Crusher Power.
Kohinoor adds: Raw Material Inventory, Washing Labour, Direct Power / Water.
Plus auto ledgers for every employee / vehicle / machine (see 03).

## 4. What is not in the system [FACT — searched, not found]

Bill-wise references, credit/debit note voucher types, tax (GST) ledgers or rates, cheque / instrument fields, bank-cleared dates, financial-year table, period lock, stock adjustment (physical count / damage) voucher, master-change audit log, idempotency keys, database backup job in the repo.

## 5. Information not available to this audit

- Production server database contents (real opening balances, volumes) [UNKNOWN].
- Whether Coolify backups are configured for the QuarryDex database [UNKNOWN] — nothing in `docker-compose.yml`.
- The company's accounting policies (GST registration, FY, credit periods) — see 05.
