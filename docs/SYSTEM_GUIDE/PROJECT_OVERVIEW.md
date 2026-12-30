# Project Overview

## What it is

QuarryDex is a web ERP for two companies run by the same owners:

| Company | Business type (`CompanyBusinessType`) | What it does | Divisions seeded |
|---|---|---|---|
| **Bita** | `QUARRY_PLANT` | Blasts rock in a quarry, then crushes it into metal, M-Sand, P-Sand and dust | QUARRY, PLANT, VEHICLE, SALES, ADMIN |
| **Kohinoor** | `WASHING_PLANT` | Buys quarry dust and washes it into M-Sand and Clay Sand | PLANT, VEHICLE, SALES, ADMIN |

The main goal is that every tonne or load produced has a real cost, and every rupee shows up in proper double-entry books. Those books are Tally-style: vouchers, ledgers, a trial balance, a balance sheet and a P&L. Source: `backend/prisma/seed-erp.ts` (the `COMPANIES` constant) and the header comment of `README.md`.

## Who uses it

There are four roles (`backend/src/erp/common/erp-auth.ts`, `ROLE_PERMISSIONS`):

| Role | Typical person | What they can do |
|---|---|---|
| `SUPER_ADMIN` | Owner | Everything, in both companies. Can switch company and see consolidated reports |
| `COMPANY_ADMIN` | Manager of one company | Everything inside their company, including users and year close |
| `ACCOUNTANT` | Accounts staff | Masters, vouchers, production, reports, audit trail. Cannot manage users or close years |
| `OPERATOR` | Plant / quarry operator | Production entries, the yield report, and stock quantities only. Sees no money |

## Technology stack

| Layer | Technology | Evidence |
|---|---|---|
| Frontend | Next.js 15 (App Router), React 19, Tailwind CSS 3, lucide-react icons, recharts (one chart), framer-motion | `frontend/package.json`, `frontend/app/` |
| Backend | NestJS 10, class-validator DTOs, `@nestjs/jwt`, bcrypt, Swagger | `backend/package.json`, `backend/src/main.ts` |
| Database | PostgreSQL through Prisma 6 (version 16 in Docker, 17 locally) | `docker-compose.yml`, `backend/prisma/schema.prisma` |
| Money maths | `Prisma.Decimal`: money at 2 dp, quantity at 3 dp, rate at 4 dp, all rounded half-up. JavaScript floats are never used for money | `backend/src/erp/engine/decimal.ts` |
| Hosting | Coolify (Docker Compose build pack) with three services: db, backend, frontend | `docker-compose.yml`, `README.md` |
| Tests | Node's built-in test runner (engine), plain Node fetch scripts (API), playwright-core driving Edge (UI) | `backend/package.json`, `frontend/tests/erp-ui.test.js` |

These are **not** used at all: payment gateways, email or SMS, file or image storage, external APIs, background job queues. See [INTEGRATIONS_AND_CONFIGURATION.md](INTEGRATIONS_AND_CONFIGURATION.md).

## What the system does today

| Area | Status | Main files |
|---|---|---|
| Login, roles, company switch | Complete | `erp-auth.ts`, `auth-masters.service.ts` |
| Chart of accounts (ledgers, 19 Tally-style groups) | Complete | `auth-masters.service.ts`, `accounting.service.ts` |
| Items and weighted-average stock | Complete | `posting.service.ts` (`StockBook`), `engine/costing.ts` |
| Vouchers: Payment, Receipt, Journal, Contra | Complete | `vouchers.service.ts` |
| Purchase (with buying by the Load) and Sales invoice (with bundled transport) | Complete | `vouchers.service.ts` |
| Production: washing, plant processing, blasting, with live cost preview | Complete | `production.service.ts`, `engine/costing.ts` |
| Employees, vehicles and machines, each with its own ledger | Complete | `members.service.ts` |
| Cancelling a voucher (never deleted) | Complete | `PostingService.cancelVoucher` |
| Reports: TB, BS, P&L, Division P&L, Expenses, Yield, Stock, Ledger, Day Book, registers, dashboard | Complete | `reports.service.ts` |
| Accounting system: bill-wise, credit/debit notes, stock count, GST, financial years, year close, period lock, cost centres, bank reconciliation, audit trail, idempotent save, warnings | Built and tested locally on 24 Dec 2026. **Not committed, not deployed** | `bills`, `notes`, `tax`, `accounting`, `accounting-reports` services |
| GST, warnings, ACCRUE production mode | Built as switches that are **off** by default. They wait for the client's decisions | `core/accounting-settings.ts` |
| Abu Dhabi accountant report format | **Not built.** It needs a sample from the client | — |
| Weighbridge, dispatch, the old demo modules | **Removed** from the code. Their database tables are still in the schema (see the audit doc) | `schema.prisma` legacy models |

## The core idea in one paragraph

Every money or stock event becomes **one voucher** posted through **one function**, `PostingService.postVoucher` in `backend/src/erp/core/posting.service.ts`. That function checks that debits equal credits, checks the period lock and the financial year, tags divisions and cost centres, writes the voucher and its entries, and writes an audit row. Stock moves through `StockBook`, which locks the item rows and keeps quantity and value together, so a stock ledger's balance always equals its items' value. Reports never store totals; each one recalculates from posted voucher entries. A cancelled voucher stays in the database but disappears from every report.

Next: [COMPLETE_ARCHITECTURE.md](COMPLETE_ARCHITECTURE.md).
