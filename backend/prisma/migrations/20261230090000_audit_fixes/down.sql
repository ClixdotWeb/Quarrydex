-- Manual rollback of 20261230090000_audit_fixes (NOT run by Prisma). Safe: earlier code never reads these columns.
ALTER TABLE "bill_allocations" DROP CONSTRAINT IF EXISTS "bill_allocations_amount_positive_chk";
ALTER TABLE "bill_refs" DROP CONSTRAINT IF EXISTS "bill_refs_amount_positive_chk";
ALTER TABLE "items" DROP CONSTRAINT IF EXISTS "items_stock_not_negative_chk";
ALTER TABLE "voucher_entries" DROP CONSTRAINT IF EXISTS "voucher_entries_one_sided_chk";
ALTER TABLE "return_notes" DROP CONSTRAINT IF EXISTS "return_notes_againstInvoiceId_fkey", DROP CONSTRAINT IF EXISTS "return_notes_againstPurchaseId_fkey";
DROP INDEX IF EXISTS "return_notes_againstInvoiceId_idx";
DROP INDEX IF EXISTS "return_notes_againstPurchaseId_idx";
ALTER TABLE "return_notes" DROP COLUMN IF EXISTS "againstInvoiceId", DROP COLUMN IF EXISTS "againstPurchaseId";
-- then: DELETE FROM "_prisma_migrations" WHERE migration_name = '20261230090000_audit_fixes';
