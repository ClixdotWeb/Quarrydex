# Database Documentation

PostgreSQL, accessed through Prisma (`backend/prisma/schema.prisma`).

**Conventions:**

- Primary keys are UUIDs.
- Every business row carries `companyId`, and every query filters by it.
- Money is `Decimal(14,2)`, quantity `Decimal(14,3)`, rate `Decimal(14,4)`. Business dates are `@db.Date` (no time). `createdAt` is a timestamp.
- Deleting a `Company` cascades to almost everything. No API deletes a company.
- There are no database triggers or Prisma middleware. All rules live in the services.

## 1. ER diagram (ERP tables)

```mermaid
erDiagram
  companies ||--o{ divisions : has
  companies ||--o{ users : has
  companies ||--o{ ledgers : has
  companies ||--o{ items : has
  companies ||--o{ vouchers : has
  companies ||--o{ financial_years : has
  companies ||--o{ ledger_groups : has
  companies ||--o{ cost_centres : has
  companies ||--o{ erp_members : has
  companies ||--o{ number_sequences : has
  companies ||--o{ audit_logs : has
  ledger_groups ||--o{ ledger_groups : parent
  ledger_groups ||--o{ ledgers : groups
  ledgers ||--o{ items : "stockLedger"
  ledgers ||--o| erp_members : "member ledger"
  erp_members ||--o| cost_centres : "vehicle/machine"
  vouchers ||--|{ voucher_entries : lines
  ledgers ||--o{ voucher_entries : posted
  divisions ||--o{ voucher_entries : tags
  cost_centres ||--o{ voucher_entries : tags
  financial_years ||--o{ vouchers : contains
  vouchers ||--o{ item_movements : moves
  items ||--o{ item_movements : history
  vouchers ||--o| production_batches : "1:1"
  production_batches ||--|{ production_batch_inputs : in
  production_batches ||--|{ production_batch_outputs : out
  production_batches ||--o{ production_batch_costs : direct
  vouchers ||--o| sales_invoices : "1:1"
  sales_invoices ||--|{ sales_invoice_items : lines
  vouchers ||--o| return_notes : "1:1"
  return_notes ||--o{ return_note_items : lines
  vouchers ||--o{ voucher_tax_lines : gst
  ledgers ||--o{ bill_refs : bills
  vouchers ||--o{ bill_refs : raises
  bill_refs ||--o{ bill_allocations : settled_by
  vouchers ||--o{ bill_allocations : settles
  users ||--o{ vouchers : created
  users ||--o{ audit_logs : did
```

## 2. Tables in use

### Organisation and security

| Table (model) | Purpose | Important fields | Constraints |
|---|---|---|---|
| `companies` (`Company`) | Bita and Kohinoor | `code` (BITA/KOHINOOR), `businessType` (null = not an ERP company), `productionDefaults` JSON, `accountingSettings` JSON, `lockedUpTo` date, `taxNumber`, `state` | `code` unique |
| `divisions` (`Division`) | QUARRY / PLANT / VEHICLE / SALES / ADMIN per company | `code`, `name` | `[companyId, code]` unique |
| `users` (`User`) | Logins | `username` (globally unique), `email` (unique), `passwordHash` (bcrypt), `roleType` (enum of 10, of which the ERP uses 4), `permissions` text[] (extra grants), `isActive`, `lastLoginAt` | `refreshTokenHash` and `branchId` are unused |
| `audit_logs` (`AuditLog`) | Who did what | `action` (CREATE/UPDATE/CANCEL/LOCK/CLOSE/REOPEN), `module` (VOUCHER, LEDGER, ITEM, MEMBER, USERS, SETTINGS, FINANCIAL_YEAR, BANK_RECO, COST_CENTRE, LEDGER_GROUP), `recordId`, `oldValue` / `newValue` as JSON text | Indexed by company, module, action, createdAt |
| `number_sequences` (`NumberSequence`) | Running numbers | `type` (V_PAYMENT, SALES_INVOICE, BATCH_WASHING, …), `prefix`, `nextNumber`, `padLength` 6 | `[companyId, type]` unique |

