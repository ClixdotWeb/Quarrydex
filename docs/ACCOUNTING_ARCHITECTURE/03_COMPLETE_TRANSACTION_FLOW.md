# 03 · Complete Transaction Flow

Every flow = one document → one `PostingRequest` → one voucher, in one DB transaction.
Tax lines appear only when GST is enabled for the company [CONFIRM]. Amounts illustrative.

## 1. Purchase invoice (supplier, credit)
```
User: supplier, bill no./date, lines (item, CFT/Load, qty, rate, tax rate)
Calc: value = qty × rate (Load → stock qty = loads × factor)  [EXISTS]
      tax  = value × rate (CGST+SGST or IGST)                 [NEW]
Dr  Item stock ledger (e.g. Raw Material Inventory)   30,000
Dr  Input CGST                                          750   [GST]
Dr  Input SGST                                          750   [GST]
  Cr Supplier                                        31,500
Stock: +600 CFT Quarry Dust @ weighted average          [EXISTS]
Bill:  bill_ref NEW  (supplier, "SUP-457", 31,500, due = date + credit days)  [NEW]
Guard: duplicate (supplier + bill no.) warning; idempotency key
```
Paid-at-once purchase: party = Cash/Bank, no bill ref.

## 2. Supplier payment (partial)
```
Dr  Supplier            20,000
  Cr Bank               20,000
Allocation: 20,000 → SUP-457 (open 31,500 → 11,500)      [NEW]
Optional:  Dr Bank Charges 15 / Cr Bank 15 (same voucher, bank-charge shortcut)
Cheque: instrument no. 004512, date; bankDate set later by reconciliation
```

## 3. Purchase return / debit note
```
With goods:   Dr Supplier 5,250 / Cr Stock ledger 5,000 / Cr Input CGST 125 / Cr Input SGST 125
              Stock out at the ORIGINAL purchase rate, capped by current stock value  [CONFIRM rule]
Rate/short:   Dr Supplier / Cr "Purchase Rate Difference" (or stock ledger if goods still in stock) [CONFIRM]
Allocation:   against the original bill ref
```

## 4. Sales invoice
```
User: customer, vehicle (picker), lines (item, qty, base rate, transport rate)
Calc: [EXISTS] billed = qty × (base + transport); COGS at weighted average
      [GST] tax on taxable value — goods and transport treatment per 07
Dr  Customer                  52,500
  Cr Sales (SALES div)              42,000
  Cr Transport Income (VEHICLE div)  8,000
  Cr Output CGST                     1,250   [GST]
  Cr Output SGST                     1,250   [GST]
Dr  Cost of Goods Sold         33,600
  Cr Finished Goods Stock            33,600
Stock: −420 CFT M-Sand
Bill:  bill_ref NEW (customer, INV-000123, 52,500, due date)
```

## 5. Customer receipt (partial, multiple bills)
```
Dr  Cash / Bank     60,000
  Cr Customer       60,000
Allocations: INV-000120 25,000 (full) · INV-000123 35,000 (partial) · remainder 0
Excess beyond open bills → "On Account" ref (advance)
```

## 6. Sales return / credit note
```
With goods:  Dr Sales (base part) / Dr Transport Income (if refunded) / Dr Output tax
             Cr Customer
             Dr Finished Goods Stock / Cr COGS at the ORIGINAL invoice cost   [EXISTS-compatible]
Rate cut:    Dr Sales (or "Sales Discount") / Dr Output tax / Cr Customer
Allocation:  against the invoice ref
```

## 7. Blasting (Bita) — formulas unchanged [EXISTS]
```
Dr  Raw Stone Stock                       total cost
  Cr Blasting Consumables Inventory       consumables at weighted avg
  Cr Drilling Charges                     drilling   ─┐ R1: see 08 —
  Cr Blasting Labour                      labour     ─┘ checked or accrued
Cost centre: QUARRY division (+ site, if configured)
```

## 8. Crushing / washing — formulas unchanged [EXISTS]
```
Dr  Output stock ledger(s)        total cost split by qty
  Cr Input stock ledger           input value
  Cr Direct expense ledgers       direct costs (R1 rule)
Wastage: no line (absorbed) [EXISTS]; optional abnormal loss → 08
```

## 9. Production expenses (drilling, labour, power) — two allowed patterns [CONFIRM F5]
```
Pattern A (expense first, then absorb — current):
  Payment:  Dr Drilling Charges / Cr Cash
  Batch:    Cr Drilling Charges (absorbed)            + NEW check: absorbed ≤ booked in period
Pattern B (accrue at batch, settle later):
  Batch:    Cr Production Expenses Payable (liability) instead of the expense ledger
  Payment:  Dr Production Expenses Payable / Cr Cash
```

## 10. Vehicle / machine / labour expenses
```
Dr  Vehicle Running – KL07AB1234   (VEHICLE div, cost centre = that vehicle)   3,500
  Cr Cash                                                                      3,500
Machine spare: Dr Machinery Maintenance – Primary Crusher (PLANT, cost centre) / Cr Supplier or Cash
Salary:        Dr Salaries (div of employee) / Cr <Employee> – Staff A/c ; payment Dr Staff A/c / Cr Cash
```

## 11. Cash ↔ bank (contra) [EXISTS]
```
Deposit:  Dr Bank / Cr Cash      Withdrawal: Dr Cash / Cr Bank
Bank → bank transfer: Dr Bank B / Cr Bank A (both bank ledgers)
```

## 12. Stock adjustment (physical count) [NEW]
```
Shortage:  Dr Stock Shortage / Loss (INDIRECT_EXPENSE) / Cr Stock ledger   at weighted average
Excess:    Dr Stock ledger / Cr Stock Excess (INCOME)  at weighted average (or entered rate [CONFIRM])
Movement types ADJUSTMENT_IN / ADJUSTMENT_OUT; reason mandatory; approval permission
```

## 13. Stock transfer [NEW, CONFIRM need]
- Between locations of one company (if locations are introduced): movement only, no ledger change unless locations have separate stock ledgers.
- Between companies (Bita dust → Kohinoor): a **sales invoice in Bita + purchase invoice in Kohinoor**, linked by `interCompanyRef`; never a single cross-company voucher.

## 14. Year-end close [NEW]
```
Closing voucher (type YEAR_CLOSE, last day of FY):
  Dr every income ledger (its FY balance) / Cr every expense ledger (its FY balance)
  difference → Cr (profit) or Dr (loss) "Profit & Loss A/c" (EQUITY, reserves)
P&L reports exclude YEAR_CLOSE; BS includes it. Next FY openings = balances before FY start (computed).
```

## 15. Cancellation (all document types) [EXISTS + extended]
- Voucher → CANCELLED; stock restored (newest-first rule); **bill allocations released; bill refs voided; tax lines excluded**; audit row; refused inside a locked period.
