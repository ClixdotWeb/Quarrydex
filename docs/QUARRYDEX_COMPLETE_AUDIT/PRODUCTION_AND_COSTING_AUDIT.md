# Production and Costing Audit

**Engine:** `computeProcessingBatch`, `computeBlastingBatch`, `allocate` (`engine/costing.ts`, `engine/decimal.ts`) and `ProductionService`.

| Type | Checks | Result |
|---|---|---|
| **A. Blasting (Bita)** | estimate 55 × 90.9 % = 49.995 (P1); cost 5,500 + 1,650 + 605 + 5,000 + 3,000 = 15,755 (P2); unit 315.1315 (P3); per-hole hints 110/55/302.5 (P4); stock and value in (P5/P6); actual loads override (P7); invalid holes, yield, output and consumable refused (P8–P12) | ✔ all |
| **B. Plant processing (Bita)** | input cost 15,755 × 40 / 49.995 = 12,605.26 (P13); 5 % wastage → 38 (P14); awkward 3-way split adds up exactly in qty and value (P15) | ✔ |
| **C. Washing (Kohinoor)** | scenario B: 29/29, including preview = posted | ✔ |
| **D. Cost allocation** | value by output qty; the last output takes the remainder (B7/B8, P15) | ✔ |
| **E. Input consumption** | weighted-average value out (B1, P13) | ✔ |
| **F. Finished goods creation** | outputs move in at their allocated value (B5–B9) | ✔ |
| **G. Wastage** | qty = input × w %, cost absorbed into the outputs (B2, B9); 100 % refused (B16) | ✔ |
| **H. Preview** | equals the posted batch (B10). It does take row locks (QD-032) | ✔ |
| **I. ABSORB / ACCRUE** | ABSORB credits the cost ledger (B13–B15). ACCRUE credits Production Expenses Payable (P16). **No guard against booking the contractor bill to the expense ledger under ACCRUE → double count (P17, QD-007)** | ⚠ |

**Indirect expenses** are not absorbed into production (by design). They stay in P&L, and Division P&L shows them per division.

**Conversion factors:** Load ↔ CFT on purchase (A3). The per-line `altFactor` exists in the API but is not exposed in the UI (partial feature).

**Cancelling production:** restores the input exactly (D10). Refused if the outputs were used later (D9).

**Conclusion:** the costing formulas and value allocation are exact. The only issue is the unguarded ACCRUE workflow, which matters only after the client chooses ACCRUE.
