# Implementation Roadmap

Nothing below is started. Each phase needs approval. Effort is a rough developer-day estimate including tests.

## Phase 0 — Confirm with the client (no code)

| Question | Affects |
|---|---|
| Is GST charged on sales / claimed on purchases? Which rates? | Phase 3 |
| Financial year start (April?) and voucher-number format per year | Phase 1 |
| Do they need sales / purchase returns, and how often? | Phase 2 |
| Bill-wise tracking: by invoice or only running balance? | Phase 2 |
| Wastage: absorb (current) or show loss in P&L? | Engine |
| Standard crusher output split for Bita | Production defaults |
| Weighbridge / dispatch slips needed? | Separate module |
| Sample of the Abu Dhabi accountant's report | Phase 2 |
| Block or only warn on negative cash / duplicate bill? | Phase 1 |

## Phase 1 — Safety before daily use (≈ 5–7 days)

1. Financial year table + period lock in `postVoucher` / `cancelVoucher`.
2. Audit log for master changes + "Changes" tab in Activities.
3. Idempotency key on posting endpoints; duplicate supplier bill warning; negative cash/bank warning.
4. F2 date shortcut; Alt+G decision; per-user shortcut storage.
5. Hide Swagger `/api/docs` in production [CONFIRM]; force password change on first login.

## Phase 2 — Receivables, payables, returns (≈ 8–10 days)

1. Bill-wise references on invoices/purchases; allocation on receipts/payments.
2. Outstanding + ageing reports; party statement with pending bills.
3. Credit note / debit note (with and without items).
4. Abu Dhabi accountant report layout (after sample).
5. Quick Action strip and Simple mode for Money In / Money Out.

## Phase 3 — Compliance & banking (only if confirmed, ≈ 6–10 days)

1. GST: tax ledgers, item HSN/rate, party GSTIN/state, invoice tax, GSTR summaries.
2. Bank reconciliation.
3. Cash-flow statement.
4. Account sub-groups.

## Phase 4 — Year end (≈ 3 days)

1. Year close journal, carry-forward, new year numbering.
2. Comparative Balance Sheet / P&L (this year vs last).

## Phase 5 — Housekeeping (≈ 2 days)

1. Drop the 34 unused legacy tables (after backup and confirmation that Weighbridge is not needed).
2. Merge the two product screens or rename them clearly.
3. Vehicle picker on sales invoice (keeps trips accurate).
4. Paging on registers beyond 500 rows.

## Operations (outside code, now)

- Enable Coolify **Docker cleanup** on hetzner-server4 (disk reached 100 % on 22 Dec 2026 and stopped the database).
- Daily database backup (Coolify scheduled backup or `pg_dump` cron) and HTTPS custom domain.
- Make the GitHub repository private.
