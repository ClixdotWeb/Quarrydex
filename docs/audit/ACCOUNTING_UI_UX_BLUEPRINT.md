# Accounting UI/UX Blueprint

Rule: keep the current screens (the client asked for the original design to stay). Add, don't redesign.

## 1. Dashboard — add a Quick Action strip

```
[ F8 New Sale ] [ F9 Purchase ] [ F6 Money In ] [ F5 Money Out ] [ Alt+F7 Production ] [ Alt+D Day Book ]
```
Each tile shows its key. Operators see only Production tiles.

## 2. "Simple mode" for Payment and Receipt

For daily users who do not think in Dr/Cr:

```
Money Out (F5)                         Money In (F6)
Paid to   [ Vehicle Running – KL07.. ] Received from [ Rajan Constructions ]
From      [ Cash ▾ ]                   Into          [ Cash ▾ ]
Amount    [ 3,500 ]                    Amount        [ 25,000 ]
For       [ Diesel ]                   Against bill  [ INV-000123 ▾ ]  (after bill-wise)
                         [ Save  Ctrl+A ]
```
Generates exactly the same voucher as today. A toggle "Show Dr/Cr" opens the current grid for accountants.

## 3. Party statement (customer / supplier)

From Parties → Statement: opening, each bill and payment, running balance, **pending bills with age** (after bill-wise), Print / CSV / share as PDF.

## 4. Outstanding screens (new, after bill-wise)

- Receivables: customer, total due, 0–30 / 31–60 / 61–90 / 90+.
- Payables: same for suppliers.
- Click → party statement.

## 5. Credit / Debit note (new)

Opened from an invoice ("Return / Adjust") with the invoice lines pre-filled; user edits qty or amount.

## 6. Period lock and year close (new, Settings → Financial Year)

```
FY 2026-27   01-04-2026 → 31-03-2027   OPEN     Locked up to: [ 30-11-2026 ]  [Save]
                                                [ Close year … ]
```
Locked dates show a clear message on any entry screen.

## 7. Contextual help

- One-line help under each page title already exists — extend to every classic screen (done for Members/Reports).
- `?` key opens shortcut help.
- Empty states tell the next step ("No parties yet. Add a customer with ADD PARTY").

## 8. Warnings (non-blocking)

| Where | Warning |
|---|---|
| Payment / Contra | "Cash will go to −₹2,300 after this." |
| Purchase | "Bill no. 457 from this supplier already entered on 12-12-2026 (PUR-000045)." |
| Sales | "Vehicle KL07AB1234 is not in Vehicles — trips will not count." |

## 9. Accessibility

Every shortcut has a visible button; tables work with mouse and touch; dialogs close with Esc and a button; colours meet contrast in light and dark mode (existing theme).
