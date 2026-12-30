# Purchase and Sales Audit

## Purchase lifecycle (executed)

| Step | Result | Evidence |
|---|---|---|
| Create; supplier validated (supplier, cash or bank only) | ✔ | A2; the service refuses other natures |
| Multiple items | ✔ | Bita purchase of gel, detonator and wire in one voucher |
| Quantity and rate validation | ✔ | qty ≤ 0 or rate < 0 refused |
| Totals | ✔ | A2, A10 |
| Tax | ✔ | GST off → a rate is refused (G1). GST input is posted when on (code; sales path tested end to end) |
| Accounting entries | ✔ | Dr stock / Cr supplier (A6/A7, A13) |
| Stock update | ✔ | A3–A11 |
| Supplier outstanding | ✔ | A8 (CR bill, due date) |
| Duplicate supplier bill warning | ✔ | Existing accounting e2e F (switch) |
| Cancel and reversal | ✔ | D1–D3 |

The UI never sends a per-line `gstRate` or `altFactor` (`purchase/page.tsx:66`); the API supports both. Partial feature.

## Sales lifecycle (executed)

| Step | Result | Evidence |
|---|---|---|
| Create; customer validated (customer, cash or bank) | ✔ | C1; a raw material cannot be sold (C18) |
| Multiple items and atomicity | ✔ | C17 (a 2-line invoice with one short line → nothing saved) |
| Product value and transport | ✔ | C1–C4, C8 |
| Taxes | ✔ | G3–G7 |
| Accounting entries | ✔ | C3–C6 |
| Stock and COGS | ✔ | C5, C6, C9, C10, C15 |
| Customer outstanding | ✔ | C11, C12, E-series |
| Cancel and reversal | ✔ | D7, D8 |
| Returns | ✘ | **QD-001** |

## Front ↔ back ↔ DB ↔ report agreement

| Comparison | Result |
|---|---|
| Frontend line total (paise maths in `sales/page.tsx`) vs backend `computeSalesLine` | Same formula; the UI suite (section D) checks the bundled rate and total |
| Backend vs DB | Every amount re-read by SQL (C11, A7) |
| DB vs reports | Sales register posted total = DB (RK10); Day Book count = DB (RK9, *only below 100 a day: QD-003*); TB/BS/P&L consistent (RK1–RK5) |
