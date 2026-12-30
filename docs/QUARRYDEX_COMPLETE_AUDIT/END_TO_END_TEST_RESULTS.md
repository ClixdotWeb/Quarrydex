# End-to-End Test Results

Every result here was **executed** on 25 Dec 2026 against isolated local databases. Raw logs are in [`evidence/`](evidence/).

## 1. Test environment

| Item | Value |
|---|---|
| Database | Embedded PostgreSQL 17, `localhost:5434`. Test DBs: `qd_audit` (existing suites + UI), `qd_audit2` (first probe run, discarded because of script errors), `qd_audit3` (final probe run). All freshly migrated (`prisma migrate deploy`, 7 migrations) and seeded (`npm run seed:erp`) |
| Backend | `npm run build`, then `node dist/main.js` with `NODE_ENV=development`, `ERP_DEV_LOGIN=0`: port 4001 → `qd_audit`, port 4003 → `qd_audit3` |
| Frontend | `next build` into `.next-test` with `NEXT_PUBLIC_API_URL=http://localhost:4001/api`, served on :3005. `tsconfig.json` and `next-env.d.ts` were restored afterwards |
| Not touched | `quarrydex`, `quarrydex_fresh` (the user's DBs), the server/Coolify, GitHub |
| Independent verification | The probe reads Postgres directly (`pg`) and recomputes balances, stock and invariants with its own SQL and decimal formulas, rather than trusting API totals |

## 2. Suite results

| Suite | Command | Checks | Passed | Failed | Log |
|---|---|---|---|---|---|
| Type check (backend) | `tsc --noEmit` | — | clean | — | — |
| Production build (backend, frontend) | `nest build`, `next build` | — | built | — | — |
| Engine unit tests | `npm run test:erp-engine` | 15 | 15 | 0 | `evidence/engine-tests.log` |
| Existing API e2e (core) | `node test-erp-e2e.js` (API :4001) | 127 | 127 | 0 | `evidence/e2e1.log` |
| Existing API e2e (accounting) | `node test-erp-accounting-e2e.js` | 107 | 107 | 0 | `evidence/acc1.log` |
| Existing UI e2e (Edge, headless) | `npm run test:erp-ui` (UI :3005) | 77 | 77 | 0 | `evidence/ui-audit.log` |
| **Audit probe** (written for this audit) | `evidence/audit-probe.js` + `audit-probe2.js` on `qd_audit3` | 337 | 317 | 20 | `evidence/probe.log`, `probe-results.json` |
| **Route crawl** (written for this audit) | `evidence/crawl.js`: 61 routes × 4 roles | 244 visits | 244 with no JS error and no 5xx | 0 | `evidence/crawl.json` |
| DB integrity SQL | 12 orphan/cross-company/drift queries on `qd_audit` and `qd_audit3` | 24 | 24 | 0 | DATABASE_INTEGRITY_AUDIT.md |
| Migration drift | `prisma migrate diff --from-migrations … --to-schema-datamodel …` | 1 | no drift | — | — |

Probe counting:
- The first probe run on `qd_audit3` recorded 324 checks; two of its failures were script errors (a missing bill reference in N6, a wrong password in F43).
- Those checks were re-run correctly in `audit-probe2.js` (15 checks) and both pass, so they are not counted as product failures.
- The **20 real failures** are all listed in the bug register.

## 3. Scenarios (brief A–H)

Notation:
- **DB:** verified with direct SQL.
- **INV:** the five invariants run after each scenario:
  1. every voucher ΣDr = ΣCr
  2. stock ledger = Σ item value
  3. item qty/value = Σ posted movements
  4. no negative stock
  5. Σ all ledger balances = 0

### Scenario A: create a supplier → purchase raw material → stock → ledger → TB (Kohinoor): **18/18 passed**

| Step | Input | Expected | Actual |
|---|---|---|---|
| Supplier | nature SUPPLIER, credit 30 days | bill-wise on | on |
| Purchase by Load | 10 Load × ₹4,500, Load = 100 CFT | total 45,000; stock 1,000 CFT; value 45,000; avg 45 | identical |
| Supplier ledger | — | −45,000 via the API **and** DB | −45,000 / −45,000 |
| Open bill | — | 1 CR bill 45,000, due 2027-01-24 | identical |
| 2nd purchase | 500 CFT × ₹50 | qty 1,500; value 70,000; avg 46.6667 | identical |
| TB, RM stock ledger | — | balanced; 70,000 = item value | yes; 70,000 |
| INV 1–5 | — | 0 violations | 0 |

### Scenario B: washing with wastage → M-Sand and Clay Sand: **29/29 passed**

Input: 800 CFT quarry dust (book 1,500 CFT / ₹70,000), default 25 % wastage and a 70/30 split, washing labour ₹6,000.

| Check | Independent calculation | Actual |
|---|---|---|
| Input cost | 70,000 × 800 / 1,500 = 37,333.33 | 37,333.33 |
| Wastage / output | 200 / 600 | 200 / 600 |
| Total cost | 37,333.33 + 6,000 = 43,333.33 | 43,333.33 |
| M-Sand 420 value | 43,333.33 × 420 / 600 = 30,333.33 | 30,333.33 |
| Clay Sand 180 value | remainder 13,000.00 | 13,000.00 |
| Preview = posted | — | equal |
| Remaining dust | 700 CFT / 32,666.67 | identical |
| Labour ledger (ABSORB) | −6,000 until the bill is paid, then 0 | −6,000 → 0 |
| P&L | labour absorbed 6,000 | absorbed 6,000 |
| Edge cases refused (400) | 100 % wastage, split ≠ 100, qty 0, more than stock, duplicate output, output = input, negative cost, non-direct ledger | all 400 |
| 0.001 CFT batch | outputs add up exactly | 0.001 + 0 = 0.001 |

### Scenario C: sales invoice with transport → customer → revenue → COGS → stock: **23/23 passed**

Input: 100 M-Sand × (base 90 + transport 20), vehicle `kl07 ab 1234` (registered as `KL-07-AB-1234`), customer with 15 credit days.

| Check | Expected | Actual |
|---|---|---|
| Invoice total; customer copy | 11,000; one rate of 110 and no split shown | identical |
| Cr Sales / Cr Transport Income | 9,000 / 2,000 (VEHICLE division, vehicle cost centre) | identical |
| Dr COGS = Cr FG stock | 30,333.33 × 100 / 420 = 7,222.22 | 7,222.22 |
| Stock after | 320 / 23,111.11 | identical |
| Customer balance, bill | 11,000; DR bill due 2027-01-09 | identical |
| Cost-centre P&L, vehicle trips | income 2,000; trips 1 | identical |
| Dashboard | today ≥ 11,000 including this bill | yes |
| Atomicity | invoice with a 2nd line short of stock → 400 and M-Sand unchanged | yes |

### Scenario D: purchase → cancel → reversals (plus sale and production cancels): **16/16 passed**

| Check | Expected | Actual |
|---|---|---|
| Cancel purchase of 100 CFT @ 60 | qty, value, avg back to 700 / 32,666.67 / 46.6667; supplier back to −70,000; bill gone | identical |
| Cancel twice / without reason | 400 / 400 | 400 / 400 |
| Cancel an older purchase with later consumption | refused | 400 |
| Cancel a sale | M-Sand back to 320 / 23,111.11; not in the Sales ledger statement | yes |
| Cancel a batch whose output was sold | refused | 400 |
| Cancel a fresh batch | input exactly restored; dropped from the yield report | yes |

### Scenario E: invoice → partial receipt → remaining receipt → closure: **15/15 passed**

| Check | Expected | Actual |
|---|---|---|
| Receipt 4,000 allocated | bill outstanding 7,000 | 7,000 |
| Allocate 8,000 on 7,000; allocate more than the receipt | 400; 400 | 400; 400 |
| Outstanding report | balance 7,000 = bills 7,000 + On Account 0 | identical |
| Receipt 7,000 | bill closed; ledger 0 | yes |
| Unallocated advance 1,500 | On Account −1,500 | −1,500 |
| Cancel the 7,000 receipt | bill re-opens at 7,000 | 7,000 |
| **5 concurrent receipts** for the last 7,000 | exactly 1 succeeds | 1 (others 400) |
| Σ allocations ≤ bill (DB) | 11,000 | 11,000 |

### Scenario F: Bita and Kohinoor isolation, roles, auth: **51/55 passed**

- **Isolation (F1–F20):** a Kohinoor token was used against Bita ids and refused every time (404/400). The ids tried were:
  - voucher, ledger statement, sales invoice, batch, cost centre, member, open bills
  - posting with Bita ledgers, items or cost centres
  - bank date on a Bita entry
  - editing a Bita user
- **Token tampering:** a token re-signed with Bita's `companyId` still saw only Kohinoor (the guard pins the company). A manager passing `companyId: BITA` when creating a user → the user was created in Kohinoor.
- **Super admin:** after switching company, the TB equals Kohinoor's; consolidated returns 2 separate reports.
- **Role matrix (F23–F34):**
  - Operator gets 403 on TB, vouchers and audit; 200 on yield; stock summary without values; dashboard without money.
  - Accountant gets 403 on users, settings and FY create; 200 on audit.
- **Auth (F38–F48):**
  - No, garbage, expired, wrong-`typ` or wrong-secret token → 401.
  - A deactivated user's token stops working at once.
  - A user cannot deactivate themselves; a company admin cannot touch the super admin.
  - Login timing is similar for known and unknown users; dev login is 404.
- **Other passes:** CORS refuses unknown origins; SQL-like search strings are treated as text; no password hashes are returned.
- **Failures:** F35 (QD-011), F36 (QD-021), F46 (QD-012). F49 (QD-025) is a risk check.

### Scenario G: financial year boundaries, close, restrictions, reopen (Bita): **20/21 passed**

| Check | Expected | Actual |
|---|---|---|
| Date outside every year after years exist | 400 | 400 |
| Entry on the new year's first day | stamped with the current FY | yes |
| P&L of the previous year | 3,000 | 3,000 |
| **Year-close profit** | 3,000 | **4,400 — FAIL (QD-002 + QD-005)** |
| YEAR_CLOSE voucher | balanced, dated 2026-03-31 | yes |
| All P&L ledgers zero at year end (DB); Reserves = profit | yes | yes |
| Posting into the closed year | 423 | 423 |
| P&L default start | 2026-04-01 | 2026-04-01 |
| BS balanced; BS profit = current P&L | yes | yes |
| Reopen without a reason / reopen | 400 / Reserves back to 0, YC voucher CANCELLED | yes |
| Close a later year first | 400 | 400 |
| Books Health flags vouchers outside a FY | red | red |

### Scenario H: duplicate and concurrent submissions: **14/14 passed**

| Check | Expected | Actual |
|---|---|---|
| Same Idempotency-Key + same body twice | same voucher | same id |
| Same key + different body | 409 | 409 |
| 10 parallel requests with the same key | 1 voucher | 1 in DB, all 10 got 201 with that voucher |
| 12 parallel sales of 1 unit, stock 5 | exactly 5 succeed, stock 0, value 0 | yes |
| 15 parallel payments | 15 unique numbers; no gaps in the series | yes |
| 2 parallel batches each needing more than half the stock | 1 succeeds | 1 |
| Cancel racing a sale on the same item | invariants hold | cancel 400 (later entry), sale 201, invariants 0 |
| Without a key, 3 identical submits | 3 vouchers (the API allows it; the UI always sends a key) | 3 (noted) |

### Additional areas

| Area | Result | Failures |
|---|---|---|
| Notes (credit/debit) and stock count | 14/15 | N2 → **QD-001** (the first N6 attempt was a script error; the corrected re-run passes) |
| GST (enabled temporarily on the test DB) | 15/16 | G11 → QD-022 |
| Bank reconciliation | 5/5 | — |
| Bita blasting, plant processing, ACCRUE | 22/23 | P17 → QD-007 |
| Reports vs DB (both companies) | 26/32 | R-B5 → QD-002, R-B11 → QD-015, R-B4 → QD-018, R-B2 → QD-006, R-B6 → QD-019, R-B10 → QD-020 |
| API validation and edge cases | 22/25 | V13 → QD-008, V15 → QD-023, V17 → QD-009 |
| Period lock and audit trail | 7/10 | L3 → QD-010, L8/L9 → QD-014 |
| Final invariants on both companies | 10/10 | — |

## 4. Not executed (honest limits)

- **The deployed server:** not inspected and not tested.
- **The user's real data:** not inspected and not tested.
- **Partial infrastructure failures** (DB dropping mid-transaction, process kill): not simulated. Atomicity was shown with business-rule failures inside a transaction (C17) and race tests, not by killing Postgres.
- **Browser, per page:** form behaviour on every page was not exercised; the UI suite covers the main forms. Mobile layouts and print output were not checked.
- **Feature paths:** cancelling a credit note, cancelling a stock adjustment, and a debit note against a closed year were not tested.
- **GST:** HSN/B2C report numbers were checked only at total level; GST payment vouchers were not tested.
- **Load:** tested only up to ~9,000 voucher entries (see the performance doc).
