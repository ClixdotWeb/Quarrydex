# 01 · Complete Accounting System Architecture

Stage: architecture only (23 Dec 2026). Baseline: `main` @ `2840632`. Companion audits: `docs/audit/`, `docs/ACCOUNTING_STEP_1_VALIDATION/`.
Labels: **[EXISTS]** in code today · **[NEW]** proposed · **[CONFIRM]** needs company/accountant approval before building.

## 1. Design principles

1. **One ledger writer.** Every accounting effect goes through the existing `PostingService` (`backend/src/erp/core/posting.service.ts`). No second engine, no stored balances anywhere.
2. **Documents vs vouchers.** A *business document* (sales invoice, purchase invoice, return, receipt, production batch, stock adjustment) holds business detail. It produces **exactly one voucher** (the accounting record) through one posting call. Reports read vouchers; registers read documents.
3. **One transaction per business event.** Document + voucher + lines + stock movements + bill references + tax lines + audit row commit together or not at all [EXISTS for vouchers/stock; extended to the new parts].
4. **Immutable after posting.** Corrections are cancellation (existing) or a reversing / adjusting document (credit note, debit note, stock adjustment, journal). Never an update of posted lines.
5. **Derived, never duplicated.** Party outstanding, ageing, GST liability, stock value, cash/bank balance — all computed from posted rows.
6. **Existing quarry logic untouched.** `engine/costing.ts` formulas (blasting, processing, wastage absorption, weighted average) stay as they are; new work only maps their outputs.
7. **Feature flags per company** for everything new (GST, bill-wise, period lock) so Bita and Kohinoor can differ and roll back.

## 2. Layered architecture

```
┌──────────────────────────── Frontend (Next.js) ────────────────────────────┐
│ Simple screens (Money In/Out, Sale, Purchase, Production)                  │
│ Accountant screens (Dr/Cr vouchers, registers, reports)   Command palette  │
└───────────────┬────────────────────────────────────────────────────────────┘
                │ /api/erp  (JWT, permissions, company scope)
┌───────────────▼──────────── Document services (NestJS) ────────────────────┐
│ Sales · Purchase · Returns (CN/DN) · Receipts/Payments · Contra/Journal    │
│ Production (existing) · Stock adjustment/transfer · Year close             │
│   each builds a PostingRequest from business input + existing engine calc  │
└───────────────┬────────────────────────────────────────────────────────────┘
                │ PostingRequest (single contract, see 06)
┌───────────────▼──────────── PostingService (extended) ──────────────────────┐
│ guards: company · FY open · period lock · idempotency · ledger active      │
│ validate: Σ Dr = Σ Cr · stock rules · bill allocation ≤ open amount · tax   │
│ write:  voucher + entries · item_movements (StockBook) · bill refs/allocs  │
│         · tax lines · audit_log                         (one DB transaction)│
└───────────────┬────────────────────────────────────────────────────────────┘
                │
┌───────────────▼──────────── PostgreSQL ────────────────────────────────────┐
│ vouchers, voucher_entries (truth) · items, item_movements · bill_refs,     │
│ bill_allocations · voucher_tax_lines · financial_years · ledger_groups ·   │
│ cost_centres · audit_logs · documents (invoices, notes, adjustments, …)    │
└───────────────┬────────────────────────────────────────────────────────────┘
                │ read-only
┌───────────────▼──────────── Reporting services ────────────────────────────┐
│ TB · P&L · BS · Cash flow · Day/Cash/Bank books · Registers · Outstanding   │
│ · Ageing · Stock valuation · Division / cost-centre P&L · GST · Audit       │
└────────────────────────────────────────────────────────────────────────────┘
```

## 3. Scope map (requested → design status)

| Area | Exists | New | Confirm |
|---|---|---|---|
| A. Foundation (COA, ledgers, opening, vouchers, TB, GL) | Most | Ledger group tree, FY-aware openings | — |
| B. Purchase | Purchase invoice, payment | Bill-wise, partial payment, purchase return (DN), ageing | Purchase orders |
| C. Sales | Invoice, receipt | Bill-wise, partial receipt, sales return (CN), ageing | Credit limits |
| D. GST | — | Full tax layer | Registration, rates, transport treatment, RCM |
| E. Banking | Cash/bank ledgers, contra, books | Bank details, cheque tracking, reconciliation, bank charges shortcut | Cheque volume |
| F. Inventory | Weighted average, purchase/sales/production integration, stock ledger | Stock adjustment, stock transfer | Locations / inter-company transfer |
| G. Quarry integration | Blasting, crushing, washing, wastage absorption, division costing | Production-cost reconciliation (risk R1), optional abnormal-loss | Wastage policy, cost billing pattern |
| H. Expenses & cost centres | Divisions, per-vehicle/machine ledgers | Cost-centre dimension (vehicle, machine, site) | Depth required |
| I. Reports | Day book, cash/bank book, registers (sales/purchase), ledger, TB, P&L, BS, division P&L, stock | Journal register, cash flow, outstanding, ageing, GST, FY reports | Abu Dhabi format |
| J. Financial year | — | FY setup, period lock, year close, carry-forward, audit trail | FY dates, numbering |

## 4. Non-functional design

| Concern | Design |
|---|---|
| Atomicity | `PostingService.run` (Prisma `$transaction`, deadlock retry) wraps every document [EXISTS] |
| Idempotency | `Idempotency-Key` header → `vouchers.idempotencyKey` unique per company [NEW] |
| Concurrency | Row locks on items (exists), on bill_refs during allocation [NEW], number sequences via atomic upsert [EXISTS] |
| FY isolation | `vouchers.financialYearId`; posting refused when FY not OPEN or date ≤ lock date [NEW] |
| Permissions | Existing permission strings + new: `vouchers.cancel`, `fy.manage`, `gst.manage`, `bank.reconcile` [NEW] |
| Audit | `audit_logs` for every master change, cancel, lock, close [NEW] |
| Backup | Daily `pg_dump` (Coolify scheduled backup) + monthly restore drill [NEW, operations] |
| Performance | Indexed reads on `voucher_entries (company, ledger, date)` exist; add indexes for new tables; no caching needed at current volume |

## 5. Documents in this set

01 architecture (this) · 02 module dependency map · 03 transaction flows (Dr/Cr) · 04 database design · 05 API design · 06 voucher & ledger design · 07 GST · 08 quarry integration · 09 UI/UX · 10 keyboard plan · 11 reporting · 12 roadmap · 13 migration & compatibility · 14 testing.
