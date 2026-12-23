# Complete Page Inventory

Source: every `page.tsx` under `frontend/app` (42 routes) and every handler in `backend/src/erp/erp.controller.ts` (47 endpoints). All API paths are under `/api/erp`.

## Permissions [FACT, `backend/src/erp/common/erp-auth.ts`]

| Permission | Super Admin | Company Admin | Accountant | Operator |
|---|:-:|:-:|:-:|:-:|
| masters.read | ✔ | ✔ | ✔ | ✔ |
| masters.write | ✔ | ✔ | ✔ | — |
| production.read / write | ✔ | ✔ | ✔ | ✔ |
| vouchers.read / write | ✔ | ✔ | ✔ | — |
| reports.financial | ✔ | ✔ | ✔ | — |
| users.manage | ✔ | ✔ | — | — |

The backend enforces these on every endpoint (`@RequirePermission`). The sidebar hides items the user lacks (`Sidebar.tsx` `perm`). Non-super-admins are always pinned to their own company. A user can also get extra permissions through `User.permissions` (no UI for this) [FACT].

---

## A. Entry & shell

| Route | Purpose | Key UI | API | Notes |
|---|---|---|---|---|
| `/` | Redirect to `/erp` | — | — | |
| `/erp/login` | Log in | Login ID, Password; dev mode: user dropdown "Open as" | `POST auth/login`, `GET auth/dev-users`, `POST auth/dev-login` | Dev login only when `ERP_DEV_LOGIN=1` and not production [FACT] |
| Shell (all pages) | Sidebar, header, inside-nav pills, command palette | Company switcher (Super Admin), New Sale, theme, user menu (change password, switch user in dev) | `GET auth/me`, `POST auth/switch-company` | Ctrl+K palette, Alt+1–9 sidebar groups |
| `/members`, `/office`, `/particulars`, `/sale`, `/purchase`, `/reports` | Group landing pages | Redirect to first child | — | |

## B. Dashboard

| Route | Purpose | Data shown | API |
|---|---|---|---|
| `/erp` | Day overview | Today's / period sales, cash & bank (each account, today's in/out), to collect (customer balances), bills list, production with cost breakdown ("What the cost is made of"), period toggle | `GET dashboard?days=` (money only with reports.financial, production only with production.read) |

## C. Members

| Route | Purpose | Fields / buttons | API | Models |
|---|---|---|---|---|
| `/members/employees` | Staff with own ledger | Tabs Active/Inactive/All; KPIs; search; CSV; Print; date range; **ADD EMPLOYEE** (Name, Employee ID, Job, Division, Phone, Notes, Active); row: **Pay**, Statement, Edit | `GET/POST/PATCH members` (kind=EMPLOYEE) | ErpMember, Ledger (LIABILITY "– Staff A/c") |
| `/members/vehicles` | Vehicle cost & trips | Same + Registration no. (required), Trips column; **Spend** | members (VEHICLE) | ErpMember, Ledger (INDIRECT_EXPENSE "Vehicle Running –"), SalesInvoice.vehicleNo |
| `/members/machineries` | Machine maintenance cost | Same; **Spend** | members (MACHINERY) | ErpMember, Ledger ("Machinery Maintenance –") |
| `/members/parties` | Customers & suppliers with balances | Tabs All/Customers/Suppliers; to-receive / to-pay KPIs; balance as on; **ADD PARTY** (ledger dialog); Statement | `GET reports/balances?nature=CUSTOMER,SUPPLIER`, `POST ledgers` | Ledger, VoucherEntry |
| `/members/bank` | Cash & bank balances | Tabs; in / out / closing; **ADD BANK**; link to cash book | `reports/balances?nature=CASH,BANK` | Ledger |
| `/erp/masters/ledgers` | Chart of accounts | Search, group filter, **Create** (Name, Nature, Group, Opening + Dr/Cr), edit name / opening / active | `GET/POST/PATCH ledgers` | Ledger |

Parties / Bank require reports.financial (operators get a permission message) [FACT].

## D. Office

| Route | Purpose | Fields | API |
|---|---|---|---|
| `/erp/users` (`/office/users` redirects) | Manage logins | **Add user**: Full name, Login ID, Email, Password (8+), Role, Company (Super Admin); edit: active, role, reset password | `GET/POST/PATCH users` |
| `/erp/settings` | Production defaults, shortcuts, password | Washing: default input, wastage %, output items + split %; Blasting: yield %, per-hole consumables; key rebinding (stored in browser); change password | `GET/PATCH production/config`, `POST auth/change-password` |

## E. Particulars

| Route | Purpose | Fields | API |
|---|---|---|---|
| `/erp/masters/items` | Item master | Columns: item, code, category, stock, also-bought-in, sale rate, avg cost, value; **Create item** (Code, Name, Category, Unit, Stock ledger); **Edit** (name, sale rate, second unit + factor); **Opening stock** (Qty, Rate, As on — only before any movement) | `GET/POST/PATCH items`, `POST items/:id/opening` |
| `/particulars/products` | Classic product view | Tabs by category; stock, bought-in unit, avg cost, value, sale rate, margin/unit; Edit rate / unit; ADD ITEM → items page | `GET items`, `PATCH items/:id` |

## F. Sale

