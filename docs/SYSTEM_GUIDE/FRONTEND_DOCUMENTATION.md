# Frontend Documentation

Next.js 15 App Router. Every page is a client component (`'use client'`), and there is no server-side data fetching. All data comes from the backend through `lib/erp/api.ts`.

## 1. Shared building blocks

| Piece | File | How it works |
|---|---|---|
| Providers | `app/layout.tsx` | `ThemeProvider` (dark mode, collapsed sidebar) → `ErpSessionProvider` → `AppShell` (which also renders `GlobalHotkeys`) |
| Login gate (all pages) | `components/layout/AppShell.tsx` | No `me` and not on `/erp/login` → `router.replace('/erp/login')`. Before login, only the login page renders |
| Login gate (ERP pages) | `components/erp/ErpShell.tsx` | The same gate, plus a loading screen and the Tally hotkeys |
| Session | `lib/erp/session.tsx` | On load: `GET /auth/dev-users` (only works in dev mode), then `GET /auth/me` if a token exists. `login`, `loginAs`, `switchCompany`, `logout`. `can(p)` checks `me.permissions`. `companyVersion` goes up on company switch so every `useData` refetches |
| HTTP client | `lib/erp/api.ts` | Sends the httpOnly session cookie (`credentials: 'include'`) and `X-Requested-With: QuarryDex`. Unwraps `{data}`. On 401 it clears the token and goes to `/erp/login`. On 423 it prefixes the message with "Locked:". `erp.save()` sends an `Idempotency-Key` and handles the 409 warnings confirm |
| GET hook | `lib/erp/useData.ts` | `{data, error, loading, reload}`. A sequence counter ignores stale responses |
| Idempotency key per form | `components/erp/accounting.tsx` `useIdemKey` | One UUID per form, renewed after each successful save |
| Hotkeys | `lib/erp/hotkeys.ts` | `ACTIONS` lists 33 shortcuts with their permission. `useHotkeys` uses a capture-phase window listener. Ctrl+A falls back to the page's Ctrl+Enter (save). The keymap can be changed in Settings and is saved in `localStorage` (`quarrydex_erp_keymap`). `entryKeyDown` makes Enter move to the next `[data-entry]` field |
| Navigation | `components/layout/Sidebar.tsx` | `NAV_GROUPS`: 9 groups, each link with a `perm`. `useNavGroups()` hides links the user cannot use. Alt+1…9 jumps to a group (`AppShell`) |
| Header | `components/layout/Header.tsx` | Company switch (super admin), a "New sale" button (needs `vouchers.write`), theme toggle, user menu (dev user switch when `devUsers` exists, Settings, Logout) |
| Command palette | `components/layout/CommandPalette.tsx` | Ctrl+K: searches the visible nav links |
| Sub-tabs | `components/layout/InsideNav.tsx` | Pills for the other links in the current group. The tooltip says "Shortcut: N", but **no key handler exists** |
| `?` help | `ErpShell.tsx` | Lists every shortcut the user is allowed to use |

**Permission handling on pages:** the backend is the real gate. Pages also check `can(...)` to hide buttons or show an `ErrorBox` (for example, "Your role cannot post vouchers.").

**Loading and error pattern:** pages render `<Loading/>` while the first load runs, and `<ErrorBox error={...}/>` with the server message on failure. Entry forms keep an `error` state shown above the Save button.

**Validation pattern:** forms disable Save until the minimum is valid (for example, the voucher page needs Dr = Cr and at least 2 complete lines; the note page needs a party, a reason and a total > 0). The backend repeats every check (DTO plus service), so the frontend checks are only for convenience.

## 2. Page catalogue

"Perm" is the permission the page or its API needs. All pages need a login.

### 2.1 Entry and home

