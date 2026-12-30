# 05 · Company / Accountant Requirements Questionnaire

For: Bita & Kohinoor management and their accountant (including the Abu Dhabi accountant).
Please answer for **each company separately** where the answer differs.

## A. GST and tax

| # | Question | Why it matters |
|---|---|---|
| A1 | Is each company GST-registered? GSTIN? | Decides whether invoices must show tax at all |
| A2 | Which products are taxed and at what rate (M-Sand, metal, dust, clay sand, transport)? HSN codes? | Tax per line and invoice layout |
| A3 | Do you sell to other states (IGST) or only Kerala (CGST + SGST)? | Tax split logic |
| A4 | Is transport billed as part of the goods (one rate) or as a separate service for GST? | The current invoice hides transport inside the rate; GST may require it shown separately |
| A5 | Do you claim input GST on purchases (dust, explosives, diesel, spares)? | Input tax ledgers and purchase entry |
| A6 | Any TDS deducted on transport / contractor payments? | Extra deduction lines in payments |
| A7 | Who files returns (GSTR-1, 3B) and which reports do they need from the software? | Report formats |

## B. Financial year, numbering, formats

| # | Question | Why |
|---|---|---|
| B1 | Financial year: April–March? | FY table, closing, reports |
| B2 | Should bill / voucher numbers restart each year (e.g. INV/26-27/0001)? | Numbering design |
| B3 | Required invoice layout: logo, address, bank details, signature, terms, copies (original / duplicate)? | Print format |
| B4 | Is there an existing invoice / receipt book series we must continue from? | Starting numbers |
| B5 | From which date will the software be the official books? | Opening balances date |

## C. Credit and payments

| # | Question | Why |
|---|---|---|
| C1 | Customer credit period (days)? Same for all or per customer? | Due dates and ageing |
| C2 | Supplier credit period? | Payables ageing |
| C3 | Do customers pay against specific bills, or "on account" in lump sums? | Whether bill-wise tracking is worth building |
| C4 | Are partial payments common? | Bill-wise allocation design |
| C5 | Credit limit per customer — should the software warn / block billing above it? | Sales validation |
| C6 | Do you receive / issue cheques or PDCs? Need cheque tracking? | Cheque fields, bank reconciliation |
| C7 | Do you reconcile with bank statements monthly? Which banks? | BRS feature |

## D. Cash handling

| # | Question | Why |
|---|---|---|
| D1 | One cash box per company or several (site cash, office cash)? | Multiple cash ledgers |
| D2 | Should the software block a payment if cash would go negative, or only warn? | Validation policy |
| D3 | Who is allowed to record cash payments? Any amount limit needing approval? | Permissions / approval |

## E. Branches and divisions

| # | Question | Why |
|---|---|---|
| E1 | Are Quarry / Plant / Vehicle / Sales / Admin the right divisions? Any more (e.g. second quarry site)? | Division list |
| E2 | Do you need a separate profit report per vehicle / per machine? | Cost-centre depth |
| E3 | Do Bita and Kohinoor trade with each other (Bita sells dust to Kohinoor)? | Inter-company entries |

## F. Production costing and wastage

| # | Question | Why |
|---|---|---|
| F1 | Wastage cost: keep absorbing it into the product cost (current) or show it as a loss in P&L? | Accounting treatment |
| F2 | Is 25 % normal wastage? Should excess above normal be shown as "abnormal loss"? | Hybrid treatment |
| F3 | Is wasted clay / slurry sold or dumped? If sold, at what value? | By-product accounting |
| F4 | Bita crusher: standard output split (20mm / 12mm / 6mm / M-Sand / dust) and wastage %? | Defaults |
| F5 | Drilling, blasting labour, crusher power — are these paid per batch, per day or per month? | How production cost should be booked (risk R1) |
| F6 | Should explosives used be checked against a legal explosives register? | Possible register report |
| F7 | Physical stock counts — how often? Who approves differences? | Stock adjustment feature |

## G. Reports

| # | Question | Why |
|---|---|---|
| G1 | Which reports does the owner want daily / weekly / monthly? | Dashboard / report priorities |
| G2 | What exact format does the Abu Dhabi accountant need? Please share one sample. | Custom report |
| G3 | Do you need cash-flow statement, comparative year reports, budget vs actual? | Optional features |
| G4 | Export format needed: PDF, Excel, Tally import? | Export design |

## H. People and permissions

| # | Question | Why |
|---|---|---|
| H1 | List of users and what each may do (enter, view reports, cancel, change rates) | Role setup |
| H2 | Should operators see production cost? | Currently they do not |
| H3 | Who may cancel vouchers? Need a second approval? | Cancel permission |
| H4 | Should edits of opening balances / rates be allowed after go-live? | Audit and locking |

## I. Existing software

| # | Question | Why |
|---|---|---|
| I1 | Are you using Tally or any other accounting software now? Which version? | Migration / parallel run |
| I2 | Will QuarryDex replace it, or must data be exported to it? | Export / sync need |
| I3 | Can you share last year's Trial Balance / closing balances? | Opening balances |
