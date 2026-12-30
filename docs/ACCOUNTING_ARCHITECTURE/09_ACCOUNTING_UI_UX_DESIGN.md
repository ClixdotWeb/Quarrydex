# 09 · Accounting UI/UX Design

Keep every existing screen and its look (client requirement). Add two **modes** over the same data and APIs: **Simple** (staff) and **Accountant** (Dr/Cr detail).

## 1. Global

- Header: company switcher [EXISTS] + **FY selector** [NEW] (reports default to the current FY; entry screens always use the date's FY).
- Command palette Ctrl+K [EXISTS] lists every screen and action; add recent parties / bills search.
- Dashboard Quick Action strip: F8 Sale · F9 Purchase · F6 Money In · F5 Money Out · Alt+F7 Production · Alt+D Day Book.

## 2. Entry screens

| Screen | Simple mode | Accountant mode |
|---|---|---|
| Sales invoice (F8) [EXISTS] | Customer, vehicle (picker from Vehicles), items, rate, transport; tax shown automatically when GST is on | + internal cost, tax lines, ledger postings preview |
| Purchase (F9) [EXISTS] | Supplier, bill no./date, items (CFT/Load), tax | + postings preview, duplicate-bill warning detail |
| Money In (F6) [NEW simple] | Received from · Into (cash/bank) · Amount · Against bills (tick list, auto-fill oldest first) | Existing Dr/Cr grid with allocation column |
| Money Out (F5) [NEW simple] | Paid to · From · Amount · For / against bills · cheque no. | Existing grid |
| Credit note / Debit note [NEW] | Opened from an invoice: "Return / Adjust" → choose lines, qty or amount | Postings preview |
| Stock adjustment [NEW] | Item, counted qty → system shows difference and value; reason | Postings preview |
| Production [EXISTS] | Unchanged; banner if ABSORB mode would exceed booked cost | — |
| Journal / Contra [EXISTS] | Accountant only | Unchanged |

Postings preview = read-only table "This will post: Dr … / Cr …" before saving (built from the same request; no separate logic).

## 3. Lists and reports

- Party statement: opening, bills, receipts, running balance, **open bills with age**; Print / CSV / PDF.
- Outstanding: receivables / payables, ageing buckets, totals, click to party.
- Bank reconciliation: unreconciled lines of a bank ledger, tick + bank date, balance per books vs per bank.
- Registers: Sales, Purchase [EXISTS], Journal, Credit/Debit notes, Stock adjustments [NEW].
- GST: GSTR-1 / 3B / ITC summaries (when enabled).
- FY: Settings → Financial Year (create, lock up to date, close-year wizard with preview).

## 4. Warnings and errors (wording)

| Case | Message |
|---|---|
| Negative cash (WARN) | "Cash will be −₹2,300 after this. Save anyway?" |
| Duplicate bill | "Bill 457 from Sharma Traders is already entered (PUR-000045, 12-12-2026)." |
| Locked period | "Entries up to 30-11-2026 are locked. Ask the admin to unlock or use a later date." |
| Over-allocation | "INV-000123 has only ₹11,500 pending." |
| R1 absorb warning | "Drilling Charges: ₹8,000 used in batches this year but only ₹5,000 booked. Book the bill or check the batch." |

## 5. Accessibility & devices

Every shortcut has a button; tables scroll on small screens; touch-friendly pickers; dark/light themes [EXISTS].
