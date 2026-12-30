# QuarryDex Complete Audit: Executive Summary

> **Update 30 Dec 2026:** all findings were worked on. 32 are fixed; QD-017, QD-031 and QD-034 are partly done, with the reasons given. After the fixes, every suite passes: engine 15/15, core e2e 127/127, accounting e2e 154/154, UI 78/78, audit probe **337/337**, and 244 crawl visits with no errors. See [AUDIT_FIX_REPORT.md](AUDIT_FIX_REPORT.md). The text below is the original audit of 25 Dec.

**Date:** 25 Dec 2026.

**Code audited:** commit `2840632` + 34 modified and 24 untracked files on the local `main` working tree (the uncommitted accounting system). **The deployed server was not inspected.**

**Environment:** isolated local databases only (`qd_audit`, `qd_audit2`, `qd_audit3`). No application code, migration or real data was changed.

## Overall readiness

**Conditionally ready.** The double-entry, stock and costing engines produced **zero** inconsistencies in 337 audit checks, 326 existing suite checks and 244 page visits. This includes races, cancels, year close and cross-company attacks. Three HIGH issues should be fixed before go-live (QD-001, QD-002, QD-003). The work must also be committed and deployed with a backup. There are no CRITICAL findings.

| Executed | Checks | Passed |
|---|---|---|
| Engine unit tests | 15 | 15 |
| Existing API e2e (core + accounting) | 127 + 107 | all |
| Existing UI e2e | 77 | 77 |
| New audit probe (scenarios A–H and more) | 337 | 317 (20 failures = findings) |
| Route crawl (61 routes × 4 roles) | 244 | 244 with no JS error or 5xx |
| DB integrity SQL + migration drift | 25 | 25 |

Findings: **0 CRITICAL · 3 HIGH · 14 MEDIUM · 18 LOW**. See [COMPLETE_BUG_REGISTER.md](COMPLETE_BUG_REGISTER.md).

## Answers to the acceptance questions

| # | Question | Answer (evidence) |
|---|---|---|
| 1 | Does the application work end to end? | **Yes.** Scenarios A–E and H passed fully. F passed except hardening items; G passed except the year-close amount (QD-002/005) |
| 2 | Are the major workflows functional? | Yes: purchase (incl. Load), washing, plant, blasting, sales with transport, receipts and payments with bills, notes, stock count, bank reco, GST, FY close/reopen, lock. **Exception:** returns allow duplicates (QD-001) |
| 3 | Are accounting entries mathematically correct? | **Yes.** Every voucher ΣDr = ΣCr, TB = independent SQL, BS balanced. **But** the "profit" definition differs between P&L, BS and year close when P&L ledgers have openings (QD-002), and the first close sweeps pre-year entries (QD-005) |
| 4 | Are stock quantity and valuation consistent? | **Yes.** Stock ledger = items = movements after every scenario, including 12-way and 15-way races. Gaps: repeat returns (QD-001) and backdated counts (QD-016) |
| 5 | Are production costs calculated correctly? | **Yes.** Blasting, plant and washing were recalculated independently, to the paisa. ACCRUE needs a guard (QD-007) before it is used |
| 6 | Are Bita and Kohinoor completely isolated? | **Yes.** 20 cross-company probes, including a forged-company token, all refused; 0 cross-company rows in the DB |
| 7 | Are roles and permissions secure? | **Yes for authorization.** Hardening needed: operators can read ledger balances via the API (QD-011), no login throttling (QD-012), token in localStorage (QD-013), arbitrary permission strings (QD-021), public Swagger (QD-025) |
| 8 | Are reports consistent with the DB? | Yes for TB, BS, P&L, Division P&L, stock, cash flow, registers, outstanding, GST and dashboard. **Except:** the Day Book shows only 100 per day (QD-003), registers are capped (QD-004), the Books Health bills check cannot fail (QD-006), and the dashboard cash card is wrong with an inactive cash opening (QD-015) |
| 9 | Can concurrent transactions corrupt data? | **No evidence of it.** Same-key duplicates → 1 voucher; oversell races → exact; bill races → one winner; numbering unique and gap-free. Infrastructure crashes were not simulated |
| 10 | Incomplete or disconnected features? | Abu Dhabi report not built; per-line GST rate and per-truck Load factor are API-only; Toast unused; 33 legacy tables; shortcuts missing on classic pages; no pagination |
| 11 | Most dangerous bugs? | QD-001 (repeat returns inflate stock and credit customers twice), QD-002 (different profit on different screens, overstated Reserves), QD-003 (Day Book silently incomplete) |
| 12 | Must fix before production | Phase 1 of [FIX_PRIORITY_ROADMAP.md](FIX_PRIORITY_ROADMAP.md): QD-001, QD-002, QD-005, QD-003/004, QD-010, QD-008/009, QD-014, QD-012/025. Then commit, `pg_dump` the server, deploy, and check Books Health |