### Chart of accounts

| Table | Purpose | Important fields | Constraints |
|---|---|---|---|
| `ledgers` (`Ledger`) | Accounts | `group` (primary: ASSET, LIABILITY, EQUITY, INCOME, DIRECT_EXPENSE, INDIRECT_EXPENSE); `nature` (GENERAL, CASH, BANK, CUSTOMER, SUPPLIER, STOCK); `systemKey` (CASH, SALES, COGS, FG_STOCK, OUTPUT_CGST…); `defaultDivision`; `openingBalance` (signed, Dr +); `groupId`; party fields (`gstin`, `stateCode`, `address`, `phone`, `creditDays`, `billWise`); bank fields (`bankName`, `bankAccountNo`, `ifsc`); `isActive` | `[companyId, name]` and `[companyId, systemKey]` unique |
| `ledger_groups` (`LedgerGroupNode`) | Tally-style tree (19 system nodes + custom) | `primary` (must match the ledger's group), `parentId`, `systemKey`, `isSystem` | `[companyId, name]`, `[companyId, systemKey]` unique |
| `cost_centres` (`CostCentre`) | Vehicle, machine, site, other | `kind`, `memberId` (1:1 with `erp_members`), `isActive` | `[companyId, name]` unique |
| `erp_members` (`ErpMember`) | Employees, vehicles, machines | `kind`, `name`, `code` (vehicle registration number), `type`, `division`, `ledgerId` (1:1) | `[companyId, kind, name]` unique |

### Stock and production

| Table | Purpose | Important fields |
|---|---|---|
| `items` (`Item`) | Stock items | `category` (RAW_MATERIAL, CONSUMABLE, FINISHED_GOOD), `unit`, `stockLedgerId`, `currentStock`, `stockValue`, `avgCost`, `saleRate`, `altUnit` / `altFactor` (e.g. Load = 100 CFT), `hsnCode`, `gstRate`. Unique `[companyId, code]` and `[companyId, name]` |
| `item_movements` (`ItemMovement`) | Stock history; rows are never deleted | `seq` (global autoincrement, used for the "later entry" check), `type` (OPENING, PURCHASE, PRODUCTION_IN/OUT, SALE, SALES_RETURN, PURCHASE_RETURN, ADJUSTMENT_IN/OUT), `qtyIn` / `qtyOut`, `value`, `rate`, balances after the move, `voucherId`, `batchId` |
| `production_batches` (`ProductionBatch`) | One per batch | `batchType`, `batchNumber` (WSH-/PLT-/BLS-), `inputQty`, `wastagePct` / `wastageQty`, `holesDrilled`, `yieldRatioPct`, `estimatedOutputQty`, `outputQty`, `inputCost`, `directCost`, `totalCost`, `unitCost`, `voucherId` (unique) |
| `production_batch_inputs` / `_outputs` / `_costs` | Batch detail | inputs: qty, unitCost, value. outputs: splitPct, qty, allocatedUnitCost, value. costs: ledgerId, amount |

### Vouchers and documents

| Table | Purpose | Important fields | Constraints |
|---|---|---|---|
| `vouchers` (`Voucher`) | Header of every accounting event | `voucherType` (11 types), `voucherNumber`, `date`, `status` (POSTED/CANCELLED), cancel fields, `totalAmount` (display amount), `idempotencyKey` + `requestHash`, `financialYearId`, `instrumentNo` / `instrumentDate`, `referenceNo`, `narration` | `[companyId, voucherType, voucherNumber]` and `[companyId, idempotencyKey]` unique |
| `voucher_entries` (`VoucherEntry`) | Dr/Cr lines | `ledgerId`, `debitAmount`, `creditAmount`, `divisionId`, `costCentreId`, `bankDate`, `lineNo`; copies of `companyId` and `date` for fast reports | Indexes `[companyId, ledgerId, date]`, `[companyId, divisionId, date]`, `[companyId, costCentreId]` |
| `sales_invoices` + `sales_invoice_items` | The customer document behind a SALES voucher | `invoiceNumber` (INV-), `customerLedgerId`, `vehicleNo`, `totalAmount`, `taxAmount`. Items: `baseRate`, `transportRate`, `billedRate`, `lineTotal`, `costValue` (COGS), `taxRate`, `taxAmount` | `[companyId, invoiceNumber]` unique |
| `return_notes` + `return_note_items` | Credit and debit notes | `kind` (CREDIT/DEBIT), `noteNumber` (= voucher number), `withGoods`, `reason`, taxable/tax/total. Items: qty, rate, amount, `costValue`, tax | `[companyId, kind, noteNumber]` unique |
| `voucher_tax_lines` (`VoucherTaxLine`) | GST per line | `kind` (CGST/SGST/IGST), `direction` (OUTPUT/INPUT), `rate` (the half rate for CGST/SGST), `taxable`, `amount`, `sign` (−1 for returns), `hsnCode` | — |
| `bill_refs` (`BillRef`) | Open bills | `refType` (OPENING/NEW_REF), `refNo`, `date`, `dueDate` (date + creditDays), `side` (DR receivable / CR payable), `amount`, `voucherId` (null for OPENING) | — |
| `bill_allocations` (`BillAllocation`) | Settlements | `billRefId`, `voucherId` (the settling voucher), `ledgerId`, `amount`, `date` | Only allocations on POSTED vouchers count |
| `financial_years` (`FinancialYear`) | Years | `startDate`, `endDate`, `status` OPEN/CLOSED, `closedAt`, `closedById`, `closeVoucherId` | `[companyId, name]` unique |

## 3. Derived values: nothing stores report totals

| Value | Calculated as |
|---|---|
| Ledger balance | `openingBalance + Σ(debit − credit)` over the entries of POSTED vouchers (`ReportsService.ledgerBalances`) |
| Item stock | Kept live on `items` and rebuilt by the reports from `item_movements` of POSTED vouchers or openings |
| Bill outstanding | `amount − Σ allocations` on POSTED vouchers |
| Profit in the Balance Sheet | Income − expenses over all time, so a year close nets to zero |

## 4. Create / update / delete behaviour

- **Vouchers are never updated or deleted** except for the status change on cancel and `bankDate` on reconciliation. To correct one, you cancel it and enter it again.
- Master rows (ledgers, items, members, users, cost centres) are updated, and are deactivated with `isActive` rather than deleted.
- `bill_refs`: the OPENING bill is updated or deleted by `syncOpening` when an opening balance changes (refused if already settled).
- `financial_years.status` toggles on close and reopen. Reopening cancels the YEAR_CLOSE voucher.

## 5. Migrations

| Migration | What it does |
|---|---|
| `20261219045416_init_with_erp` | The whole first schema: legacy tables plus the ERP core |
| `20261219050955_voucher_cancellation` | Cancel columns on vouchers |
| `20261219051500_item_movement_seq` | `seq` SERIAL + unique index |
| `20261219070000_ledger_default_division` | `ledgers.defaultDivision`, backfill, re-tag existing entries |
| `20261222090000_members_and_item_units` | `erp_members`, `saleRate`, `altUnit` / `altFactor` |
| `20261222120000_quarry_dust_name` | Renames item PODI → QUARRY_DUST and updates the JSON defaults |
| `20261224090000_accounting_system` | **Additive only**: 8 tables, nullable columns, enum values, and `billWise=true` for customers and suppliers. `down.sql` is a manual rollback; it cannot drop the enum values |

## 6. Legacy tables (in the schema, unused by code)

There are 33 models in `schema.prisma` (lines 180–1012) that come from the first QuarryDex demo, for example `customers`, `sales`, `weighbridge_tickets`, `dispatches`, `expenses`, `settings`. No service reads or writes them, so they create empty tables. `Company` and `User` still have relation fields pointing at them. Removing them needs a migration and a decision; this guide only records the fact.

Next: [BUSINESS_WORKFLOWS.md](BUSINESS_WORKFLOWS.md).
