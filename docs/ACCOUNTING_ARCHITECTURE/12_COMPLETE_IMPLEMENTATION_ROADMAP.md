# 12 · Complete Implementation Roadmap

Milestones are **ordered steps of one design**, not separate projects. Each milestone ships behind company feature flags, with migration + rollback + tests (13, 14). Estimates are developer-days including tests.

## M0 — Decisions (no code)
Send `docs/ACCOUNTING_STEP_1_VALIDATION/05_COMPANY_REQUIREMENTS_QUESTIONNAIRE.md` and GST facts (07 §1). Approve: Alt+G change, numbering format, cash policy, production-cost mode, wastage option.
Operations now: Coolify Docker cleanup schedule, daily DB backup + restore drill, repo private.

## M1 — Posting contract & safety core (≈ 6 d)
- `PostingRequest` + `PostingService.post()`; old `postVoucher` wraps it.
- `financial_years`, voucher `financialYearId` backfill, period lock, FY selector.
- Idempotency key end-to-end.
- `audit_logs` for masters, cancel, lock.
- Warnings framework (negative cash, duplicate bill).
Affects: posting.service, vouchers/production services (call sites only), masters, api client.

## M2 — Ledger groups & party details (≈ 4 d)
- `ledger_groups` tree seeded + mapping of existing ledgers.
- Party fields (credit days, GSTIN, address), bank details.
- Group-wise TB / BS rollups.

## M3 — Bill-wise (≈ 7 d)
- `bill_refs`, `bill_allocations`; refs from sales/purchase; opening bills; allocations in receipt/payment/journal; cancel releases.
- Purchase invoice document table (mirrors sales invoice).
- Outstanding + ageing reports; party statement with open bills; Simple Money In / Out.

## M4 — Returns & stock (≈ 6 d)
- Credit note, debit note (with/without goods).
- Stock adjustment voucher (+ new movement types).
- Inter-company transfer action [if confirmed].

## M5 — Quarry integration closure (≈ 3 d)
- Production cost mode ABSORB-with-check / ACCRUE; Absorbed vs Incurred report.
- Optional abnormal-loss split [if confirmed].
- Vehicle picker on invoice + cost centres (vehicle, machine, site); cost-centre P&L.

## M6 — Banking (≈ 4 d)
- Instrument fields, bank charges shortcut, bank reconciliation screen + report.

## M7 — GST (≈ 8–10 d, only if registered)
- Tax rates, item/party fields, tax engine, postings, invoice print, GSTR-1/3B/ITC reports.

## M8 — Year end & reporting completion (≈ 5 d)
- Year-close wizard, carry-forward, per-FY numbering, comparative reports, cash flow, journal register, books-health panel, Abu Dhabi format.

## M9 — UX polish (≈ 3 d)
- Keyboard plan items (F2, Alt+B/V/N/X, `?`), server-stored shortcuts, quick-action strip.

Order rationale: M1 makes every later posting safe; M2 gives groups needed by GST/bill-wise; M3 before M4 because returns allocate against bills; GST late because it depends on the most unanswered questions and needs M2–M4 documents.

Total ≈ 49–51 developer-days (≈ 10 weeks for one developer), excluding waiting for answers.
