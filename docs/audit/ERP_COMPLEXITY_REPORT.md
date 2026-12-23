# ERP Complexity Report

Scores: 1 = trivial for a non-accountant, 10 = needs training. Based on the actual screens and the UI test walkthrough (58 checks).

## 1. Module table

| Module | Current functionality | Complexity | Problems found | Recommended improvements |
|---|---|:-:|---|---|
| Login / users | Password login; dev user picker; roles; company pinning | 2 | Dev picker must stay off on server (it is: `NODE_ENV=production`) | Force password change on first login |
| Dashboard | Sales, cash/bank, to-collect, production cost breakdown | 3 | Dense for operators (they see production only — correct) | Quick-action tiles (F8/F9/F5/F6/Alt+F7) |
| Ledgers | CRUD, opening, nature + group | 5 | Nature vs group is accounting language; no sub-groups | Hide group when nature decides it (already auto); add plain-language hints |
| Parties / Bank | Balances, statements | 2 | Same data as Ledgers in a second place | Keep (client asked for original design); link both ways |
| Employees / Vehicles / Machineries | Own ledger, Pay / Spend, trips | 3 | Salary booking needs a Journal (two steps) | One-click "Book this month's salary" |
| Items / Products | Two screens over the same table | 4 | Duplication: "Products & Stock Items" and "Products (rate & units)" | Merge into one screen with tabs, or rename clearly |
| Purchase (F9) | Party, lines, Load/CFT | 3 | No supplier-bill duplicate warning | Warn on same supplier + bill no. |
| Sales invoice (F8) | Base + transport, print | 4 | "Split transport" concept must be explained once | Keep; add per-customer default transport rate [CONFIRM] |
| Production | 3 batch types with live preview | 6 | Many fields on blasting; plant split typed every time | Save standard crusher split as default once known |
| Payment / Receipt / Journal / Contra | Dr/Cr grid, auto-balance | 6 | Dr/Cr wording for non-accountants | "Simple mode": Paid to / From / Amount (generates the same voucher) |
| Day Book / Activities / registers | Lists, cancel | 2 | Three lists overlap (Day Book, Activities, Sale/Purchase Bill) | Keep; Day Book = one day, Activities = audit, registers = per type |
| Reports | TB, BS, P&L, Division P&L, Expense, Yield, Stock, Ledger, classic reports | 5 | Inc-expenses ≈ P&L, Accounts ≈ TB (duplicates by design) | Label classic ones "simple view" |
| Settings | Defaults, shortcuts, password | 3 | Shortcut rebinding stored per browser only | Store per user on the server |

## 2. Clicks for common tasks (measured on the current UI)

| Task | Keys / clicks | Comment |
|---|---|---|
| Purchase 6 loads of Quarry Dust | F9 → supplier ↵ → item ↵ → Unit=Load → qty ↵ rate → Ctrl+A | ~8 actions, good |
| Sales invoice 1 line | F8 → customer ↵ → vehicle → item ↵ qty ↵ rate ↵ transport → Ctrl+A → Ctrl+P | ~10, good |
| Washing batch | Alt+F7 → qty → (costs) → Ctrl+A | 3–6, very good |
| Pay diesel for a vehicle | Vehicles → Spend → amount → cash ledger → Ctrl+A | 5, good |
| Fix a wrong bill | Sale Bill → open → Cancel → reason → re-enter | 6+, acceptable (audit-safe) |
| Month-end check | Alt+Y, Alt+S, Alt+T, Alt+O, Alt+B | 5 keys |

## 3. Data-entry problems

1. **Free-text vehicle no.** on invoices — trips per vehicle break on typos. Pick from Vehicles master instead (keep free text as fallback).
2. **No duplicate guard** on supplier bill numbers.
3. **No cash-negative warning.**
4. **Cancel-newest-first rule** for stock vouchers can surprise users; the error message names the blocking voucher (good).
5. **Opening balances** must be entered on two screens (ledgers, item opening stock) — needs a guided "first-day setup" checklist.

## 4. Consistency and performance

- All posting is in one DB transaction with row locks and a retry on deadlock [FACT `PostingService.run`].
- Reports read `voucher_entries` with indexes on (company, ledger, date) and (company, division, date) [FACT]. Fine for years of data at this size; no caching needed now.
- Lists cap at 500 rows (registers, activities) [FACT] — will need paging after a few years.

## 5. Things that look complicated but must stay

- Wastage absorption in cost (client's explicit rule).
- Base + transport split (needed for Vehicle division profit while showing one rate).
- Cancel instead of edit (audit requirement in the spec).
- Division tagging (Division P&L was asked in the meeting).
