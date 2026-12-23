# Proposed Accounting Architecture

Principle: **extend the existing posting engine, do not replace it.** Same stack (NestJS + Prisma + PostgreSQL + Next.js), same `ErpModule`, same `PostingService` as the single path that writes vouchers. No microservices, no new database.

## 1. What already satisfies the non-negotiables [FACT]

| Requirement | Current mechanism |
|---|---|
| Atomic financial transactions | `PostingService.run` → one Prisma `$transaction` (20 s timeout, deadlock retry) |
| Balanced entries | `validateEntries` + DB writes only through `postVoucher` |
| Immutable posted entries | No update/delete endpoint for vouchers or entries |
| Reversal | Cancel with reason (status flip; reports filter POSTED) |
| Multi-company isolation | `companyId` on every row; guard pins non-super-admins; all queries filter by company |
| Stock = ledger | StockBook row locks + invariant test |

## 2. Gaps to close (design)

### 2.1 Financial year & period lock (priority 1)
- New table `financial_years (companyId, name, startDate, endDate, status OPEN|LOCKED|CLOSED, lockedUntil)`.
- `postVoucher` and `cancelVoucher` refuse dates on or before `lockedUntil` and outside any OPEN year.
- Year close = a CLOSING journal (system type) moving P&L balance to Capital/Reserves; next year's openings come from closing balances (no copying of ledger openings).
- Number sequences gain an optional per-year reset (`PUR/26-27/000001`) [CONFIRM format].

### 2.2 Audit log for masters (priority 1)
- Reuse / replace the unused `audit_logs` table: `(companyId, userId, entity, entityId, action, before JSON, after JSON, at)`.
- Written inside the same transaction by Masters/Members/Users/Production-defaults services.
- "Activities" screen gets a second tab for master changes.

### 2.3 Idempotency & duplicate prevention (priority 1)
- Optional `Idempotency-Key` header on POST vouchers/purchases/sales/production; stored with a unique index `(companyId, key)` on `vouchers`. A retried request returns the first voucher.
- Purchase: warn (not block) when the same supplier + `referenceNo` already exists [CONFIRM warn vs block].
- Payment/Contra: warn when cash or bank would go below zero (setting per company: warn / block / ignore).

### 2.4 Bill-wise receivables & payables (priority 2)
- `bill_refs (companyId, ledgerId, voucherId, refNo, date, dueDate, amount, side)` created by sales invoices / purchases ("New Ref").
- Receipts/payments allocate against refs (`bill_allocations`), "On Account" when not allocated — same as Tally.
- Reports: Outstanding receivables/payables, ageing 0-30/31-60/61-90/90+.
- No change to existing ledger balances; allocation is an extra layer.

### 2.5 Credit / debit notes (priority 2)
- New voucher types `CREDIT_NOTE`, `DEBIT_NOTE` through `postVoucher`.
- With items: reverse stock at the original invoice's cost (sales return) or at purchase rate (purchase return); without items: rate difference / short supply.

### 2.6 GST (priority 3, only if confirmed)
- Tax ledgers (CGST/SGST/IGST output & input) with `systemKey`; item HSN + rate; party GSTIN + state.
- Sales/purchase line tax computed in the engine, added as extra entries; invoice print shows tax table.
- GSTR-1 / 3B summaries as reports.

### 2.7 Bank reconciliation (priority 3)
- `voucher_entries.bankDate` (nullable) set from a BRS screen; report: balance as per books vs bank.

### 2.8 Account sub-groups (priority 3)
- `ledger_groups (companyId, name, parentId, primaryGroup)`; `ledgers.groupId` optional. The 6 primary groups stay as the root so all existing reports keep working.

### 2.9 Cash flow (priority 3)
- Direct method from cash/bank ledger entries classified by the contra ledger's group.

## 3. Wastage accounting options [CONFIRM with the client's accountant]

| Option | How | When |
|---|---|---|
| **A. Absorb (current)** | Wastage cost included in output unit cost | Normal process loss — matches the meeting rule |
| B. Normal loss ledger | Dr "Process Loss" / Cr input stock for the wastage part | If the accountant wants wastage visible in P&L |
| C. Hybrid | Absorb up to standard % (e.g. 25 %), excess to "Abnormal Loss" | If they want to watch over-wastage |

Recommendation: keep A; add C later only if asked (engine already knows standard % and actual %).

## 4. Where things go in code

```
backend/src/erp/
  core/posting.service.ts      + period-lock check, idempotency lookup
  services/fy.service.ts       NEW financial years, lock, close
  services/audit.service.ts    NEW write/read audit log
  services/billwise.service.ts NEW refs, allocations, outstanding, ageing
  services/vouchers.service.ts + credit/debit notes, duplicate warnings
  engine/tax.ts                NEW (only if GST)
prisma/migrations/            one migration per feature, data-safe
frontend/app/erp/...          new screens listed in ACCOUNTING_UI_UX_BLUEPRINT.md
```

Each feature ships with engine tests, e2e checks and UI checks, the same way the current code does.
