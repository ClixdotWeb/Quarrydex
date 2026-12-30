-- Manual rollback of 20261224090000_accounting_system (NOT run by Prisma).
-- Safe because the code before this release never reads these tables/columns.
-- Run only after redeploying the previous image, then delete the row from _prisma_migrations.
DROP TABLE IF EXISTS "return_note_items", "return_notes", "voucher_tax_lines", "bill_allocations", "bill_refs", "cost_centres", "ledger_groups", "financial_years" CASCADE;
ALTER TABLE "voucher_entries" DROP COLUMN IF EXISTS "costCentreId", DROP COLUMN IF EXISTS "bankDate";
ALTER TABLE "vouchers" DROP COLUMN IF EXISTS "idempotencyKey", DROP COLUMN IF EXISTS "requestHash", DROP COLUMN IF EXISTS "financialYearId", DROP COLUMN IF EXISTS "instrumentNo", DROP COLUMN IF EXISTS "instrumentDate";
ALTER TABLE "ledgers" DROP COLUMN IF EXISTS "groupId", DROP COLUMN IF EXISTS "gstin", DROP COLUMN IF EXISTS "stateCode", DROP COLUMN IF EXISTS "address", DROP COLUMN IF EXISTS "phone", DROP COLUMN IF EXISTS "creditDays", DROP COLUMN IF EXISTS "billWise", DROP COLUMN IF EXISTS "bankName", DROP COLUMN IF EXISTS "bankAccountNo", DROP COLUMN IF EXISTS "ifsc";
ALTER TABLE "items" DROP COLUMN IF EXISTS "hsnCode", DROP COLUMN IF EXISTS "gstRate";
ALTER TABLE "sales_invoices" DROP COLUMN IF EXISTS "taxAmount";
ALTER TABLE "sales_invoice_items" DROP COLUMN IF EXISTS "taxRate", DROP COLUMN IF EXISTS "taxAmount";
ALTER TABLE "companies" DROP COLUMN IF EXISTS "accountingSettings", DROP COLUMN IF EXISTS "lockedUpTo";
-- Enum values added (CREDIT_NOTE, DEBIT_NOTE, STOCK_ADJUSTMENT, YEAR_CLOSE, SALES_RETURN, ...) cannot be dropped
-- in PostgreSQL without recreating the type; they are harmless when unused, so they stay.
-- Any vouchers of the new types must be cancelled/removed by the accountant before rolling back.
DROP TYPE IF EXISTS "FinancialYearStatus", "BillRefType", "BillSide", "CostCentreKind", "TaxKind", "TaxDirection", "ReturnNoteKind";
