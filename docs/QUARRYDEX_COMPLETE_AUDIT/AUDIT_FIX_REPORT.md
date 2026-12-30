# Audit Fix Report (30 Dec 2026)

Every finding in [COMPLETE_BUG_REGISTER.md](COMPLETE_BUG_REGISTER.md) was worked on after approval. This report gives the status of each one and the tests that prove it.

**Testing:** all tests ran on fresh local test databases only (`qd_fix1`–`qd_fix4`). The user's databases, the server and GitHub were **not touched**. The work is still **uncommitted** and **not deployed**.

## Results after the fixes

| Suite | Before (25 Dec) | After (30 Dec) | Evidence |
|---|---|---|---|
| Engine unit tests | 15/15 | 15/15 | `evidence/after-fixes/engine-tests.log` |
| Core API e2e | 127/127 | 127/127, twice on the same DB | `fx-core1.log`, `fx-core2.log` |
| Accounting API e2e | 107/107 | **154/154** (47 new regression checks, section O). The rerun shows 152, because two first-run-only checks are skipped | `fx-acc1.log`, `fx-acc2.log` |
| UI e2e (Edge) | 77/77 | **78/78** (plus a check that page scripts cannot read the session) | `fx-ui.log` |
| Audit probe, scenarios A–H and more | 317/337 | **337/337** | `fix-probe.log`, `fix-probe-results.json` |
| Route crawl, 61 routes × 4 roles | 244 visits, 0 errors | 244 visits, 0 JS errors, 0 API 5xx | `fx-crawl.json` |
| Migration on existing data | — | `20261230090000_audit_fixes` applied cleanly to a DB full of old data (`qd_audit3`) and to fresh DBs | — |
| Production mode | — | `/api/docs` → 404, dev login → 404 | manual check |
| Type checks and builds | clean | clean (backend `tsc` + `nest build`, frontend `tsc` + `next build`) | — |

The probe's expectations were updated to the new, correct behaviour (for example, "a repeat return must be refused"). The updated script is `evidence/after-fixes/audit-probe-v2.js`.

## Status per finding

