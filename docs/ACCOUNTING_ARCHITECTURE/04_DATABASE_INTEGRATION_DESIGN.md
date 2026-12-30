# 04 · Database Integration Design

All changes are **additive** (new tables, new nullable columns). No existing column changes type or meaning. Every new table carries `companyId` and is indexed by it.

## 1. New tables

```prisma
model FinancialYear {            // financial_years
  id, companyId, name            // "2026-27"
  startDate DateTime @db.Date
  endDate   DateTime @db.Date
  status    FyStatus             // OPEN | CLOSED
  lockedUntil DateTime? @db.Date // period lock inside an open year
  closingVoucherId String?
  @@unique([companyId, name])
}

model LedgerGroup {              // ledger_groups (Tally-style tree)
  id, companyId, name, parentId?
  primary LedgerGroupPrimary     // ASSET | LIABILITY | EQUITY | INCOME | DIRECT_EXPENSE | INDIRECT_EXPENSE (= existing enum)
  systemKey String?              // SUNDRY_DEBTORS, SUNDRY_CREDITORS, CASH_IN_HAND, BANK_ACCOUNTS,
                                 // DUTIES_TAXES, FIXED_ASSETS, LOANS_LIABILITY, STOCK_IN_HAND, ...
  sortOrder Int
}

model BillRef {                  // bill_refs — one per invoice / bill / opening bill / advance
  id, companyId, ledgerId, voucherId?, refNo, date, dueDate?
  side   BillSide               // RECEIVABLE | PAYABLE
  amount Decimal(14,2)          // original
  kind   BillKind               // NEW_REF | OPENING | ON_ACCOUNT
  status BillStatus             // OPEN | SETTLED | VOID     (derived cache, recomputed in the same tx)
  @@unique([companyId, ledgerId, refNo])
}

model BillAllocation {           // bill_allocations
  id, companyId, billRefId, voucherId, amount Decimal(14,2), date
}

model TaxRate { id, companyId, name, ratePct, hsnSac?, isActive }   // tax_rates

model VoucherTaxLine {           // voucher_tax_lines — GST detail for reports
  id, companyId, voucherId, lineRef, taxableValue, taxType (CGST|SGST|IGST|CESS),
  ratePct, amount, ledgerId, direction (INPUT|OUTPUT), placeOfSupply, partyGstin?
}

model CostCentre {               // cost_centres
  id, companyId, name, kind (VEHICLE|MACHINE|SITE|OTHER), divisionCode?, memberId?, isActive
}

model PurchaseInvoice { id, companyId, voucherId @unique, supplierLedgerId, billNo, billDate, total, ... }   // mirrors SalesInvoice
model PurchaseInvoiceItem { ... item, qty, enteredQty, enteredUnit, rate, value, taxRateId? }
model CreditNote / DebitNote { id, companyId, voucherId @unique, partyLedgerId, againstRefId?, reason, total }
model CreditNoteItem / DebitNoteItem { ... }
model StockAdjustment { id, companyId, voucherId @unique, reason, approvedById? } + items

model AuditLog {                 // replaces the unused legacy audit_logs (same table name, new columns via migration)
  id, companyId, userId, entity, entityId, action, before Json?, after Json?, at
}
```

## 2. New columns on existing tables (all nullable / defaulted)

| Table | Column | Purpose |
|---|---|---|
| vouchers | `financialYearId` | FY isolation; backfilled |
| vouchers | `idempotencyKey` (unique with companyId) | Duplicate prevention |
| vouchers | `documentType` | SALES_INVOICE, PURCHASE_INVOICE, CREDIT_NOTE, … for registers |
| VoucherType enum | + `CREDIT_NOTE`, `DEBIT_NOTE`, `STOCK_ADJUSTMENT`, `YEAR_CLOSE` | Enum extension only |
| voucher_entries | `costCentreId` | Second-level costing |
| voucher_entries | `instrumentType`, `instrumentNo`, `instrumentDate`, `bankDate` | Cheques and reconciliation |
| ledgers | `groupId` | Group tree (old `group` enum stays and must match `primary`) |
| ledgers | `billWise` bool, `creditDays`, `creditLimit`, `gstin`, `stateCode`, `pan`, `address`, `phone`, `bankAccountNo`, `ifsc` | Party and bank details |
| items | `hsnSac`, `taxRateId` | GST |
| companies | `stateCode`, `gstEnabled`, `billWiseEnabled`, `periodLockEnabled`, `cashNegativePolicy` (WARN/BLOCK/IGNORE) | Feature flags |
| ItemMovementType enum | + `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`, `TRANSFER_IN`, `TRANSFER_OUT`, `RETURN_IN`, `RETURN_OUT` | Stock ledger completeness |
| number_sequences | `financialYearId?` | Per-year numbering [CONFIRM] |

## 3. Integrity rules (enforced in PostingService, tested)

1. Σ Dr = Σ Cr per voucher [EXISTS].
2. STOCK ledger balance = Σ item stockValue for its items [EXISTS].
3. For a bill-wise ledger: ledger balance = Σ open bill refs (OPENING + NEW_REF + ON_ACCOUNT − allocations) [NEW].
4. Allocation total per bill ≤ bill amount; allocation side opposite to the bill [NEW].
5. Σ OUTPUT tax lines per ledger = that tax ledger's credits from posted vouchers (same for INPUT) [NEW].
6. Voucher date within an OPEN FY and > `lockedUntil` [NEW].
7. `ledgers.group` == `ledger_groups.primary` of its `groupId` [NEW].

## 4. Indexes

`bill_refs (companyId, ledgerId, status)`, `bill_allocations (billRefId)`, `voucher_tax_lines (companyId, direction, voucherId)`, `voucher_entries (companyId, costCentreId, date)`, `voucher_entries (ledgerId, bankDate)`, `vouchers (companyId, financialYearId, date)`, `audit_logs (companyId, entity, at)`.

## 5. Legacy tables

34 unused pre-ERP tables (see `docs/audit/MODULE_DEPENDENCY_MAP.md`) are left untouched during this programme; dropping them is a separate, confirmed housekeeping step. `audit_logs` is the one exception — re-shaped in place because it is empty and unused [verify empty on server before migrating].