| Route | File | Purpose and UI | APIs | Perm | Notes |
|---|---|---|---|---|---|
| `/` | `app/page.tsx` | Redirects to `/erp` | — | — | Server redirect |
| `/erp/login` | `app/erp/login/page.tsx` | Login ID and password. In dev mode, a company → user picker with no password | `POST /auth/login`, `GET /auth/dev-users`, `POST /auth/dev-login` | public | Redirects to `/erp` once `me` is set |
| `/erp` | `app/erp/page.tsx` (596 lines) | Dashboard: today's sales vs yesterday, month to date, cash and bank cards with today's movements, a 7/14/30-day sales trend chart (recharts), top 5 products, recent bills, "To collect" (top receivables), today's bills one by one, and production cards per batch type with the cost breakdown | `GET /dashboard?days=` | any login. Money parts need `reports.financial`; production parts need `production.read` (decided by the server) | Uses `SegmentedTabs` and `formatCurrency` from `lib/formatters.ts` |

### 2.2 Vouchers and stock entries

| Route | File | Purpose and UI | APIs | Perm |
|---|---|---|---|---|
| `/erp/voucher/payment` `/receipt` `/journal` `/contra` | `app/erp/voucher/[type]/page.tsx` | Tally-style Dr/Cr lines. After you enter an amount, the next line is filled with the difference. Fields: date, division, reference number, cheque/UTR fields (shown when a bank ledger is used), narration. Each party line has `RowExtras`: a `BillAllocator` (open bills, "Oldest first" button) and a cost-centre picker. A new ledger can be created inline. Pre-fill comes from query params `?dr=&cr=&division=&narration=` (used by the Members screens) | `GET /ledgers`, `/divisions`, `/cost-centres`, `/bills/open`, `/accounting/settings`. Save: `POST /vouchers` | `vouchers.write` |
| `/erp/sales` | `app/erp/sales/page.tsx` | Sales invoice: customer or cash ledger, vehicle number, lines (item, qty, base rate pre-filled from `saleRate`, transport per unit). The customer sees one rate. "Split transport" checkbox. GST banner when GST is on | `GET /ledgers`, `/items`, `/accounting/settings`. Save: `POST /sales-invoices` → opens `/erp/sales/:id?new=1` | `vouchers.write` |
| `/erp/sales/:id` | `app/erp/sales/[id]/page.tsx` | Printable invoice: company, customer, GSTIN, lines, tax breakup, total. Toggle "Internal view" to show base/transport and cost. Ctrl+P prints | `GET /sales-invoices/:id[?internal=true]` | `vouchers.read` |
| `/erp/purchase` | `app/erp/purchase/page.tsx` | Purchase: supplier, cash or bank; supplier bill number; division; lines with a unit switch (main unit or the alt unit such as Load, showing the stock quantity it equals) | `GET /ledgers`, `/items`, `/divisions`. Save: `POST /purchases` | `vouchers.write` |
| `/erp/notes/credit` `/erp/notes/debit` | `app/erp/notes/[kind]/page.tsx` | Credit note (sales return) or debit note (purchase return). Type: with goods or amount only. Credit note can pick the "From invoice". Optional "Settle against bill", reason, their reference number | `GET /ledgers`, `/items`, `/sales-invoices`, `/bills/open`. Save: `POST /credit-notes` or `/debit-notes` | `vouchers.write` |
| `/erp/notes` | `app/erp/notes/page.tsx` | Notes register filtered by kind and period | `GET /notes` | `vouchers.read` |
| `/erp/stock-adjustment` | `app/erp/stock-adjustment/page.tsx` | Physical count: for each item, book stock vs counted quantity, plus a rate for excess when the item has no cost yet; reason | `GET /items`. Save: `POST /stock-adjustments` | `vouchers.write` |
| `/erp/production` | `app/erp/production/page.tsx` (508 lines) | Two modes (Alt+1 / Alt+2): **processing** (washing or plant: input item and qty, wastage %, output split, direct costs) and **blasting** (holes, consumables with per-hole hints, drilling and labour cost, yield %, actual loads). A live cost preview panel refreshes from the server | `GET /production/config`, `/divisions`. Preview: `POST /production/processing/preview` or `/blasting/preview`. Save: `POST /production/processing` or `/blasting` | `production.write` |
| `/erp/production/register` | `app/erp/production/register/page.tsx` | Every batch, with type and date filters | `GET /production/batches` | `production.read` |
| `/erp/production/:id` | `app/erp/production/[id]/page.tsx` | Batch detail: inputs, outputs, direct costs, voucher link, cancel | `GET /production/batches/:id` | `production.read` (cancel needs `vouchers.write`) |
| `/erp/daybook` | `app/erp/daybook/page.tsx` | All vouchers of one day. Alt+← / Alt+→ changes the day. Click a row to open it | `GET /vouchers?from=&to=` | `vouchers.read` |
| `/erp/vouchers/:id` | `app/erp/vouchers/[id]/page.tsx` | Voucher detail with entries, plus `CancelVoucherDialog` (reason required) | `GET /vouchers/:id`, `POST /vouchers/:id/cancel` | `vouchers.read` / `vouchers.write` |
| `/erp/bank-reco` | `app/erp/bank-reco/page.tsx` | Pick a bank ledger and period, enter the bank date on each line, see books vs bank balance. Ctrl+Enter saves the dates | `GET /bank-reco`, `PATCH /bank-reco` | `vouchers.read` (saving needs `vouchers.write`) |

