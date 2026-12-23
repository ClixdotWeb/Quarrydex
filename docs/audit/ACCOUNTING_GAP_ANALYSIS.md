# Accounting Gap Analysis (vs TallyPrime)

Status values: **Implemented** · **Partial** · **Missing** · **Not required** · **Confirm** (business decision needed).

| # | Capability | Status | Evidence / what exists | Gap |
|---|---|---|---|---|
| 1 | Company & financial year configuration | **Partial** | `companies` with name, code, business type, currency ₹, GSTIN field (`taxNumber`), production defaults | No financial-year record, no books-beginning date, no company edit screen (seeded) |
| 2 | Chart of accounts | **Implemented** | Seeded per company: cash, bank, capital, sales, transport income, COGS, stock ledgers, direct & indirect heads | — |
| 3 | Account groups | **Partial** | 6 fixed groups (Asset, Liability, Equity, Income, Direct Exp, Indirect Exp) + nature (Cash, Bank, Customer, Supplier, Stock, General); Balance Sheet shows Tally-like headings derived from these | No user-defined sub-groups (e.g. "Fixed Assets", "Duties & Taxes", "Loans") or nesting |
| 4 | Ledgers | **Implemented** | Create / rename / opening Dr-Cr / deactivate; inline creation from pickers; default division | No address / GSTIN / credit-limit on party ledgers |
| 5 | Double-entry | **Implemented** | `validateEntries` Σ Dr = Σ Cr, atomic transaction, TB "Balanced" check | — |
| 6 | Journal | **Implemented** | F7, auto-balancing next line | — |
| 7 | Payment | **Implemented** | F5 | No negative cash/bank warning |
| 8 | Receipt | **Implemented** | F6 | — |
| 9 | Contra | **Implemented** | F4, cash/bank only | — |
| 10 | Purchase voucher | **Implemented** | F9, stock + party, Load/CFT | No purchase return, no tax, no duplicate-bill check |
| 11 | Sales voucher | **Implemented** | F8, invoice, transport bundled, COGS, print | No sales return, no tax |
| 12 | Credit note | **Missing** | — | Needed for returns / rate disputes / short loads [CONFIRM frequency] |
| 13 | Debit note | **Missing** | — | Same, supplier side |
| 14 | Accounts payable | **Partial** | Supplier ledger balances (Parties screen, BS Sundry Creditors) | No bill-wise (against-reference) settlement, no due dates, no ageing |
| 15 | Accounts receivable | **Partial** | Customer balances, dashboard "to collect" | Same: no bill-wise, no ageing, no reminders |
| 16 | Cash & bank management | **Implemented** | Bank screen, cash/bank book, contra, dashboard balances | — |
| 17 | Bank reconciliation | **Missing** | — | No cleared/bank date on entries, no BRS report |
| 18 | GST | **Missing** | Only company GSTIN printed on invoice | No tax ledgers, rates, HSN, GSTR reports [CONFIRM: are sales GST-billed? quarry products usually 5 %] |
| 19 | Inventory valuation | **Implemented** | Weighted average, stock ledgers reconcile to items, Stock Summary | No FIFO option (not needed) |
| 20 | Cost centres | **Partial** | Divisions on every line + Division P&L; per-vehicle and per-machine ledgers | No second level (e.g. vehicle as cost centre across several expense heads) |
| 21 | Profit & Loss | **Implemented** | Detailed, gross/net, absorbed direct costs, division filter, consolidated | — |
| 22 | Balance sheet | **Implemented** | Grouped, item-wise stock, cumulative P&L | No comparison periods |
| 23 | Trial balance | **Implemented** | Opening / period / closing, division, consolidated | — |
| 24 | Cash flow | **Missing** | Cash book exists | No cash-flow statement / funds flow |
| 25 | Day book | **Implemented** | Single day, Alt+←/→, type filter | — |
| 26 | Financial year closing | **Missing** | — | No period lock, no FY close, P&L accumulates forever into "current" profit, numbering never resets |
| 27 | Audit trail | **Partial** | Voucher created by / at, cancelled by / at / reason; Activities report; immutable posted vouchers | Master changes (ledger rename, opening balance, item rate, user role) not logged; legacy `audit_logs` table unused |

## Additional findings

| Item | Status | Note |
|---|---|---|
| Voucher alteration (Tally Alt+A / edit) | **Missing by design** | Cancel + re-enter. Safe but slower for typos in narration. [CONFIRM] whether a "correct narration/reference only" edit is wanted |
| Post-dated / future-date control | **Missing** | Any date accepted |
| Multi-currency | **Not required** | INR only (Abu Dhabi accountant reads INR reports) [CONFIRM] |
| TDS / TCS | **Confirm** | Transport contractors may need TDS |
| Interest, budgets, scenarios | **Not required** | Not in meetings |
| Payroll (PF/ESI) | **Not required** | Staff A/c with salary journal covers the meeting need |
| Abu Dhabi accountant report format | **Missing** | Waiting for sample |

## Priority view

1. **Must have before real use:** FY / period lock (26), negative cash warning (7), master audit log (27), duplicate supplier bill check (10).
2. **High value for this business:** bill-wise receivables + ageing (15), credit/debit notes (12–13), Abu Dhabi report format.
3. **Depends on client:** GST (18), bank reconciliation (17), cash-flow (24), account sub-groups (3).
