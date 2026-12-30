# QuarryDex — Bita & Kohinoor

Sales, purchase, production costing and double-entry accounts for two companies:
**Bita** (quarry + crusher plant) and **Kohinoor** (washing plant). Everything is stored in PostgreSQL;
there is no demo data or demo mode. Everyone logs in; what they see depends on their role.

- `backend/` — NestJS + Prisma (PostgreSQL). All endpoints under `/api/erp`.
- `frontend/` — Next.js. Opens at the login page, then Home (`/erp`).

Start everything from the project root with `npm run dev` (backend :4000, frontend :3000) after the local database is running.

The original QuarryDex screens (Members, Parties, Sale Bill, Purchase Bill, Cash, Accounts, Activities…) show real data
from the same database; the weighbridge / dispatch demo was removed (kept in `C:\Clixdot\Projects\querrydex-removed-demo`).

Full technical documentation: `docs/SYSTEM_GUIDE/`. Latest audit and its fixes: `docs/QUARRYDEX_COMPLETE_AUDIT/`.

---

## Setup, tests and API


### Local setup
```bash
# 1. Start the local database (separate folder: C:\Users\user\quarrydex-localdb)
node start.mjs                     # postgresql://postgres:local@localhost:5434/quarrydex

# 2. In backend/ (DATABASE_URL and ERP_SEED_PASSWORD in backend/.env)
npx prisma migrate deploy
npm run seed:erp                   # Bita + Kohinoor, divisions, chart of accounts, items, users

# 3. Tests
npm run test:erp-engine            # costing / posting maths (no DB needed)
node test-erp-e2e.js               # full API flow against a running backend (local DB only)
npm run test:erp-accounting        # accounting system + audit-fix regressions (local DB only)
# in frontend/, with backend + frontend running:
npm run test:erp-ui                # browser walkthrough in installed Edge (headless)
```

### Screens (http://localhost:3000/erp)
Separate login and shell from the older screens. Keyboard first, Tally-style:

| Key | Screen | Key | Screen |
|---|---|---|---|
| F4 | Contra | Alt+D | Day Book (open a voucher to cancel it) |
| F5 | Payment | Alt+T | Trial Balance |
| F6 | Receipt | Alt+B | Balance Sheet |
| F7 | Journal | Alt+P | Division P&L |
| F8 | Sales invoice (prints one bundled rate) | Alt+Y | Yield report (daily + monthly average) |
| F9 | Purchase | Alt+S | Stock Summary |
| Alt+F7 | Production batch (washing / blasting / plant, live cost preview) | Alt+L / Alt+I | Ledgers / Items |
| Alt+R | Production register | Alt+U / Alt+G | Users / Settings |

Inside forms: Enter = next field, Ctrl+Enter = save, Esc = back, Alt+H = Gateway. Shortcuts can be rebound in Settings (per browser).

Cancelling never deletes: the voucher stays, marked CANCELLED, and leaves every report; stock vouchers put the stock back. If a later stock entry touched the same items, cancel that one first.

Seeded logins (password = `ERP_SEED_PASSWORD`): `superadmin`, `bita.manager` (Vishnu), `bita.accounts` (Anil), `bita.operator` (Shibu), `kohinoor.manager` (Arun), `kohinoor.accounts` (Deepa), `kohinoor.operator` (Rajesh).

### API
| Area | Endpoints |
|---|---|
| Auth | `POST /erp/auth/login`, `GET /erp/auth/me`, `POST /erp/auth/switch-company` (super admin) |
| Masters | `GET/POST /erp/ledgers`, `PATCH /erp/ledgers/:id`, `GET/POST /erp/items`, `POST /erp/items/:id/opening`, `GET /erp/divisions`, `GET/POST /erp/users` |
| Vouchers | `POST /erp/vouchers` (Payment/Receipt/Journal/Contra), `POST /erp/purchases`, `POST /erp/sales-invoices`, `GET /erp/vouchers[/:id]`, `GET /erp/sales-invoices/:id[?internal=true]` |
| Production | `GET /erp/production/config`, `POST /erp/production/processing[/preview]` (washing / plant), `POST /erp/production/blasting[/preview]`, `GET /erp/production/batches[/:id]` |
| Reports | `GET /erp/reports/trial-balance`, `/balance-sheet`, `/division-pl`, `/ledger/:id`, `/yield`, `/stock-summary` (`?consolidated=true` for super admin) |
| Accounting | `POST /erp/credit-notes`, `/debit-notes`, `/stock-adjustments`; `GET /erp/bills/open`, `/reports/outstanding`, `/reports/cash-flow`, `/reports/gst`, `/reports/cost-centres`, `/reports/production-cost`, `/reports/books-health`, `/audit`; `GET/PATCH /erp/accounting/settings`; `/erp/financial-years` (+ `/:id/close`, `/:id/reopen`); `/erp/ledger-groups`, `/erp/cost-centres`, `/erp/bank-reco` |

The browser session is an httpOnly cookie (`qd_session`); scripts and API clients can still send `Authorization: Bearer <accessToken>` from the login response. Full list: `docs/SYSTEM_GUIDE/API_REFERENCE.md`.

---

## Deploy on Coolify (Docker Compose)

1. New resource → **Public / Private Git repository** → `https://github.com/ClixdotWeb/Quarrydex`, branch `main`.
2. **Build pack: Docker Compose**, base directory `/`, compose file `/docker-compose.yml`.
3. Coolify creates three services: `db` (Postgres 16, data in volume `quarrydex-db`), `backend` (NestJS, internal only), `frontend` (Next.js, port 3000).
   Give the **frontend** service your domain; the backend is reached through the frontend's `/api`, so it needs no domain.
4. Deploy. On every start the backend applies migrations and makes sure Bita, Kohinoor, the chart of accounts and the `superadmin` user exist (never overwrites data or passwords).
5. First login: `superadmin` with the password Coolify generated in **Environment Variables → SERVICE_PASSWORD_SUPERADMIN**. Change it at once (top-right menu → Change password), then create the other users.

Passwords and the JWT secret are generated by Coolify (`SERVICE_PASSWORD_*`). The development user picker is always off on the server (`NODE_ENV=production`). Turn on Coolify's scheduled backups for the `db` service.