| Route | Purpose | Fields / buttons | API | Posting |
|---|---|---|---|---|
| `/erp/sales` (F8) | New sales invoice | Date, Customer/Cash/Bank (picker, inline create), Vehicle no., split-transport toggle, lines: Item, Qty, Base rate (pre-filled from sale rate), Transport/unit, Amount; Narration; Save (Ctrl+A) | `POST sales-invoices` | See business logic §4 |
| `/erp/sales/[id]` | View / print invoice | Customer copy (one rate) / internal view (base + transport + cost); Print; Cancel | `GET sales-invoices/:id?internal=` , `POST vouchers/:id/cancel` | |
| `/sale/bill` | Sale bill register | Tabs All / Credit / Cash-Bank / Cancelled; KPIs; date range; search; CSV; Open/Print; Customer A/c | `GET sales-invoices?from&to` | |

## G. Purchase

| Route | Purpose | Fields | API |
|---|---|---|---|
| `/erp/purchase` (F9) | New purchase | Date, Supplier/Cash/Bank, Supplier bill no., Division, lines: Item, **Unit (CFT / Load when the item has a second unit)**, Qty, Rate, Amount; Narration; Save | `POST purchases` |
| `/purchase/bill` | Purchase register | Tabs, KPIs, date range, items in stock units with value, Open, Supplier A/c | `GET purchases?from&to` |

## H. Production

| Route | Purpose | Fields | API |
|---|---|---|---|
| `/erp/production` (Alt+F7) | Batch entry with live cost preview | **Washing / Plant processing**: Date, Division, Input item, Input qty, Wastage %, Output split rows (item, %), Direct-cost rows (ledger, amount), Notes. **Daily blasting**: Holes drilled, Yield %, consumables (hint = per hole × holes, editable, stock shown), Drilling cost, Blasting labour, Actual loads counted (optional), Notes. Tabs Alt+1/Alt+2 by company type | `POST production/{processing,blasting}/preview` then `POST production/{processing,blasting}`; `GET production/config` |
| `/erp/production/register` (Alt+R) | All batches | Type filter, period | `GET production/batches` |
| `/erp/production/[id]` | Batch detail | Input, wastage, outputs, costs, yield, Cancel | `GET production/batches/:id` |
| `/erp/reports/yield` (Alt+Y) | Cost per unit daily + monthly average | Type, period | `GET reports/yield` |
| `/erp/reports/stock-summary` (Alt+S) | Opening / in / out / wastage / closing per item | Period; values only with reports.financial | `GET reports/stock-summary` |

## I. Accounts

| Route | Purpose | Fields | API |
|---|---|---|---|
| `/erp/voucher/payment` (F5), `/receipt` (F6), `/journal` (F7), `/contra` (F4) | Line-by-line vouchers | Date, Division, Reference, rows: Dr/Cr, Ledger (picker, inline create), Amount; auto-balancing next line; Narration; Save. URL can prefill `?dr=&cr=&division=&narration=` | `POST vouchers` |
| `/erp/daybook` (Alt+D) | One day's vouchers | Single date, Alt+←/→ day, type filter, totals | `GET vouchers?from=to=` |
| `/erp/vouchers/[id]` | Voucher detail | Lines, links to invoice / batch, Cancel (reason) | `GET vouchers/:id`, `POST vouchers/:id/cancel` |

## J. Reports

| Route | Purpose | API |
|---|---|---|
| `/reports/cash` | Cash / bank book with running balance (tab per account) | `reports/balances`, `reports/ledger/:id` |
| `/reports/inc-expenses` | Income + every expense + net profit, division filter | `reports/profit-loss` |
| `/reports/accounts` | Every ledger: opening / Dr / Cr / closing | `reports/balances` |
| `/reports/activities` | Every voucher with who entered it, cancelled included | `GET vouchers?take=500` |
| `/erp/reports/trial-balance` (Alt+T) | Opening / period / closing, balanced flag, division filter, consolidated | `reports/trial-balance` |
| `/erp/reports/balance-sheet` (Alt+B) | Tally-style groups (Capital, Sundry Creditors/Debtors, Cash, Bank, Stock-in-hand item-wise), expand all | `reports/balance-sheet` |
| `/erp/reports/profit-loss` (Alt+O) | Income − COGS − direct (net of absorbed) = GP − indirect = NP | `reports/profit-loss` |
| `/erp/reports/expenses` (Alt+E) | Spend per head by month and division | `reports/expenses` |
| `/erp/reports/division-pl` (Alt+P) | P&L per division | `reports/division-pl` |
| `/erp/reports/ledger/[id]` | Ledger statement, drill to voucher | `reports/ledger/:id` |

## K. Hidden / secondary behaviour found in code

- `?consolidated=true` on TB, BS, P&L, Division P&L — Super Admin only [FACT].
- `GET sales-invoices/:id?internal=true` shows cost and transport split [FACT].
- `User.permissions` extra-permission array — backend only, no UI [FACT].
- Dev login endpoints return 404 when disabled [FACT].
- Swagger docs at `/api/docs` [FACT] — publicly reachable on the server [CONFIRM: hide in production?].

## L. Not present / inaccessible

- **Weighbridge, Dispatch, Stock transfer, Reminders**: tables exist in the Prisma schema (legacy) but no API and no page [FACT]. Old UI is archived outside the repo (`C:\Clixdot\Projects\querrydex-removed-demo`).
- Production server data was not inspected.
