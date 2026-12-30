# 11 · Financial Reporting Architecture

## 1. One source, one balance function

All financial reports read **posted** `voucher_entries` (status POSTED) + ledger books-beginning opening — through the existing `ReportsService.ledgerBalances(company, from, to, division?)` [EXISTS], extended with `costCentreId?` and FY-aware defaults. No report keeps its own totals.

Supporting sources (read-only): `item_movements` (stock), `bill_refs` + `bill_allocations` (outstanding), `voucher_tax_lines` (GST), `production_batches` (yield), `audit_logs`.

## 2. FY semantics

| Report | Period rule |
|---|---|
| P&L, cash flow, registers, GST | Within the selected FY (from–to inside it); YEAR_CLOSE vouchers excluded from P&L |
| Balance sheet, TB closing, outstanding, stock valuation | As on a date; opening = everything before (books-beginning opening + all earlier entries) |
| After year close | BS shows Reserves & Surplus instead of "current P&L" for closed years |

## 3. Report catalogue

| Report | Status | Source |
|---|---|---|
| Day Book | Exists | vouchers |
| Cash Book / Bank Book | Exists (`/reports/cash`) | entries on CASH/BANK |
| Sales Register | Exists (`/sale/bill`) | sales_invoices |
| Purchase Register | Exists (`/purchase/bill`) → backed by purchase_invoices | documents |
| Journal Register | New | vouchers type JOURNAL |
| Credit / Debit Note Register | New | documents |
| Ledger statement / General Ledger | Exists | entries |
| Trial Balance | Exists (+ group-wise rollup new) | ledgerBalances |
| Profit & Loss | Exists (+ group rollup, comparative FY new) | ledgerBalances + production absorption |
| Balance Sheet | Exists (+ group tree, comparative new) | ledgerBalances + items |
| Cash Flow (direct) | New | cash/bank entries classified by counter-ledger group |
| Outstanding (receivable / payable) | New | bill_refs − allocations |
| Ageing | New | same, by due date buckets |
| Stock Valuation / Stock Summary | Exists | items, item_movements |
| Division P&L | Exists | entries by division |
| Cost-centre P&L | New | entries by costCentreId |
| Yield / production cost | Exists (+ Absorbed vs Incurred new) | production_batches |
| GST (GSTR-1, 3B, ITC) | New, if enabled | voucher_tax_lines |
| Audit trail | Partial (Activities) → full with audit_logs | audit_logs + vouchers |
| Abu Dhabi accountant format | New after sample | ledgerBalances |

## 4. Consistency checks (shown as a "Books health" panel for the accountant)

1. TB balanced (Σ Dr = Σ Cr).
2. Stock ledgers = item valuation.
3. Bill-wise ledgers = open bills.
4. Tax ledgers = tax lines.
5. No posted voucher dated in a locked period after its lock time (audit).

## 5. Export

CSV [EXISTS on classic screens], Print/PDF via browser [EXISTS]; Excel export and Tally XML export are optional [CONFIRM I2].
