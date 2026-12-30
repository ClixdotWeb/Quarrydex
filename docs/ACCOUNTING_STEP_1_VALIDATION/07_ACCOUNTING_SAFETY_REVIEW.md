# 07 · Accounting Safety Review

## 1. Safety checks

| Check | Result | Evidence |
|---|---|---|
| Double-entry balance | ✅ Safe | `validateEntries`: ≥ 2 lines, each Dr xor Cr > 0, Σ Dr = Σ Cr exactly (decimal); `postVoucher` is the only writer |
| Atomic transactions | ✅ Safe | `PostingService.run` → `$transaction` (timeout 20 s, deadlock retry ×1); stock, voucher, batch, invoice in one commit |
| Duplicate voucher prevention | ❌ Missing | No idempotency key, no unique reference; a network retry or double submit from two tabs posts twice |
| Reversal / cancellation | ✅ Safe (with limits) | Cancel keeps lines, marks CANCELLED, restores stock; refuses if later movements exist or stock would go negative |
| Posted voucher edits | ✅ Blocked | No update/delete endpoints for vouchers or lines |
| Audit logs | ⚠ Partial | Vouchers record creator and canceller; master changes (opening balances, ledger names, item rates, users, production defaults) leave no trace |
| Stock–accounting consistency | ✅ Safe | Stock ledgers only movable by the engine (`allowStockLedgers`); COGS equals stock value moved (asserted); e2e test checks ledger = item valuation after cancels |
| Cash / bank consistency | ⚠ Partial | Balances are always computed from lines (cannot drift), but nothing stops them going negative |
| Concurrent transactions | ✅ Safe | Item rows locked `FOR UPDATE`; numbering via atomic upsert increment; balances computed, not stored |
| Company isolation | ✅ Safe | Every query filters `companyId`; guard pins non-super-admin users; ledgers/items checked to belong to the company |
| Backup & recovery | ❓ Cannot verify | No backup job in repo; Coolify backup settings not inspected; on 22 Dec 2026 the server disk filled and Postgres stopped (data survived) |

## 2. Risks that can cause wrong financial records

| ID | Risk | Severity | Scenario |
|---|---|---|---|
| **R1** | Production direct costs credited without matching expense | **High** | Operator types ₹8,000 drilling in a blast batch; nobody books the drilling bill → Drilling Charges shows −₹8,000 (credit), stock +₹8,000, profit overstated by ₹8,000, no payable recorded |
| **R2** | Duplicate postings | **High** | Same purchase entered twice (two staff, or retry) → stock and payable doubled; only manual review catches it |
| **R3** | No period lock | **High** | A voucher dated last month (or a typo year 2062) silently changes closed figures already reported to the accountant |
| **R4** | Untracked master edits | Medium | Opening balance or ledger renamed after go-live; reports change with no record of who/when |
| **R5** | Negative cash | Medium | Cash payments exceed cash in hand → books show impossible negative cash, usually hiding an unrecorded receipt |
| **R6** | No stock adjustment | Medium | Physical yard count differs; staff "fix" it with fake purchases or sales, distorting revenue / cost |
| **R7** | Backup not verified | High (operational) | Disk / server loss with no tested backup = total data loss |
| **R8** | Cumulative P&L with no year close | Low now, High after 31 Mar | Year-wise profit and opening balances for next year cannot be produced cleanly |
| **R9** | Free-text vehicle no. | Low | Trip counts wrong; no money impact |

## 3. Critical items (must fix before the client relies on the books)

1. R1 — production cost vs booked expense (check or accrue).
2. R2 — duplicate prevention (idempotency + duplicate-bill warning).
3. R3 — period lock / financial year.
4. R7 — scheduled, tested database backups.
