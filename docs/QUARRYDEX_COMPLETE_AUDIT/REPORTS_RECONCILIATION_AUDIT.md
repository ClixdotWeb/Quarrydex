# Reports and Reconciliation Audit

Each report was compared with independent SQL or recomputation, for both companies (`RK*` = Kohinoor, `RB*` = Bita).

| Report | Verified against | Result |
|---|---|---|
| Trial Balance | Every ledger closing vs SQL balance; Dr = Cr | ✔ RK1/RK2, RB1/RB2 |
| Balance Sheet | Balanced; profit vs P&L | ✔ balanced (RK3, RB3, G-10); ⚠ profit differs when a P&L ledger has an opening (R-B5, **QD-002**) |
| Profit & Loss | BS profit; Division P&L | ✔ RK4/RK5, RB4/RB5; ✔ default start after a closed year (G-9) |
| Division P&L | Total = P&L | ✔ |
| Ledger statement | Closing = TB / SQL | ✔ (A6/A7, D8). No paging (QD-017) |
| Day Book | Count vs DB | ✔ below 100 per day (RK9, RB9); **✘ silently truncated above 100 (QD-003)** |
| Stock Summary | Closing qty/value = item master | ✔ RK6/RB6; values hidden for operators (F33) |
| Yield report | Cancelled batches excluded; monthly avg = Σcost/Σoutput | ✔ D11 + engine test |
| Expense Analysis | Excludes PRODUCTION and YEAR_CLOSE (code) | Code-reviewed, not recomputed |
| Cash Flow | Opening + in − out = closing; closing = Σ cash+bank (SQL) | ✔ RK7/RK8, RB7/RB8 |
| Sales register | Posted total = SQL | ✔ RK10 (capped at 500 rows: QD-004) |
| Purchase register | Shape and party (code; used by the UI suite) | ✔ functional; capped at 500 (QD-004) |
| Outstanding | Balance = bills + On Account; ageing | ✔ E4/E7 |
| GST Summary | Output total recomputed | ✔ G8/G9 |
| Cost-centre P&L | Vehicle income | ✔ C13 |
| Production Cost Check | Payable balance | ✔ P18 |
| Books Health | All checks | ✔ green in both companies; ⚠ the bills check cannot fail (QD-006); ✔ the FY check flags out-of-year vouchers (G-16) |
| Dashboard | Cash card vs SQL; today's sales | ✔ RK12/RB12, C16; ⚠ wrong with an inactive cash ledger opening (QD-015) |

**Filters:**
- Date filters (today, month, FY range) were used throughout.
- Division filter: valid ✔; invalid → 500 (QD-009).
- Company scoping ✔ (F21, F22).
- Cancelled vouchers are excluded ✔.
- FY boundaries ✔ (G-2, G-3, G-9).
- Drill-down links were exercised by the UI suite (section F) and the crawl.
