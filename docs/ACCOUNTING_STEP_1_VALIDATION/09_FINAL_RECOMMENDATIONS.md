# 09 · Final Recommendations

## 1. Overall condition

The accounting core is **sound**: one posting path, strict double entry, atomic transactions, row-locked weighted-average stock, immutable vouchers with cancel-and-reason, company isolation, and live reports (TB, P&L, BS, Division P&L) that balance in automated tests (126 API checks, 58 UI checks). Production costing (blasting, crushing, washing with absorbed wastage) is implemented exactly as specified and posts correct entries.

What is missing is the **control and receivables layer** an accountant expects before trusting the books: year/period control, duplicate protection, bill-wise tracking, returns, tax, and a check that production costs are really booked.

## 2. Five biggest gaps

1. Financial year, period lock and year-end close.
2. Bill-wise receivables/payables (unpaid invoices, partial payments, ageing).
3. Credit / debit notes (returns, rate and quantity adjustments).
4. GST (if the companies are registered).
5. Stock adjustment for physical-count differences.

## 3. Five biggest risks

1. **R1** Production direct costs credited without a matching booked expense → overstated profit.
2. **R2** Duplicate postings (no idempotency, no duplicate bill check).
3. **R3** Back-dated or mistyped dates change already-reported periods.
4. **R7** Backups not verified (the server disk already filled once).
5. **R4** Master changes (opening balances, rates) leave no audit trail.

## 4. Develop first (P0)

1. Production cost reconciliation — choice between warning and accrual after answer F5.
2. Duplicate prevention (idempotency + duplicate bill warning).
3. Financial year + period lock.
4. Master-change audit log.
5. Scheduled and tested database backups (operations, no code).

## 5. Questions needing company / accountant confirmation (top 10 of 05)

1. GST registration, rates, and whether transport is billed separately (A1–A4).
2. Financial year and numbering format (B1, B2).
3. Go-live date for opening balances (B5).
4. Do customers pay against specific bills; partial payments common? (C3, C4)
5. Credit periods (C1, C2).
6. Cash: block or warn when negative (D2).
7. Wastage: absorb or show as loss; normal vs abnormal (F1, F2).
8. How drilling / labour / power are billed — per batch or monthly (F5).
9. Abu Dhabi accountant report sample (G2).
10. Existing Tally / other software and migration needs (I1–I3).

## 6. Recommended next step

Send `05_COMPANY_REQUIREMENTS_QUESTIONNAIRE.md` to the client and accountant. In parallel, with no business decision needed, build **P0 items 2, 3 (lock only), 4 and backups** — they do not change any calculation. Start R1 and bill-wise work only after the answers to F5 and C3/C4.