### 2.3 Masters and administration

| Route | File | Purpose and UI | APIs | Perm |
|---|---|---|---|---|
| `/erp/masters/ledgers` | `app/erp/masters/ledgers/page.tsx` | Chart of accounts. Create a ledger (Alt+C) with sub-group, party and bank details. Edit dialog: name, opening balance (sent only when it changed), details, active flag | `GET /ledgers`, `/ledger-groups`, `POST /ledgers`, `PATCH /ledgers/:id` | `masters.read` / `masters.write` |
| `/erp/masters/items` | `app/erp/masters/items/page.tsx` | Items with stock and average cost (value columns only with `reports.financial`). Create item (Alt+C), edit (`EditItemDialog`: sale rate, alt unit and factor, HSN, GST %), opening stock dialog | `GET /items`, `POST /items`, `PATCH /items/:id`, `POST /items/:id/opening` | `masters.read` / `masters.write` |
| `/erp/users` | `app/erp/users/page.tsx` | List, create and edit users (role, active, password reset, extra permissions) | `GET /users`, `POST /users`, `PATCH /users/:id` | `users.manage` |
| `/erp/settings` | `app/erp/settings/page.tsx` | Production defaults (wastage %, splits, yield %, per-hole hints), shortcut rebinding (this browser only), change my password | `GET/PATCH /production/config`, `POST /auth/change-password` | `production.read` (editing defaults needs `masters.write`) |
| `/erp/accounts` | `app/erp/accounts/page.tsx` | Accounts setup: financial years (create, close, reopen with a reason), period lock, policies (warnings, ABSORB/ACCRUE, GST), cost centres, ledger groups. View-only without `accounts.admin` | `GET/PATCH /accounting/settings`, `GET/POST /financial-years`, `POST /financial-years/:id/close` and `/reopen`, `GET/POST/PATCH /cost-centres`, `GET/POST /ledger-groups` | `vouchers.read` to view; `accounts.admin` or `masters.write` to change |

### 2.4 ERP reports (all use `ReportBar` for the period)

| Route | APIs | Perm | What it shows |
|---|---|---|---|
| `/erp/reports/trial-balance` | `GET /reports/trial-balance` (`division`, `consolidated`) | `reports.financial` | Opening, period and closing Dr/Cr per ledger; group rollup; difference in opening balances |
| `/erp/reports/balance-sheet` | `GET /reports/balance-sheet?asOf` | `reports.financial` | Grouped BS, stock item by item, drill to the ledger |
| `/erp/reports/profit-loss` | `GET /reports/profit-loss` | `reports.financial` | Income, COGS, direct expenses (incurred vs absorbed), gross profit, indirect expenses, net profit |
| `/erp/reports/expenses` | `GET /reports/expenses` | `reports.financial` | Spend per head by month and division, with share % |
| `/erp/reports/division-pl` | `GET /reports/division-pl` | `reports.financial` | P&L per division |
| `/erp/reports/ledger/:id` | `GET /reports/ledger/:id` | `reports.financial` | Running-balance statement |
| `/erp/reports/yield` | `GET /reports/yield` | `production.read` | Daily batches plus a monthly average cost per unit |
| `/erp/reports/stock-summary` | `GET /reports/stock-summary` | `production.read` (values need `reports.financial`; the server strips them) | Opening, inward, consumed, outward, closing per item |
| `/erp/reports/outstanding` | `GET /reports/outstanding?side=DR\|CR&asOf` | `reports.financial` | Open bills by party, ageing buckets, On Account |
| `/erp/reports/cash-flow` | `GET /reports/cash-flow` | `reports.financial` | Direct-method inflows and outflows, reconciled to the ledgers |
| `/erp/reports/gst` | `GET /reports/gst` | `reports.financial` | Output, input, net payable; B2B, B2C, HSN |
| `/erp/reports/cost-centres` | `GET /reports/cost-centres` | `reports.financial` | Income and expense per vehicle, machine or site |
| `/erp/reports/production-cost` | `GET /reports/production-cost` | `reports.financial` | Booked vs absorbed direct cost; Production Payable balance |
| `/erp/reports/books-health` | `GET /reports/books-health` | `reports.financial` | Green/red invariant checks |
| `/erp/reports/audit` | `GET /audit` | `audit.read` | Who changed what, with before and after |

