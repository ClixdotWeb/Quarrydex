# QuarryDex Accounting System: Delivery Report (24 Dec 2026)

All of the accounting work was built as one system on the existing posting engine. There is no second engine and nothing was rewritten.

The ERP still works as it did before:
- Production formulas, wastage, weighted-average costing and earlier vouchers are unchanged.
- The 126 existing API checks pass without any edit to them.
- The UI suite passes. Two of its checks had to be adjusted:
  - The vehicle-add test now uses a unique name, so the test can run again on the same database.
  - The opening-balance edit now sends the balance only when it really changed, so it is not refused when the books are locked.

## 1. What was built

| Area | What it does | Where |
|---|---|---|
| Posting core | One `postVoucher` for every document. It enforces the period lock and the financial year, stamps the year on the voucher, writes an audit row, returns warnings that need confirmation, and checks and auto-tags the cost centre. It also handles idempotent create through the `Idempotency-Key` header | `core/posting.service.ts` |
| Financial years | Create years (no overlap). A posting must fall inside a year once any year exists. Year-end close posts a YEAR_CLOSE voucher that moves profit to Reserves & Surplus, then locks the year. A year can be reopened with a reason, latest year first | `accounting.service.ts`, Accounts Setup (Alt+F12) |
| Period lock | `lockedUpTo`: nothing can be posted, cancelled or have its opening balance changed on or before that date (HTTP 423) | same |
| Chart of accounts | Tally-style group tree with 19 system groups plus custom sub-groups. Ledgers carry `groupId`, GSTIN, state, address, phone, credit days, a bill-wise flag and bank details. The trial balance is rolled up by group | Ledgers, Accounts Setup |
| Bill-wise | Bills are raised by sales invoices, purchases and opening balances. Receipts, payments, journals and notes can settle them. Over-allocation is refused. Bill rows are locked so concurrent receipts cannot clash. Cancelling a receipt re-opens its bills. Cancelling a bill that is already settled is refused | `bills.service.ts`, voucher screen panel, Outstanding (Alt+Q) |
| Credit / debit notes | Both come with goods or as amount only. A credit note returns stock at the original invoice cost, so stock and cost of goods sold reverse exactly. A debit note sends stock out at average cost, and any gap goes to Purchase Rate Difference. GST is reversed. A note can settle a bill | `notes.service.ts`, Ctrl+F8 / Ctrl+F9, Notes Register |
| Stock adjustment | Physical count: book stock is set to the counted quantity at average cost, posted to Stock Shortage / Excess | Alt+F8 |
| GST | **Off by default.** When on: CGST+SGST inside the state, IGST between states, input tax credit on purchases, and reversal on notes. It records tax lines and prints the tax breakup and GSTIN on the invoice. Reports: output, input, net payable, B2B, B2C and HSN | `tax.service.ts`, GST Summary |
| Banking | Cheque/UTR number and date on vouchers; bank date per entry. Reconciliation statement: books balance − deposits not yet cleared + cheques not yet presented = bank balance | Bank Reconciliation (Alt+K) |
| Quarry production | Formulas unchanged. Direct-cost mode **ABSORB** (today's behaviour) or **ACCRUE** (credited to Production Expenses Payable). There is an optional warning when a batch absorbs more cost than has been booked. The Production Cost Check report compares cost booked with cost absorbed | `production.service.ts`, Production Cost Check |
| Cost centres | Every vehicle and machine gets a cost centre automatically. Lines on a vehicle's or machine's own ledger are tagged automatically. Transport income is tagged by the vehicle number on the invoice. Sites and other centres can be added and tagged by hand | Cost Centre P&L |
| Reports | The new reports are listed in the next three rows | — |
| — | Accounting reports: cash flow (direct method, checked against the ledgers), outstanding with ageing, GST summary | — |
| — | Control reports: cost-centre P&L, production cost check, books health, audit trail, note register | — |
| — | P&L and Division P&L now start the day after the last closed year by default. The trial balance has a group rollup | — |
| Audit trail | Recorded: voucher create and cancel, changes to ledgers, items, members, users and settings, the lock, year close and reopen, bank dates, cost centres and groups. Each record keeps the user and the before and after values | Audit Trail |
| Permissions | New `accounts.admin` permission (years, lock, policies): Super Admin and Company Admin. New `audit.read` permission: those two plus Accountant. Operators cannot see any of the new money screens | `erp-auth.ts` |
| Keyboard | Ctrl+F8, Ctrl+F9, Alt+F8, Alt+Q, Alt+K, Alt+F12; `?` shows every shortcut; Ctrl+A saves on every new screen | `hotkeys.ts`, `ErpShell.tsx` |
| Safe save | Every entry screen sends one Idempotency-Key per form, so a double click creates one voucher. If the server returns warnings, they are shown and the user can confirm | `lib/erp/api.ts` (`erp.save`) |

## 2. Database migration

`backend/prisma/migrations/20261224090000_accounting_system/` is **additive only**:
- It adds 8 new tables, adds nullable columns, and appends enum values.
- It has no DROP statements, retypes nothing and changes no amount.
- Its one backfill sets `billWise = true` on customer and supplier ledgers.

`down.sql` next to it is the manual rollback.

When the backend starts, it brings each company's setup up to date. This is idempotent: it changes no balance and makes no posting. It does the following:
- Seeds the group tree and the new system ledgers (Reserves & Surplus, Stock Shortage / Excess, Purchase Rate Difference, Production Expenses Payable, Bank Charges, and Output/Input CGST, SGST and IGST).
- Files every ledger under a group.
- Creates cost centres for existing vehicles and machines.
- Creates bills **once** for each existing opening balance, sales invoice and purchase. Old receipts and payments are not matched to bills; they show as **On Account**.

These setup records were checked on a copy of the local database (`quarrydex_fresh`). After applying the migration and starting the server, both companies show TB balanced and books health all green.

## 3. Deployment (Coolify) — not done yet; needs the owner's go-ahead

1. On the server: `df -h` must show at least 30 % free. Run `docker builder prune -af` if needed, but **never** `docker volume prune`.
2. Back up the production database: `pg_dump` from the db container to a file, and copy that file off the server.
3. Push to `main`, then press **Redeploy** in Coolify. The Docker CMD already runs `prisma migrate deploy`, then the seed, then the server.
4. After the deploy:
   - Log in and open **Books Health**: every item should be green.
   - Open **Accounts Setup** and check that GST is **off** and the mode is **Absorb**.
5. Only once the client has answered the questions in section 5:
   - Create the financial year(s).
   - Turn on the warnings they want.
   - Turn on GST if they are registered.

Rollback, cheapest first:
1. Turn the setting off in Accounts Setup.
2. Redeploy the previous image.
3. Run `down.sql` and restore the backup.

## 4. Test results (fresh test databases, separate backend on :4001 and frontend on :3005; no user or client data)

| Suite | Result |
|---|---|
| Engine unit tests (`npm run test:erp-engine`) | **15/15** pass. 10 existing tests plus 5 new ones covering the GST split, ageing, year close and allocation limits |
| API e2e, existing (`node test-erp-e2e.js`) | **all pass**, twice, before and after the accounting suite ran on the same database |
| API e2e, accounting (`npm run test:erp-accounting`) | **all pass, 97 checks**, re-run several times on the same database |
| UI, Edge headless (`npm run test:erp-ui`) | **76/76** pass, including section O, which reaches every new accounting screen from the keyboard |
| Type checks | backend and frontend `tsc --noEmit` clean; production `next build` succeeds |

The accounting suite walks through a realistic month:
1. Credit purchase from a supplier with credit days.
2. Washing batch.
3. Two invoices, a partial receipt, and a refused over-allocation.
4. A bounced cheque is cancelled and its bills re-open.
5. Advance on account, and two receipts in parallel for the last ₹15,000.
6. Sales return at invoice cost, amount-only credit note, and purchase return.
7. Stock count.
8. Warnings for negative cash and a duplicate supplier bill.
9. GST inside the state and between states, input credit and reversal.
10. ACCRUE production and contractor payment.
11. Vehicle cost centre.
12. Bank reconciliation.
13. Audit trail, permissions and company isolation.
14. Cash flow and books health.
15. Year close: profit to Reserves & Surplus, posting refused inside the closed year, reopen for a late entry, close again.
16. Period lock.

## 5. Business decisions still open (built as switches, safe defaults, nothing invented)

| Decision | Default until the client confirms |
|---|---|
| GST registration, GSTIN, state, rates per item, how transport is taxed | GST **off**. When turned on, tax is charged on the billed line amount including transport — **confirm this** |
| Financial year dates, and whether numbering restarts each year | No year is created automatically; numbering stays one running series |
| Warning on negative cash | Off |
| Warning on a duplicate supplier bill | Off |
| Production cost: ABSORB or ACCRUE, and the booked-cost warning | ABSORB (today's behaviour), warning off |
| Wastage accounting | Unchanged (normal loss stays inside the output cost) |
| Matching old receipts to old bills | Not done; they stay On Account. "Oldest first" is available on each new receipt |
| Opening balances by individual bill | One opening bill per party |
| Abu Dhabi report format | **Not built: needs their sample** |
| Alt+G → Go To | Not changed (needs approval) |

## 6. Known limitations

- There is no editing of a posted voucher. This is by design: you cancel it with a reason and enter it again.
- A cancel must still follow stock order: if an item has a later stock entry, cancel the newest entry first.
- Stock adjustment counts against today's book stock, not stock as of a past date.
- Bill-wise settlement on a **journal** works through the same allocation panel. However, a journal cannot raise a new bill; only invoices, purchases and opening balances do.
- GST returns are summaries for the accountant. There is no JSON upload to the GST portal and no e-invoice or e-way bill.
- These are not in this build:
  - Comparative (year vs year) reports
  - Excel or Tally XML export
  - Shortcuts saved on the server (they are still saved in the browser)
- The vehicle cost centre on an invoice depends on the vehicle number matching a vehicle's registration (spaces and dashes are ignored).
