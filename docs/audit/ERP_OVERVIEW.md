# QuarryDex ERP — Overview

Audit date: 23 Dec 2026 · Code audited: `main` at `a9f66dd` · Audit only (no source changes)

Legend used in all audit documents:
- **[FACT]** verified in source code, tests or the running app
- **[ASSUMPTION]** reasonable reading, not proven by code
- **[CONFIRM]** needs a business decision from the client

## 1. What the system is

QuarryDex is a multi-company ERP for two related businesses [FACT, `backend/prisma/seed-erp.ts`]:

| Company | Business type | What it does |
|---|---|---|
| **Bita** | `QUARRY_PLANT` | Rock blasting in the quarry → raw stone → crusher plant → 20mm / 12mm / 6mm metal, M-Sand, P-Sand, dust |
| **Kohinoor** | `WASHING_PLANT` | Buys Quarry Dust (CFT or Load) → washing with ~25 % wastage → M-Sand 70 % / Clay Sand 30 % |

Every business event (purchase, production batch, sale, payment) is posted as a **double-entry voucher** with stock moving at **weighted-average cost**. The accounting reports (Trial Balance, Balance Sheet, P&L, Division P&L) are computed live from those vouchers.

## 2. Technology [FACT]

| Layer | Stack |
|---|---|
| Backend | NestJS 10, Prisma 6, PostgreSQL 16 (one `ErpModule`, `backend/src/erp`) |
| Frontend | Next.js 15 App Router, React, Tailwind, framer-motion, lucide icons |
| Auth | JWT (Bearer), user reloaded from DB on every request (`ErpAuthGuard`) |
| Money | `Prisma.Decimal` everywhere: money 2 dp, qty 3 dp, rate 4 dp (`engine/decimal.ts`) |
| Time | Business day in `Asia/Kolkata`; raw SQL uses `'YYYY-MM-DD'::date` |
| Deploy | Docker Compose on Coolify (db, backend, frontend); frontend proxies `/api` to backend |
| Tests | Engine unit tests (10), API end-to-end (126 checks), browser UI (58 checks, headless Edge) |

## 3. Main capabilities [FACT]

1. Two companies fully isolated by `companyId`; Super Admin sees both and consolidated reports.
2. Roles: Super Admin, Company Admin, Accountant, Operator (permission strings, see `PAGE_INVENTORY`).
3. Divisions per company (Quarry, Plant, Vehicle, Sales, Admin) tagged on every voucher line — acts as a cost centre.
4. Masters: ledgers (6 groups × 6 natures), items with stock ledger, employees / vehicles / machines each with their own ledger.
5. Vouchers: Purchase, Sales (invoice), Payment, Receipt, Journal, Contra, Production. Cancel with reason (no edit, no delete).
6. Production costing: Kohinoor washing (wastage absorbed), Bita blasting (per-hole consumables, yield %, actual-count override), Bita crusher processing.
7. Reports: Dashboard, Day Book, Trial Balance, grouped Balance Sheet, P&L, Expense Analysis, Division P&L, Yield (daily + monthly average), Stock Summary, Ledger Statement, plus classic screens (Cash book, Inc-expenses, Accounts, Activities, Sale/Purchase Bill registers).
8. Tally-style keyboard: F4–F9, Alt+F7, Enter-to-next-field, Ctrl+A / Ctrl+Enter save, Esc back, user-rebindable keys.

## 4. Completeness at a glance

| Area | Status |
|---|---|
| Operational costing (quarry, plant, washing) | Implemented and tested |
| Core double-entry accounting | Implemented and tested |
| Classic (original-design) screens | Connected to real data (since 22 Dec 2026) |
| Tally parity (groups hierarchy, notes, bill-wise, bank reco, GST, FY close) | **Gaps** — see `ACCOUNTING_GAP_ANALYSIS.md` |
| Weighbridge / dispatch | **Not present** (legacy tables only) — [CONFIRM] whether needed |
| Abu Dhabi accountant report format | **Not started** — waiting for the client's sample |

## 5. Index of audit documents

1. `ERP_OVERVIEW.md` (this file)
2. `COMPLETE_PAGE_INVENTORY.md` — every route, fields, buttons, API, permissions
3. `EXISTING_BUSINESS_LOGIC.md` — formulas, postings, stock rules
4. `MODULE_DEPENDENCY_MAP.md` — how modules and tables depend on each other
5. `ACCOUNTING_GAP_ANALYSIS.md` — 27 Tally capabilities classified
6. `ERP_COMPLEXITY_REPORT.md` — complexity scores and UX problems
7. `PROPOSED_ACCOUNTING_ARCHITECTURE.md` — how to add the missing pieces in the current stack
8. `KEYBOARD_SHORTCUT_SPECIFICATION.md` — current keys, conflicts, proposal
9. `ACCOUNTING_UI_UX_BLUEPRINT.md` — screen-level design proposal
10. `IMPLEMENTATION_ROADMAP.md` — prioritised phases

## 6. Access limits of this audit

- The **production server database** was not inspected (only the deploy logs and API health). Real client data volumes and opening balances there are unknown.
- The **meeting audio** itself was not available; requirements are taken from the spec text pasted earlier in this project.
- No sample of the **Abu Dhabi accountant's report** was available.
