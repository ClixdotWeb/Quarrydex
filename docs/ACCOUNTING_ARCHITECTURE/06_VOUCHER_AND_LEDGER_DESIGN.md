# 06 · Voucher and Ledger Design

## 1. The single posting contract

```ts
interface PostingRequest {
  companyId: string;
  documentType: 'SALES_INVOICE' | 'PURCHASE_INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'RECEIPT' | 'PAYMENT'
              | 'JOURNAL' | 'CONTRA' | 'PRODUCTION' | 'STOCK_ADJUSTMENT' | 'STOCK_TRANSFER' | 'YEAR_CLOSE';
  voucherType: VoucherType;            // existing enum + CREDIT_NOTE, DEBIT_NOTE, STOCK_ADJUSTMENT, YEAR_CLOSE
  date: Date;
  divisionId: string;
  referenceNo?: string;
  narration?: string;
  createdById: string;
  idempotencyKey?: string;
  entries: Array<{ ledgerId; debit?; credit?; divisionId?; costCentreId?; instrument? }>;
  stockMoves?: Array<{ itemId; direction: 'in'|'out'; qty; value?; type: ItemMovementType }>; // via StockBook
  billRefs?: Array<{ ledgerId; refNo; side; amount; dueDate?; kind }>;                       // created
  allocations?: Array<{ ledgerId; billRefId?|newRefNo?|onAccount?; amount }>;               // settled
  taxLines?: Array<VoucherTaxLineInput>;
  allowStockLedgers?: boolean;          // existing flag
  warnings?: { confirm: boolean };
}
```

`PostingService.post()` order of work (one transaction):
1. Idempotency lookup → return existing voucher.
2. FY resolve (date → OPEN FY) and lock check.
3. Ledgers exist, active, same company [EXISTS]; stock-ledger rule [EXISTS].
4. `validateEntries` balance [EXISTS]; tax lines sum to tax-ledger entries; allocations ≤ open amounts (bill rows locked `FOR UPDATE`).
5. Policy warnings (negative cash, duplicate bill) → 400 with warnings unless confirmed.
6. Number (per type, optionally per FY) [EXISTS].
7. Write voucher, entries, stock moves (StockBook), bill refs, allocations, tax lines, audit row.

Today's `postVoucher(tx, args)` becomes a thin wrapper of `post()` so all existing callers keep working unchanged.

## 2. Voucher types

| Type | Created from | Key rules |
|---|---|---|
| SALES | Sales invoice | Customer/cash/bank; COGS; optional tax; bill ref for bill-wise customers |
| PURCHASE | Purchase invoice | Supplier/cash/bank; optional tax; bill ref |
| CREDIT_NOTE [NEW] | Sales return / rate cut | Against an invoice ref (or on account); stock back at original cost |
| DEBIT_NOTE [NEW] | Purchase return / short supply | Against a bill ref |
| RECEIPT | Money in | Dr cash/bank; allocations on customer lines |
| PAYMENT | Money out | Cr cash/bank; allocations on supplier lines; bank charges line allowed |
| CONTRA | Cash ↔ bank | Only cash/bank |
| JOURNAL | Adjustments, salary, commission, accruals | No stock ledgers; allocations allowed |
| PRODUCTION | Blasting / processing | Existing |
| STOCK_ADJUSTMENT [NEW] | Physical count | Stock ledger vs Shortage/Excess ledger; reason |
| YEAR_CLOSE [NEW] | FY close | System only; excluded from P&L |

## 3. Ledger groups (seeded tree, editable below the primaries)

```
ASSET
 ├ Fixed Assets (Machinery, Vehicles, Land & Buildings)          [NEW group]
 ├ Current Assets
 │  ├ Cash-in-Hand            ← nature CASH
 │  ├ Bank Accounts           ← nature BANK
 │  ├ Sundry Debtors          ← nature CUSTOMER
 │  ├ Stock-in-Hand           ← nature STOCK
 │  ├ Deposits / Advances
 │  └ Duties & Taxes (Input)  ← input GST
LIABILITY
 ├ Sundry Creditors           ← nature SUPPLIER
 ├ Staff Accounts             ← employees (existing auto ledgers)
 ├ Duties & Taxes (Output)    ← output GST, TDS payable
 ├ Provisions / Accrued Expenses (Production Expenses Payable)
 └ Loans (Liability)
EQUITY
 ├ Capital Account
 └ Reserves & Surplus (Profit & Loss A/c)
INCOME
 ├ Sales Accounts (Sales)
 ├ Direct Income (Transport Income)
 └ Indirect Income (Stock Excess, Discounts received)
DIRECT_EXPENSE
 ├ Cost of Goods Sold (system)
 ├ Quarry Direct (Drilling, Blasting Labour)
 └ Plant Direct (Crusher Labour, Power, Washing Labour, Power/Water)
INDIRECT_EXPENSE
 ├ Vehicle Expenses (Vehicle Running – each vehicle, Fuel, Batta)
 ├ Machinery Maintenance (each machine)
 ├ Administrative (Rent, Electricity, Salaries)
 └ Selling (Commission)
```

Existing seeded ledgers are mapped by `systemKey` / nature into these groups during migration (13). The `group` enum on ledgers stays and must equal the group's primary, so every existing report remains correct even before it is made group-aware.

## 4. Party ledger fields

Customer / supplier: bill-wise on/off, credit days, credit limit [CONFIRM], GSTIN, state, PAN, address, phone. Bank ledgers: account no., IFSC, branch.

## 5. Opening balances

- Ledger opening stays on the ledger (signed) [EXISTS] — but becomes **per financial year computed**: opening of FY n = closing of FY n-1; the stored `openingBalance` is the books-beginning balance only.
- Bill-wise ledgers: opening must be split into opening bill refs (sum must equal the opening balance) [NEW].
- Item opening stock unchanged [EXISTS].
