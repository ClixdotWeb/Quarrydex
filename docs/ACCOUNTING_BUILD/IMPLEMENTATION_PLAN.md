# QuarryDex Accounting — Consolidated Implementation Plan

One build, one posting engine. Scope = `docs/ACCOUNTING_ARCHITECTURE/` (01–14). This file records how it is built on the code as it is today, not a new design.

## 1. Technical preparation (findings from the source, 24 Dec 2026)

| Area | Today | Reused as |
|---|---|---|
| Posting | `PostingService.run / postVoucher / cancelVoucher / nextNumber`, `StockBook` (FOR UPDATE, weighted average), `validateEntries` | The single engine. Every new document posts through `postVoucher`; new guards (period, FY, audit, idempotency) are added inside it so old call sites get them automatically |
| Ledgers | 6 primary groups (enum) × 6 natures, `systemKey`, `defaultDivision`, signed opening | Enum stays the reporting source of truth; new `ledger_groups` tree is a sub-classification (`ledgers.groupId`) |
| Vouchers | PURCHASE, SALES, PAYMENT, RECEIPT, JOURNAL, CONTRA, PRODUCTION; cancel = status CANCELLED + stock rollback | Enum appended: CREDIT_NOTE, DEBIT_NOTE, STOCK_ADJUSTMENT, YEAR_CLOSE |
| Stock | `items` + immutable `item_movements` | Movement types appended: SALES_RETURN, PURCHASE_RETURN, ADJUSTMENT_IN, ADJUSTMENT_OUT |
| Production | Blasting / processing formulas in `engine/costing.ts`; direct costs credited to expense ledgers (absorption) | Formulas untouched. Only the credit side of direct costs becomes configurable (ABSORB / ACCRUE) and a booked-cost check is added |
| Audit | Legacy `audit_logs` table (companyId, userId, action, module, recordId, old/new) unused by ERP | Reused as-is — no reshape needed |
| Settings | `companies.productionDefaults` JSON | New `companies.accountingSettings` JSON (policies, GST, production cost mode) |
| Sales invoice document | `sales_invoices` + items | Gains tax columns; bill refs link to it |

## 2. Dependency order (internal phases, one delivery)

```
P1 Schema (one additive migration)  ─┐
P2 Engine core: FY/lock, idempotency, audit, warnings, cost centre, bank fields
P3 Ledger groups + party/bank masters
P4 Bill-wise (refs from sales/purchase/opening; allocations in receipt/payment/journal/notes)
P5 GST (tax lines on sales/purchase/notes) — OFF until the company enables it
P6 Credit/Debit notes, Stock adjustment
P7 Production cost mode + Absorbed-vs-Incurred, cost-centre P&L
P8 Bank reconciliation
P9 Year-end close / reopen
P10 Reports: outstanding, ageing, cash flow, registers, GST, books health, audit trail, group TB
P11 Frontend screens + keyboard
P12 Tests at every phase (e2e sections 20+, engine unit tests, UI)
```

Shared files (one owner each, edited in this order): `schema.prisma` → `core/posting.service.ts` → `dto.ts` → services → `erp.controller.ts` → frontend `lib/erp/*`.

## 3. Posting rules added (all inside the existing engine)

| Rule | Where |
|---|---|
| Date must not be on/before `lockedUpTo`; date in a CLOSED financial year is refused (HTTP 423) | `postVoucher`, `cancelVoucher`, item opening |
| Voucher stamped with its financial year (if FYs are defined) | `postVoucher` |
| `Idempotency-Key` header: same key → same voucher returned; same key with a different body → 409 | `PostingService.idempotent` wrapping each create |
| Every create / cancel / master change / lock / FY close writes `audit_logs` with before/after | `PostingService.audit` |
| Warnings (negative cash/bank, duplicate supplier bill, production cost not booked) returned as HTTP 409 `{warnings}` unless `confirmWarnings: true`; each warning is a company setting, **off by default** | `PostingService.warn` |
| Bill allocations ≤ open amount, same ledger, opposite side; row-locked | `BillsService` |
| Cancel an invoice / bill that has posted allocations → refused (cancel the receipts first) | `cancelVoucher` |

## 4. Business decisions still open (built as switches, safe defaults, nothing invented)

| Decision | Built as | Default until confirmed |
|---|---|---|
| GST registration, rates, transport treatment, state | `accountingSettings.gst` + item HSN/rate + party GSTIN/state | **Off**. When on: tax on the billed line amount (incl. transport) — marked CONFIRM |
| Financial year start / numbering | FY rows created by the accountant (any start/end); numbering unchanged (one running series) | No FY → no FY checks, as today |
| Cash negative policy | warning switch | Off |
| Duplicate supplier bill | warning switch | Off |
| Production cost (R1) | `productionCostMode` ABSORB (today) / ACCRUE; `warnings.productionCost` | ABSORB, warning off |
| Wastage accounting | unchanged (normal loss absorbed into output cost) | Unchanged |
| Bill auto-allocation of old receipts | not migrated; old receipts stay "On Account"; UI offers "Oldest first" per receipt | On Account |
| Opening balance per bill | one OPENING ref per party = its opening balance | as stated |
| Abu Dhabi format | not built — needs the sample | — |
| Alt+G → Go To | not changed (needs approval) | Alt+G = Settings |

## 5. Data safety

- Local DB data directory copied to `C:\Users\user\quarrydex-localdb-backup-20261224` (verified with diff) before the migration.
- Migration is additive only (new tables, nullable columns, appended enum values, backfills that do not change any amount). A down script is kept next to it.
- Nothing is deployed to the server without the owner's go-ahead. Before deploy: server DB backup, disk ≥ 30 % free.

## 6. Test plan (runs during the build, not only at the end)

- Engine unit tests: tax split, ageing buckets, year-close computation, allocation validation.
- API e2e (`backend/test-erp-e2e.js`) sections 20+: FY/lock, idempotency, audit, warnings, groups, bill-wise (partial, over-allocation, cancel), credit/debit notes, stock adjustment, GST intra/inter, production ACCRUE + check, cost centres, bank reco, year close, permissions, concurrency, plus the realistic month scenario; all existing sections must still pass unchanged.
- UI test: new screens reachable by keyboard, credit note and stock adjustment by keyboard, outstanding and bank reco load.
