# Glossary

## Accounting terms

| Term | Meaning in QuarryDex |
|---|---|
| Voucher | One accounting event (`vouchers` row) with ≥2 Dr/Cr lines. Types: PURCHASE, SALES, PAYMENT, RECEIPT, JOURNAL, CONTRA, PRODUCTION, CREDIT_NOTE, DEBIT_NOTE, STOCK_ADJUSTMENT, YEAR_CLOSE |
| Ledger | An account. `group` = its primary class; `nature` = how the engine treats it |
| Primary group | ASSET, LIABILITY, EQUITY, INCOME, DIRECT_EXPENSE, INDIRECT_EXPENSE |
| Sub-group / ledger group | Tally-style node such as Sundry Debtors or Duties & Taxes (`ledger_groups`) |
| Nature | GENERAL, CASH, BANK, CUSTOMER, SUPPLIER, STOCK |
| System ledger / `systemKey` | A ledger the engine looks up by key, e.g. SALES, COGS, FG_STOCK, RESERVES, OUTPUT_CGST |
| Opening balance | Signed balance at the start of the books (Dr positive) |
| Trial Balance (TB) | List of every ledger's Dr/Cr. Total Dr must equal total Cr |
| COGS | Cost of Goods Sold. Stock value taken out when goods are sold |
| Contra | Moving money between cash and bank |
| Journal | Adjustment voucher (no cash/bank rule) |
| Bill-wise | Tracking each invoice or purchase bill separately for a party |
| Bill ref (DR / CR) | An open receivable (DR) or payable (CR) |
| Allocation | The part of a receipt, payment, journal or note that settles a bill |
| On Account | The part of a party's balance not tied to any open bill |
| Ageing | How overdue a bill is: 0-30 / 31-60 / 61-90 / 90+ days |
| Credit note | Sales return or allowance to a customer (reduces what they owe) |
| Debit note | Purchase return or claim on a supplier (reduces what we owe) |
| Purchase Rate Difference | Ledger for the gap between a debit note value and the stock value returned |
| Stock adjustment | Bringing book stock to the physically counted quantity |
| Cost centre | Vehicle, machine or site that income and expense lines are tagged to |
| Division | QUARRY, PLANT, VEHICLE, SALES, ADMIN; used for division P&L |
| Financial year (FY) | Accounting year (e.g. 2026-27). OPEN or CLOSED |
| Year close | YEAR_CLOSE voucher that zeroes income and expense into Reserves & Surplus |
| Period lock | `lockedUpTo`: no posting, cancelling or opening-balance changes on or before that date |
| Bank reconciliation | Matching book entries with the bank statement using bank dates |
| GST | Indian Goods and Services Tax |
| CGST / SGST / IGST | Central and state halves (sale inside the state) or integrated tax (sale between states) |
| Output tax / Input tax credit | GST collected on sales / GST paid on purchases that can be set off |
| GSTIN | 15-character GST registration number |
| HSN | Product code used in GST returns |
| B2B / B2C | Sales to GST-registered businesses / to consumers |
| Cash flow (direct method) | Cash in and out grouped by what was on the other side of the voucher |

## Quarry and production terms

| Term | Meaning |
|---|---|
| Blasting | Drilling holes and blasting rock; produces Raw Stone / Boulders (in Loads) |
| Holes drilled | Count of blast holes; drives estimated output |
| Yield ratio % | Estimated loads per 100 holes (default 90.9 → 55 holes ≈ 50 loads) |
| Consumables | Gel, detonator, wire used per blast (`CONSUMABLE` items) |
| Plant processing | Crushing raw stone into 20mm/12mm/6mm metal, M-Sand, P-Sand, dust |
| Washing | Kohinoor: washing quarry dust into M-Sand and Clay Sand |
| Quarry Dust | Kohinoor's raw material (formerly "Podi"), stocked in CFT, bought by the Load |
| Wastage % | Share of input lost in processing; its cost is absorbed into the output |
| Output split % | How the output divides between products (e.g. 70/30); must total 100 |
| Direct costs | Labour, power, drilling etc. absorbed into a batch |
| ABSORB / ACCRUE | Where batch direct costs are credited: the expense ledger itself (ABSORB) or Production Expenses Payable (ACCRUE) |
| Load / CFT | Units. 1 Load = 100 CFT by default for quarry dust (`altFactor`) |
| Bundled transport | The customer sees one rate (material + transport); internally split into Sales and Transport Income |
| Weighted average cost | Item value ÷ item quantity; every inward move updates it |
| Monthly average cost | Σ batch cost ÷ Σ output for the month (smooths daily variation) |

## Code terms

| Term | Meaning |
|---|---|
| `PostingService.postVoucher` | The single function that writes any voucher |
| `StockBook` | Per-transaction stock helper with row locks |
| `EngineError` | Business-rule error → HTTP 400 |
| `PeriodLockedError` | → HTTP 423 |
| `WarningsError` | → HTTP 409 with `errors.warnings`; resend with `confirmWarnings` |
| Idempotency-Key | Header that makes a create safe to retry |
| `ensure()` | Start-up setup per company (`AccountingService`) |
| `useData` / `erp.save` | Frontend read hook / safe write helper |
| `ACTIONS` | Frontend shortcut table (`lib/erp/hotkeys.ts`) |
| Classic pages | Original-design screens outside `/erp` |
| `companyVersion` | Counter that forces refetch after a company switch |
| Books Health | Report that checks the invariants |