### 2.5 Classic-design pages (real data, original look)

These live **outside** `/erp`, so they have `AppShell` but not `ErpShell`. F4–F9 and the other Tally shortcuts do not work on them.

| Route | File | What it shows | APIs |
|---|---|---|---|
| `/members` → `/members/employees` | redirect | — | — |
| `/members/employees`, `/vehicles`, `/machineries` | `MembersScreen kind=…` | KPIs (trips per vehicle, salary due, highest cost), table with the period debit and credit of each member's ledger, add/edit dialog, "Pay"/"Spend" link (opens the payment voucher pre-filled), "Statement" link | `GET/POST/PATCH /members` |
| `/members/parties` | `app/members/parties/page.tsx` | Customer and supplier balances as of a date; create a party | `GET /reports/balances?nature=CUSTOMER,SUPPLIER` |
| `/members/bank` | `app/members/bank/page.tsx` | Cash and bank ledgers for the period | `GET /reports/balances?nature=CASH,BANK` |
| `/particulars` → `/particulars/products` | redirect and `products/page.tsx` | Products with sale rate, margin, Load unit | `GET /items`, edit via `EditItemDialog` |
| `/sale` → `/sale/bill` | redirect and `sale/bill/page.tsx` | Sales register with search and CSV export | `GET /sales-invoices` |
| `/purchase` → `/purchase/bill` | redirect and `purchase/bill/page.tsx` | Purchase register | `GET /purchases` |
| `/office` → `/office/users` → `/erp/users` | redirects | — | — |
| `/reports` → `/reports/cash` | server redirect | — | — |
| `/reports/cash` | `reports/cash/page.tsx` | Cash book: choose a cash or bank ledger, see its statement | `GET /reports/balances`, `/reports/ledger/:id` |
| `/reports/inc-expenses` | `reports/inc-expenses/page.tsx` | Income vs expenses (from P&L) by division | `GET /reports/profit-loss` |
| `/reports/accounts` | `reports/accounts/page.tsx` | Every ledger: opening, Dr, Cr, closing | `GET /reports/balances` |
| `/reports/activities` | `reports/activities/page.tsx` | Voucher activity log (up to 500) | `GET /vouchers?take=500` |

## 3. User journey

```mermaid
flowchart LR
  A[Open site] --> B{token?}
  B -- no --> L["/erp/login"]
  L -->|POST /auth/login| D["/erp dashboard"]
  B -- yes, /auth/me ok --> D
  D -->|F9| P[Purchase]
  D -->|Alt+F7| PR[Production batch]
  D -->|F8| S[Sales invoice] --> SI[Print invoice]
  D -->|F6| R[Receipt + bill allocation]
  D -->|Alt+D| DB[Day Book] --> V[Voucher] -->|cancel| V
  D -->|Alt+T / Alt+B / Alt+O| REP[Reports] -->|click ledger| LS[Ledger statement] --> V
  D -->|Alt+F12| AC[Accounts setup: year, lock, GST]
```

A typical day for Kohinoor: purchase quarry dust by the Load (F9), wash it (Alt+F7), sell M-Sand (F8), take receipts against bills (F6), pay labour (F5), check the Day Book (Alt+D) and the dashboard.

Next: [BACKEND_DOCUMENTATION.md](BACKEND_DOCUMENTATION.md).
