# 07 · GST and Tax Architecture

**Status: design only. Nothing here may be built until the company and its tax consultant confirm the facts in §1.** Rates below are placeholders, not advice.

## 1. Facts to confirm first [CONFIRM]

| # | Question | Design impact |
|---|---|---|
| G1 | Are Bita and Kohinoor GST-registered (regular / composition)? | Composition = no tax collected, no ITC → only turnover reports |
| G2 | HSN and rate per product (M-Sand, metal sizes, dust, clay sand) | `tax_rates`, item mapping |
| G3 | Transport: part of the goods price (composite supply) or separate service? Who is the transporter (own vehicles / GTA)? | Whether transport income is taxed at the goods rate, separately, or under RCM |
| G4 | Interstate sales? | IGST path |
| G5 | Input credit on explosives, diesel (diesel is outside GST), spares, power? | Which purchases carry ITC |
| G6 | Any reverse-charge purchases (GTA, legal, security)? | RCM liability + ITC entries |
| G7 | Mineral royalty / seigniorage paid to government — taxable under RCM? | Separate tax treatment [CONFIRM with consultant] |
| G8 | E-invoicing / e-way bill thresholds applicable? | Integration need (out of scope until confirmed) |

## 2. Model

- Company: `gstEnabled`, `stateCode`, GSTIN (existing `taxNumber`).
- Party ledger: `gstin`, `stateCode` (unregistered = null).
- Item: `hsnSac`, `taxRateId`; transport line uses its own tax rate if G3 says separate.
- `tax_rates`: name, rate %, HSN/SAC.
- System tax ledgers (seeded when GST is enabled): Output CGST, Output SGST, Output IGST, Input CGST, Input SGST, Input IGST, (RCM Payable, RCM Input if G6).
- `voucher_tax_lines` keep taxable value, type, rate, amount, direction, place of supply, party GSTIN per voucher line — the source of all GST reports.

## 3. Calculation (engine function, pure, unit-tested) [NEW `engine/tax.ts`]

```
intra-state (company.stateCode == placeOfSupply):  CGST = SGST = taxable × rate / 2
inter-state:                                       IGST = taxable × rate
rounding: per line to 2 dp; invoice round-off line to "Round Off" ledger if needed [CONFIRM]
```
Taxable value of a sales line = base amount (+ transport amount when G3 = composite supply).

## 4. Postings

| Event | Entries |
|---|---|
| Sale | Cr Output CGST/SGST or IGST |
| Purchase with ITC | Dr Input CGST/SGST or IGST |
| Purchase without ITC (blocked credit) | Tax added to the item / expense cost |
| Credit note | Dr Output tax (reverse) |
| Debit note | Cr Input tax (reverse) |
| Monthly set-off (journal) | Dr Output tax / Cr Input tax / Cr GST Payable (cash) |
| GST payment | Dr GST Payable / Cr Bank |

## 5. Reports

GSTR-1 summary (B2B invoice-wise, B2C summary, HSN summary, credit notes), GSTR-3B (outward, ITC, net payable), ITC register, tax ledger reconciliation (Σ tax lines = tax ledger balance).

## 6. Stock valuation interaction

Recoverable input tax never enters stock value; non-recoverable tax does. Weighted-average rules are otherwise unchanged.

## 7. Rollout

Feature flag per company; enable from the first day of a month; invoices before that date stay tax-free and untouched.
