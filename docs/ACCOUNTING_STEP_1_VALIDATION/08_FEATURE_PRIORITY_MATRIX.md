# 08 · Feature Priority Matrix

P0 = correctness / data safety · P1 = essential daily accounting · P2 = reporting & usability · P3 = advanced / optional.
Risk = risk of the change itself breaking existing logic.

| Feature | Business reason | Existing implementation | Required changes | Dependencies | Risk | Priority |
|---|---|---|---|---|---|---|
| Production cost reconciliation (R1) | Profit must not include unbooked costs | Batch credits direct-expense ledger unconditionally | Option A: warn when absorbed > incurred for the ledger/period; Option B: credit an "Accrued Production Cost" liability and clear it on payment [CONFIRM F5] | Answer to F5 | Medium (touches production posting) | **P0** |
| Duplicate prevention | Avoid double stock / payables | None | Idempotency key on POST endpoints; warn on same supplier + bill no. | — | Low | **P0** |
| Financial year + period lock | Reported months must stay fixed | None; any date allowed | FY table; check in `postVoucher` / `cancelVoucher`; Settings screen | B1, B5 | Medium | **P0** |
| Database backups | Data survival | Unknown | Coolify scheduled backup or pg_dump cron + restore test | Server access | Low | **P0** |
| Master-change audit log | Accountability | Voucher audit only | Write audit rows in masters/users/defaults services; Activities tab | — | Low | **P0** |
| Negative cash/bank warning | Catch missing receipts | None | Balance check in payment/contra with warn / block setting | D2 | Low | P1 |
| Stock adjustment voucher | Physical count differences | None | New movement types + voucher (Dr/Cr stock vs "Stock Adjustment" ledger) | F7 | Medium | P1 |
| Bill-wise receivables / payables + partial payments | Know which bills are unpaid | Running balance only | Reference + allocation tables; picker in receipt/payment | C3, C4 | Medium | P1 |
| Outstanding & ageing reports | Collections | Party totals | Reports on top of bill-wise | Bill-wise | Low | P1 |
| Credit / debit notes | Returns, rate disputes, short loads | None | New voucher types with optional stock reversal | Bill-wise (optional) | Medium | P1 |
| Simple Money In / Money Out | Non-accountant staff | Dr/Cr grid | Simple form producing the same voucher | — | Low | P2 |
| F2 date, Alt+G decision, `?` help, per-user shortcuts | Speed | Most keys done | Small frontend changes | — | Low | P2 |
| Abu Dhabi report format | Accountant's need | None | Custom report | G2 sample | Low | P2 |
| Year-end close | Next year's openings | None | Closing journal, carry-forward | FY | Medium | P2 (before 31 Mar) |
| Account sub-groups | Tally-style BS headings | 6 fixed groups | Group tree, optional per ledger | — | Medium | P2 |
| GST (CGST/SGST/IGST) | Legal invoicing | None | Tax ledgers, rates, invoice tax, GSTR reports | A1–A7 | High | P2/P3 (P1 if registered) |
| Bank reconciliation + cheque tracking | Bank matching | None | Bank date, instrument fields, BRS | C6, C7 | Low | P3 |
| Cash-flow statement | Owner insight | Cash book only | Report | — | Low | P3 |
| Comparative reports, budgets | Analysis | None | Reports | FY | Low | P3 |
