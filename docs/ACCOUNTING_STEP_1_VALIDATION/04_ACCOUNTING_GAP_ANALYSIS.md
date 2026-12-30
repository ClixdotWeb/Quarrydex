# 04 · Accounting Gap Analysis

Classification: **Fully implemented** · **Partially implemented** · **Not implemented** · **Cannot verify**. Each row was checked in source (searches listed in 01 §4).

| Feature | Status | Evidence | What is missing |
|---|---|---|---|
| Bill-wise receivables | Not implemented | No reference/allocation tables; receipts post to the ledger only | Link receipts to invoices |
| Bill-wise payables | Not implemented | Same for payments/purchases | Link payments to purchase bills |
| Partial payments | Partially implemented | Any amount can be received/paid; balance reduces | No per-bill remaining amount |
| Outstanding invoices | Partially implemented | Party balances (Parties screen, dashboard "To collect", BS Sundry Debtors/Creditors) | No list of unpaid invoices |
| Customer / supplier ageing | Not implemented | — | 0–30 / 31–60 / 61–90 / 90+ |
| Credit notes | Not implemented | VoucherType has no CREDIT_NOTE | Sales return / rate adjustment |
| Debit notes | Not implemented | No DEBIT_NOTE | Purchase return / short supply |
| GST configuration & accounting | Not implemented | Only `companies.taxNumber` printed on invoice | Rates, HSN, tax ledgers, tax on invoice |
| CGST / SGST / IGST | Not implemented | — | Split by place of supply |
| Bank reconciliation | Not implemented | No bank/cleared date on lines | BRS screen and report |
| Cheque tracking | Not implemented | No instrument no./date fields (only free `referenceNo`) | Cheque no., date, status |
| Financial year management | Not implemented | No FY table; numbering never resets | FY definition |
| Opening balances | Fully implemented | Ledger opening Dr/Cr; item opening stock (before movements); TB shows "difference in opening balances" | (Audit of later edits — see Audit trail) |
| Period locking | Not implemented | `dateString` accepts any real date | Lock up to a date |
| Year-end closing | Not implemented | BS shows cumulative P&L | Close journal, carry-forward |
| Audit trail | Partially implemented | Vouchers: created by/at, cancelled by/at/reason, immutable; Activities report | Master changes (ledger, opening, item rate, users, defaults) not logged |
| Cash flow report | Not implemented | Cash/bank book exists | Cash-flow statement |
| Cost centre / division accounting | Partially implemented | Division on every line, ledger default division, Division P&L, consolidated | Sub-level cost centres; division balance sheet not meaningful |
| Stock adjustment | Not implemented | No movement type | Physical count / damage voucher |
| Voucher alteration | Not implemented (by design) | Cancel + re-enter | [CONFIRM] limited edit of narration/reference |
| Duplicate voucher prevention | Not implemented | No idempotency key, no reference uniqueness | |
| Negative cash/bank control | Not implemented | No balance check in `createVoucher` | |
| Production cost vs incurred expense reconciliation | Not implemented | Batch credits expense ledger without checking it was booked | See 07 R1 |
| Database backups | Cannot verify | Not in repo; Coolify settings not inspected | |
| Production server data quality | Cannot verify | Not inspected | |
