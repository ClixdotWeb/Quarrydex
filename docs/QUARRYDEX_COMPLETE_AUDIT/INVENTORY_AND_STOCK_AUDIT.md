# Inventory and Stock Audit

**Engine:** `StockBook` and `stockInward`/`stockOutward` (weighted average, quantity and value kept together). Items are locked with `SELECT … FOR UPDATE`.

| Operation | Verdict | Evidence |
|---|---|---|
| Opening stock | ✔ (with a design note) | V24 refused after movements. L10: raises only the stock ledger's opening, so the TB shows a difference until capital is entered (QD-030). **No audit row (QD-014)** |
| Purchase inward | ✔ | A2–A11 |
| Purchase by Load | ✔ | A3: 10 Load × 100 = 1,000 CFT; the value is entered quantity × rate |
| Weighted average | ✔ | A11 = 46.6667; INV3 (qty/value = Σ posted movements) always held |
| Consumption | ✔ | B1, B11, B12, P13 |
| Production output and wastage | ✔ | B4–B9, P14, P15 |
| Sales outward and COGS | ✔ | C5, C6, C9, C10 |
| Cancelled purchase / production / sale | ✔ | D1, D7, D10 restore qty, value and avg exactly; D6 and D9 refuse out-of-order cancels |
| Stock count | ✔ / ⚠ | N7 shortage at avg ✔; N8 (no difference) refused ✔; **N9: a backdated count uses today's stock (QD-016)** |
| Credit-note returns | ✘ | **QD-001**: stock can be returned twice |

## Invariants (checked after every scenario, both companies)

| Invariant | Result |
|---|---|
| Stock ledger balance = Σ item `stockValue` | 0 violations (INV2), and Books Health "stock" green |
| Item qty/value = Σ posted movements | 0 violations (INV3) |
| No negative qty or value | 0 (INV4); oversell refused (B19, C17, H5) |
| avg = value/qty (4 dp) and no value without qty | 0 drift (integrity SQL `avg_drift`, `value_without_qty`) |
| No duplicated movements | 10 parallel same-key requests → 1 voucher (H3) |
| Concurrency | 12 parallel sales on stock 5 → exactly 5 (H5); 2 parallel batches → 1 (H8); cancel vs sale race → invariants hold (H9) |
| Fractions and rounding | 0.001 CFT batch adds up (B24); split 40/33.333/26.667 adds up exactly (P15); qty 3 dp, value 2 dp, rate 4 dp, all half-up |

**Conclusion:** quantity and valuation stay consistent under every executed scenario, including races. Two control gaps remain: repeat returns (QD-001) and backdated counts (QD-016).