| ID | Sev | Status | What changed | Proven by |
|---|---|---|---|---|
| QD-001 | HIGH | **Fixed** | Credit notes store `againstInvoiceId`. A return is limited to *billed − already returned* (POSTED notes) under an invoice row lock. Two lines of the same item in one note count together. Cancelling a return frees its quantity | e2e O (6 checks), probe N2 |
| QD-002 | HIGH | **Fixed** | Income and expense ledgers cannot get an opening balance (create or edit; clearing an old one to 0 is allowed). Year close refuses while any such opening exists. Books Health has new checks "Income and expense ledgers have no opening balance" and "Balance Sheet profit = P&L" | e2e O, probe R-B5a/R-B5, G-4 |
| QD-003 | HIGH | **Fixed** | Day Book, Activities, the registers and the audit trail return the **whole period**. Above 5,000 rows the server asks for a shorter period instead of cutting rows silently. An explicit `take` still works for API clients | e2e O (Day Book of more than 100 vouchers), load test: 4,452 vouchers in one day all returned |
| QD-004 | MED | **Fixed** | Same rule for sales/purchase registers, notes, production register and audit trail (`checkListSize`) | code + e2e |
| QD-005 | MED | **Fixed** | Year close refuses while posted vouchers dated before that year sit outside every financial year, so the close carries exactly that year's profit | e2e O, probe G-4a/G-4 |
| QD-006 | MED | **Fixed** | The Books Health bill checks now detect real problems: bills settled for more than their amount, a bill that differs from its voucher, an opening bill ≠ the ledger opening, and a voucher settling more than it pays | probe R-B2 (a corrupted bill turns it red) |
| QD-007 | MED | **Fixed** | Under ACCRUE, a payment/journal debiting a direct-expense ledger that production batches absorb now asks for confirmation (409 warning) | e2e O, probe P17 |
| QD-008 | MED | **Fixed** | Numbers are limited to 12 digits before the point (DTO). A column overflow is mapped to 400 | e2e O, probe V13 |
| QD-009 | MED | **Fixed** | An unknown division code → 404 | e2e O, probe V17 |
| QD-010 | MED | **Fixed** | No new or changed opening balance while the books are locked | e2e O, probe L3 |
| QD-011 | MED | **Fixed** | `GET /ledgers` strips the opening balance and bank details for users without `reports.financial` | e2e O, probe F35 |
| QD-012 | MED | **Fixed** | 10 failed logins for one login ID within 15 min lock that ID for 15 min (429). This is per login ID, not per address, because behind the proxy everyone shares one address | e2e O, probe F46 |
| QD-013 | MED | **Fixed** | The browser session is an **httpOnly, SameSite=Lax cookie** (`qd_session`); nothing is stored in `localStorage` any more, and old tokens are cleared. A cookie-only write must carry `X-Requested-With` (CSRF guard). `POST /auth/logout` clears the cookie. Bearer tokens still work for scripts. `COOKIE_SECURE=1` adds the Secure flag on https | e2e O (5 checks), UI test |
| QD-014 | MED | **Fixed** | Item create (`CREATE`) and item opening (`OPENING`) write audit rows | e2e O, probe L8/L9 |
| QD-015 | MED | **Fixed** | Dashboard cash and bank use the same ledgers (active or not) for the opening and the movements | e2e O, probe R-B11 |
| QD-016 | MED | **Fixed** | A stock count can only be dated today (API and UI) | e2e O, probe N9 |
| QD-017 | MED | **Improved** | The dashboard queries only customer and cash/bank ledgers; lists are bounded. The dashboard at ~9k entries went from 960 ms to 830 ms. In that test one single day held 4,452 vouchers; a normal day with ~100 vouchers is far lighter. Snapshots per closed year were **not** built (not needed at this scale) | load test |
| QD-018 | LOW | **Fixed** | The negative-cash warning uses the lowest balance from the voucher date onwards | e2e O, probe R-B4 |
| QD-019 | LOW | **Fixed** | An opening bill is dated at the first financial year start (otherwise the earliest voucher or the ledger creation date, whichever is earlier) | e2e O, probe R-B6 |
| QD-020 | LOW | **Fixed** | Renaming a vehicle or machine renames its cost centre | e2e O, probe R-B10 |
| QD-021 | LOW | **Fixed** | Extra permissions must be from the known list (`ERP_PERMISSIONS`) | e2e O, probe F36 |
| QD-022 | LOW | **Fixed** | Only `enabled`, `stateCode` and `gstin` are stored in the GST settings | e2e O, probe G11 |
| QD-023 | LOW | **Fixed** | `take` is clamped to at least 1 | e2e O, probe V15 |
| QD-024 | LOW | **Fixed** | Cancelling a missing voucher → 404 | e2e O |
| QD-025 | LOW | **Fixed** | Swagger only outside production (or with `ERP_SWAGGER=1`) | production-mode check |
| QD-026 | LOW | **Fixed** | Shortcuts and the `?` help moved to `GlobalHotkeys` in `AppShell`, so they work on every page | crawl: Alt+T and F5 on `/members/parties` now navigate |
| QD-027 | LOW | **Fixed** | Misleading "Shortcut: N" tooltip removed | code |
| QD-028 | LOW | **Fixed** | Alt+1…9 opens the group's first link the user may open; `/office` goes to Users or Settings by permission | crawl (accountant `/office` → `/erp/settings`) |
| QD-029 | LOW | **Fixed** | Debit notes can link to the purchase (`againstPurchaseId`, "From purchase" in the UI). Then the return is limited to bought − already returned, from the same supplier, for items on that purchase | e2e O (4 checks) |
| QD-030 | LOW | **Fixed (UX)** | The item opening dialog and the Books Health TB message explain the Capital opening that balances opening stock (Tally behaviour is kept) | code |
| QD-031 | LOW | **Partly** | Added DB CHECK constraints (`NOT VALID`, so existing rows are not re-checked): an entry is one-sided and ≥ 0; item stock ≥ 0; bill and allocation amounts > 0. **Not done:** composite same-company foreign keys (large change), and the company-delete cascade (no API deletes companies) | migration `20261230090000_audit_fixes` |
| QD-032 | LOW | **Fixed** | Production previews read stock without row locks | code |
| QD-033 | LOW | **Fixed** | Root `npm test` runs the engine tests; `prisma:seed` points to the real seed; the outdated `test-routes.js` was removed; `.github/workflows/ci.yml` added (type checks, engine tests, builds). Pushing a workflow file may need a token with `workflow` scope | code |
| QD-034 | LOW | **Mostly** | Removed: 6 unused UI components, Toast, sound effects, and 14 frontend + 5 backend unused packages. **Not done:** the 33 legacy database tables. Dropping tables is irreversible on the server, so it needs your explicit OK; they are empty and harmless | code |
| QD-035 | LOW | **Fixed** | README (screens, docs, accounting endpoints, cookie session) and `.env.example` (only variables the code reads) updated | — |

## Still open by design (business decisions; switches stay off or at today's behaviour)
- GST on the transport part.
- FY dates and numbering.
- Which warnings to switch on.
- ABSORB vs ACCRUE.
- Matching old receipts to bills.
- Bill-wise openings.
- Abu Dhabi report sample.

## Before deploying
1. Commit; this needs your go-ahead.
2. On the server: check free disk space, `pg_dump` the DB, and copy the dump off the server.
3. Push and press Redeploy. Two migrations will run: `20261224090000_accounting_system` and `20261230090000_audit_fixes`. Both are additive and have `down.sql`.
4. After the deploy:
   - Log in again. Old browser tokens are ignored, and everyone signs in once.
   - Open Books Health and check that every item is green.
   - If the site uses https, set `COOKIE_SECURE=1` in Coolify.
