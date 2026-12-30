# Fix Priority Roadmap

These are **proposals only**. Nothing has been fixed; each item waits for approval. Every fix should come with the regression test named in the bug register, and all suites must be re-run on a test database before deploying.

## Phase 1: before production deployment (must fix)

| Order | ID | Fix | Size |
|---|---|---|---|
| 1 | QD-001 | Track `againstInvoiceId` on credit notes; limit returns to sold − already returned (under a row lock) | S–M (needs one additive migration) |
| 2 | QD-002 | Refuse opening balances on INCOME and expense ledgers (or count them consistently); make the year-close amount equal the year's P&L | S |
| 3 | QD-005 | Year close only over the year's dates, or refuse a close while vouchers lie outside every year | S |
| 4 | QD-003 / QD-004 | Paginate the Day Book and registers, with server-side totals and a total count | M |
| 5 | QD-010 | Apply the lock rule to new ledgers with an opening balance | XS |
| 6 | QD-008 / QD-009 | Digit limits on amounts; validate the division code → 400/404 instead of 500 | XS |
| 7 | QD-014 | Audit rows for item create and item opening | XS |
| 8 | QD-012 / QD-025 | Login throttling; hide Swagger in production | S |
| — | Process | Commit the work; back up the server DB; deploy with the checklist in `docs/ACCOUNTING_BUILD/DELIVERY_REPORT.md`; make the repo private and rotate the shared password | — |

## Phase 2: soon after go-live

| ID | Fix |
|---|---|
| QD-006 | Replace the Books Health bills check with a real reconciliation |
| QD-011 | Strip money fields from `/ledgers` for users without `reports.financial` |
| QD-013 | httpOnly cookie, or a short token lifetime plus a CSP |
| QD-015 | Same ledger set for the dashboard cash opening and movements |
| QD-016 | Stock count as of its date, or only today |
| QD-017 | Paginate the ledger statement; opening snapshots per closed year; lighter dashboard |
| QD-007 | Guard or warn under ACCRUE (before the client switches to ACCRUE) |

## Phase 3: cleanup and polish

| IDs | Fix |
|---|---|
| QD-018, QD-019, QD-020 | Warning as of the voucher date; opening bill date; rename the cost centre with the vehicle |
| QD-021, QD-022, QD-023, QD-024 | Whitelist permissions and GST keys; clamp `take`; 404 on a cancel of a missing voucher |
| QD-026, QD-027, QD-028 | Shortcuts on classic pages; InsideNav tooltip; permission-aware group links |
| QD-029, QD-030 | Debit note against a purchase; opening-stock hint |
| QD-031, QD-032 | Optional composite FKs; preview without locks |
| QD-033, QD-034, QD-035 | Fix scripts, add CI, remove dead code and legacy tables (separate migration), update the README |

## Waiting for the client (not bugs)
- GST on the transport part.
- FY dates and numbering.
- Which warnings to switch on.
- ABSORB vs ACCRUE.
- Matching old receipts to bills.
- Bill-wise openings.
- Abu Dhabi report sample.
