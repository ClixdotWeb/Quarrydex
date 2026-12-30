# Accounting Audit

**Method:** every figure below was recalculated independently. The probe used its own decimal formulas and direct SQL on Postgres, then compared with the API. Test IDs refer to `evidence/probe.log`.

## The 23 points in the brief

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| 1 | Every posted voucher has ΣDr = ΣCr | ✔ | INV1 after every scenario: 0 violations in both companies, across ~9,000 entries |
| 2 | No unbalanced or invalid voucher can be posted | ✔ | V1 (unbalanced), V2 (single line), V3 (both sides), V5 (negative), V8 (stock ledger in a journal), V9/V10 (type rules), V25 (inactive ledger) → all 400 |
| 3 | Ledger balances correct | ✔ | A6/A7 and RK2/RB2: every TB ledger's closing balance equals an independent SQL balance |
| 4 | Opening balances handled correctly | ⚠ | Party openings ✔. **P&L-ledger openings are inconsistent (QD-002).** Item opening leaves a TB difference by design (QD-030). A new ledger opening is allowed while locked (QD-010) |
| 5 | TB matches the voucher entries | ✔ | RK1/RK2, RB1/RB2, INV5 |
| 6 | BS mathematically consistent | ✔ (balanced) / ⚠ (profit figure) | RK3, RB3 and G-10 balanced. R-B5: BS profit ≠ P&L profit when a P&L ledger has an opening (QD-002) |
| 7 | P&L correct | ✔ for vouchers / ⚠ opening | B14: direct expense split into incurred vs absorbed. RK4/RB4 equal the BS profit when there are no P&L openings |
| 8 | Income/expense classification | ✔ | Groups enforced at ledger creation (V23). Member ledgers are created under the right primary group |
| 9 | Contra | ✔ | V9 (non-cash refused); used in the R-B11 and R-B4 setups |
| 10 | Payment / receipt | ✔ | V10; scenario E |
| 11 | Journal | ✔ | Capital journal SET1; V1–V8 |
| 12 | Purchase and sales accounting | ✔ | Scenarios A and C (all lines recomputed) |
| 13 | Transport income | ✔ | C4, C7, C8, C13: Transport Income 2,000, VEHICLE division, vehicle cost centre. Transport *expense* is booked like any expense on the vehicle's ledger (cost-centre tagged automatically) |
| 14 | Credit / debit notes | ⚠ | N1 (return at the invoice cost ✔), N4 (debit note difference ✔), N6 (settlement limit ✔). **N2: repeat return allowed (QD-001)** |
| 15 | Bill-wise allocation | ✔ | E1–E10 |
| 16 | Partial payments | ✔ | E1, E4, E5 |
| 17 | Outstanding balances | ✔ / ⚠ | E4 and E7 correct. The Books Health bills check is a tautology (QD-006). The opening bill date restarts ageing (QD-019) |
| 18 | GST | ✔ | G3–G10: intra-state 5 % of 11,000 = CGST 275 + SGST 275; inter-state IGST 5.05; credit note reverses 55; GST report total 500.05; Books Health tax check green. Open decision: tax on the transport part |
| 19 | Year close | ⚠ | Mechanics ✔ (G-5–G-9). **The close amount includes P&L openings and pre-year entries (G-4 → QD-002, QD-005)** |
| 20 | Reopen reverses the close | ✔ | G-13/G-14: Reserves back to 0, closing voucher CANCELLED (kept) |
| 21 | Period lock | ✔ / ⚠ | L1/L2 (423 on post and cancel). A new ledger opening while locked is allowed (QD-010). Bank date on a locked voucher allowed (not an accounting change) |
| 22 | Cancelled vouchers excluded from reports | ✔ | D8, D11; INV3 (movements); RK9 (Day Book lists cancelled ones with their status, as intended) |
| 23 | Audit trail | ✔ / ⚠ | L6/L7: VOUCHER, LEDGER, SETTINGS, BANK_RECO and the LOCK row with before/after. **Item create and item opening are missing (QD-014)** |

## Independent recalculation examples

| Example | Formula | App | Match |
|---|---|---|---|
| Weighted average after 2 purchases | (45,000 + 25,000) / 1,500 = 46.6667 | 46.6667 | ✔ |
| COGS of 100 M-Sand | 30,333.33 × 100 / 420 = 7,222.22 | 7,222.22 | ✔ |
| Debit note gap | 2,500 − 50 × (avg value) = 166.67 to Purchase Rate Difference (Cr) | Cr 166.67 | ✔ |
| Bank reconciliation | books − deposits not cleared + payments not cleared | equal | ✔ |
| Year close | profit for 2025-26 = 3,000 | 4,400 | **✘ (QD-002/005)** |

## Conclusion
The double-entry core is mathematically sound: no unbalanced or partial voucher was produced, even under concurrency. The defects are in **controls and report definitions**, not in the posting arithmetic:
- repeat returns (QD-001)
- inconsistent profit definitions (QD-002)
- the year-close scope (QD-005)
- a check that cannot fail (QD-006)
