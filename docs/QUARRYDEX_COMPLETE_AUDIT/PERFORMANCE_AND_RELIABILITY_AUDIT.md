# Performance and Reliability Audit

## Measured (local laptop, embedded Postgres, `qd_audit3`, Kohinoor)

**Write throughput:**

| Load | Result |
|---|---|
| 400 payments, 20 concurrent | 6.3 s total, ≈ 15.8 ms per voucher, 0 failures |
| 4,000 payments, 40 concurrent | 76 s total, ≈ 19 ms per voucher, 0 failures |

**Read latency as the data grows:**

| Endpoint | ~990 entries | ~9,000 entries |
|---|---|---|
| Trial Balance | 16 ms | 123 ms |
| Balance Sheet | 18 ms | 121 ms |
| Profit & Loss | 8 ms | 55 ms |
| **Dashboard** | 136 ms | **960 ms** |
| Books Health | 48 ms | 160 ms |
| Outstanding | 16 ms | 34 ms |
| **Cash Flow (one day)** | 85 ms | **773 ms** |
| **Ledger statement, Cash (all lines)** | — | **332 ms** (returns every line; 4,000+) |
| Voucher list (take 500) | — | 53 ms |

Latency grows roughly linearly with the number of entries. At a few hundred vouchers a day, a year adds roughly 100k–200k entries; this was **extrapolated, not measured**. At that size the dashboard, cash flow and statements would take several seconds (QD-017).

## Causes found in code

| Pattern | Where |
|---|---|
| Every balance report aggregates from `FAR_PAST`; there are no snapshots, even after a year close | `reports.service.ts:229-252` |
| Dashboard runs about 10 queries, including a full `ledgerBalances` | `reports.service.ts:31-217` |
| Cash flow loads every cash/bank voucher in the period with all its entries into memory | `accounting-reports.service.ts:47-52` |
| Ledger statement returns all lines; lists are capped but cannot page | `reports.service.ts:652`; QD-003/QD-004 |
| Books Health runs a TB plus two full outstanding computations | `accounting-reports.service.ts` `booksHealth` |
| Production preview takes row locks on each refresh | QD-032 |
| Indexes | Good for the main paths: `voucher_entries [companyId, ledgerId, date]`, `[companyId, divisionId, date]`, `[voucherId]`; `item_movements [companyId, itemId, date]` |

No N+1 patterns were found in the hot paths: reports use grouped SQL.

## Reliability

- **Transactions:** one `$transaction` per document, with a 20 s timeout and one retry on deadlock or serialization failure. Partial saves were never observed (C17, races H5–H9).
- **Concurrency:** row locks on items and bills, plus unique keys, gave correct results under every race test.
- **Start-up:** the Docker CMD retries `migrate deploy`; `ensure()` errors are logged and do not crash the server.
- **Not tested:** DB connection loss, process crash mid-request, Postgres failover.
- **No CI:** no automated test run on push (QD-033).