## Audit coverage tracker

| Module | Files inspected | Tests executed | Passed | Failed | Untested | Confirmed bugs | Risks | Status |
|---|---|---|---|---|---|---|---|---|
| Frontend | 55 pages, `components/*`, `lib/erp/*` | UI 77 + crawl 244 | 321 | 0 | mobile, print, every dialog button | QD-003, 026, 028 | QD-004, 013, 027 | Complete (desktop) |
| Backend / API | controller, DTOs, guard, interceptors, 11 services | probe API/F series + existing e2e | all but listed | V13, V15, V17 | DB-failure injection | QD-008, 009, 023, 024 | QD-017 | Complete |
| Accounting | posting, bills, tax, notes, accounting, reports | 120+ probe checks + accounting e2e | ✔ | N2, R-B5, R-B2, G-4, L3, L8/9 | GST payment vouchers | QD-001, 002, 005, 006, 010, 014 | QD-019, 030 | Complete |
| Inventory | `StockBook`, costing, notes | INV ×10 per company, D, H, N | ✔ | N2, N9 | cancel of a note or adjustment | QD-001 | QD-016 | Complete |
| Production | production service, costing engine | B (29), P (22) | ✔ | P17 | — | — | QD-007, 032 | Complete |
| Purchase / sales | vouchers service, pages | A, C, D, E + UI | ✔ | — | GST on purchase end to end | — | QD-004 | Complete |
| Auth / security | `erp-auth.ts`, auth service, `main.ts`, `api.ts` | F1–F53 | ✔ | F35, F36, F46, F49 | external pen-test | QD-011, 012, 021, 025 | QD-013 | Complete (local) |
| Database | schema, 7 migrations | 24 integrity queries + drift | ✔ | — | prod DB | — | QD-031, 034 | Complete |
| Reports | reports + accounting-reports | RK/RB 24 + scenarios | ✔ | R-B11, Day Book | Expense analysis recompute | QD-003, 006, 015 | QD-017 | Complete |
| Performance | hot paths | 4,400 vouchers + latency | measured | — | >10k entries, multi-user UI | — | QD-017 | Partial (local scale) |
| Deployment | Dockerfiles, compose | builds only | ✔ | — | **server not inspected** | — | process risks | Partial |

## Documents
1. [COMPLETE_BUG_REGISTER.md](COMPLETE_BUG_REGISTER.md)
2. [FRONTEND_AUDIT.md](FRONTEND_AUDIT.md)
3. [BACKEND_API_AUDIT.md](BACKEND_API_AUDIT.md)
4. [ACCOUNTING_AUDIT.md](ACCOUNTING_AUDIT.md)
5. [INVENTORY_AND_STOCK_AUDIT.md](INVENTORY_AND_STOCK_AUDIT.md)
6. [PRODUCTION_AND_COSTING_AUDIT.md](PRODUCTION_AND_COSTING_AUDIT.md)
7. [PURCHASE_AND_SALES_AUDIT.md](PURCHASE_AND_SALES_AUDIT.md)
8. [AUTHENTICATION_AND_SECURITY_AUDIT.md](AUTHENTICATION_AND_SECURITY_AUDIT.md)
9. [DATABASE_INTEGRITY_AUDIT.md](DATABASE_INTEGRITY_AUDIT.md)
10. [REPORTS_RECONCILIATION_AUDIT.md](REPORTS_RECONCILIATION_AUDIT.md)
11. [END_TO_END_TEST_RESULTS.md](END_TO_END_TEST_RESULTS.md)
12. [PERFORMANCE_AND_RELIABILITY_AUDIT.md](PERFORMANCE_AND_RELIABILITY_AUDIT.md)
13. [FIX_PRIORITY_ROADMAP.md](FIX_PRIORITY_ROADMAP.md)
14. [`evidence/`](evidence/): the probe and crawl scripts, raw logs and JSON results

**This was an audit only. No fixes were made. Fixes wait for approval.**
