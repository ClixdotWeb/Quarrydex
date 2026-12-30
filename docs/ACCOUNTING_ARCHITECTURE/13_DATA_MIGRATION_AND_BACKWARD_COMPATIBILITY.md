# 13 · Data Migration and Backward Compatibility

## 1. Principles

- **Additive only:** new tables, new nullable columns, enum values appended. No column dropped or retyped.
- **No existing financial record is changed.** Backfills only fill new columns (e.g. `financialYearId`) or create new derived rows (opening bill refs) that leave every ledger balance identical.
- Every migration is tested on a **copy of the production database** first (restore of the latest backup into a scratch DB), with balance snapshots compared before/after.
- Every feature behind a company flag; turning a flag off restores today's behaviour without data loss.

## 2. Migration steps per milestone

| Milestone | Migration | Backfill | Verification |
|---|---|---|---|
| M1 | `financial_years`, vouchers.`financialYearId`, `idempotencyKey`, `documentType`, `audit_logs` reshape | Create FY rows covering all existing voucher dates [CONFIRM FY start]; set `financialYearId` by date; `documentType` from voucherType + links | TB, BS, P&L identical before/after (snapshot diff = 0) |
| M2 | `ledger_groups`, ledgers.`groupId` + party/bank columns | Seed tree; map ledgers by systemKey/nature/group; unmapped → primary root | Each ledger's `group` == its group's primary |
| M3 | `bill_refs`, `bill_allocations`, `purchase_invoices` (+items) | For each customer/supplier: open balance → one OPENING ref ("Opening balance till go-live"); existing invoices → NEW_REF rows; existing receipts/payments → allocated oldest-first **only if the company accepts auto-allocation [CONFIRM]**, else On Account; existing purchase vouchers → purchase_invoices rows from their lines | Σ open refs per ledger = ledger balance |
| M4 | credit/debit note tables, enum values | none | — |
| M5 | `cost_centres`, entries.`costCentreId`, production cost mode | Cost centres from existing vehicles/machines; past entries left without cost centre | Division P&L unchanged |
| M6 | instrument + bankDate columns | none (all unreconciled) | — |
| M7 | tax tables/columns | none (tax starts from the enable date) | — |
| M8 | number sequence FY column | existing sequences stay as "no FY" | — |

## 3. API compatibility

- Old request bodies keep working (new fields optional).
- Old responses gain fields only.
- Frontend and backend deploy together (same Docker Compose), so no long-lived version skew; still, the backend accepts both shapes for one release.

## 4. Rollback strategy

| Level | How |
|---|---|
| Feature | Turn the company flag off (code paths fall back to current behaviour) |
| Release | Redeploy the previous image (Coolify keeps it — keep Docker cleanup set to retain the last 2 images) |
| Schema | Down-migration scripts for each additive migration (drop new tables/columns); safe because old code ignores them |
| Data | Restore the pre-migration backup (taken automatically before each deploy that has a migration) |

## 5. Risks

| Risk | Mitigation |
|---|---|
| Opening-bill split wrong for old customers | Single OPENING ref per party; accountant can split later |
| Auto-allocation disagrees with reality | Default to On Account unless the company opts in |
| FY assignment for odd historical dates | Report vouchers outside any FY before migrating; fix with the accountant |
| Large migration on server with low disk | Check disk (≥ 30 % free) before deploy — disk filled once already |
