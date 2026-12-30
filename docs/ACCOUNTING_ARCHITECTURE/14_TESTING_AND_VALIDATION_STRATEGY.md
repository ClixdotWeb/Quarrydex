# 14 · Testing and Validation Strategy

Existing suites stay green at every milestone: engine unit tests (10), API e2e (126 checks, `backend/test-erp-e2e.js`), UI (58 checks, `frontend/tests/erp-ui.test.js`). Tests run against a fresh database and a separate backend (port 4001) / frontend build (port 3005), never against the user's or the client's data.

## 1. Layers

| Layer | What | Tool |
|---|---|---|
| Engine | Pure functions: costing (unchanged), tax, allocation, ageing buckets, year-close computation | node:test |
| Posting | `PostingService.post` rules: balance, FY/lock, idempotency, allocations, tax sums, stock, audit | e2e against API |
| Workflows | Every flow in 03 end-to-end with exact Dr/Cr and report totals | e2e |
| UI | Keyboard paths, Simple vs Accountant mode, warnings dialogs, print | Playwright (headless Edge) |
| Migration | Run each migration on a restored copy of production; compare snapshots | script |
| Concurrency | Parallel posting on the same item / bill / number sequence | e2e with Promise.all |

## 2. Invariants asserted after every e2e section

1. TB balanced.
2. Each stock ledger = Σ item stock values.
3. Each bill-wise ledger = Σ open bill amounts.
4. Each tax ledger = Σ its tax lines.
5. Cancelled vouchers contribute nothing to any report.
6. Reports for a closed FY are unchanged after posting in the next FY.

## 3. Key test cases (examples)

| Area | Case | Expected |
|---|---|---|
| Idempotency | Same key posted twice | One voucher; second call returns it |
| Idempotency | Same key, different body | 409 |
| Period lock | Post dated ≤ lock | 423, nothing written |
| Period lock | Cancel a voucher in locked period | 423 |
| Bill-wise | Receipt 60,000 against 25,000 + 50,000 bills | First settled, second 35,000 paid, 15,000 open |
| Bill-wise | Over-allocate | 400 |
| Bill-wise | Cancel receipt | Bills re-open |
| Credit note | Return 100 CFT M-Sand | Stock +100 at original cost; customer reduced; COGS reversed |
| Debit note | Return 2 Load Quarry Dust | Stock −200 CFT; supplier reduced |
| Stock adjustment | Count 380 vs book 400 | Dr Shortage 20 × avg, stock 380 |
| Production R1 | ABSORB, batch drilling 8,000 with 5,000 booked | Warning; after confirm, posts |
| Production R1 | ACCRUE | Cr Production Expenses Payable 8,000; payment clears it |
| Production | Existing 800→600 CFT @ ₹80 example | Unchanged numbers (regression) |
| GST | Intra-state 5 % on 42,000 | CGST 1,050 + SGST 1,050 |
| GST | Inter-state | IGST 2,100 |
| Year close | Close FY with profit 6,000 | P&L FY report unchanged; BS Reserves +6,000; next FY P&L starts at 0 |
| Negative cash | WARN policy | Warning returned; posts after confirm |
| Audit | Change opening balance | audit_logs row with before/after |
| Concurrency | Two receipts allocate the last 10,000 of one bill | One succeeds, one 400 |
| Isolation | Kohinoor user reads Bita bills | 404/403 |

## 4. Acceptance per milestone

- All existing tests pass unchanged (regression gate).
- New tests for the milestone pass twice in a row on the same DB (re-runnable).
- Migration snapshot diff = 0 on a production copy.
- Accountant walkthrough on a staging copy signs off before enabling the flag in production.

## 5. Backup & recovery validation

Monthly: restore the latest backup into a scratch DB, run the invariant checks, record the result.
