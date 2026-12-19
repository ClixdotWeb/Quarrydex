# QuarryDex — Bita & Kohinoor

Sales, purchase, production costing and double-entry accounts for two companies:
**Bita** (quarry + crusher plant) and **Kohinoor** (washing plant). Everything is stored in PostgreSQL;
there is no demo data or demo mode. Everyone logs in; what they see depends on their role.

- `backend/` — NestJS + Prisma (PostgreSQL). All endpoints under `/api/erp`.
- `frontend/` — Next.js. Opens at the login page, then Home (`/erp`).

Start everything from the project root with `npm run dev` (backend :4000, frontend :3000) after the local database is running.

The earlier demo screens (members, weighbridge, old sale/purchase bills, demo reports) were removed on 2026-12-19;
they are kept outside the project in `C:\Clixdot\Projects\querrydex-removed-demo` in case anything is needed later.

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

Seeded logins (password = `ERP_SEED_PASSWORD`): `superadmin`, `bita.admin`, `bita.accounts`, `bita.operator`, `kohinoor.admin`, `kohinoor.accounts`, `kohinoor.operator`.

### API
| Area | Endpoints |
|---|---|
| Auth | `POST /erp/auth/login`, `GET /erp/auth/me`, `POST /erp/auth/switch-company` (super admin) |
| Masters | `GET/POST /erp/ledgers`, `PATCH /erp/ledgers/:id`, `GET/POST /erp/items`, `POST /erp/items/:id/opening`, `GET /erp/divisions`, `GET/POST /erp/users` |
| Vouchers | `POST /erp/vouchers` (Payment/Receipt/Journal/Contra), `POST /erp/purchases`, `POST /erp/sales-invoices`, `GET /erp/vouchers[/:id]`, `GET /erp/sales-invoices/:id[?internal=true]` |
| Production | `GET /erp/production/config`, `POST /erp/production/processing[/preview]` (washing / plant), `POST /erp/production/blasting[/preview]`, `GET /erp/production/batches[/:id]` |
| Reports | `GET /erp/reports/trial-balance`, `/balance-sheet`, `/division-pl`, `/ledger/:id`, `/yield`, `/stock-summary` (`?consolidated=true` for super admin) |
