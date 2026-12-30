-- CreateEnum
CREATE TYPE "FinancialYearStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "BillRefType" AS ENUM ('OPENING', 'NEW_REF');

-- CreateEnum
CREATE TYPE "BillSide" AS ENUM ('DR', 'CR');

-- CreateEnum
CREATE TYPE "CostCentreKind" AS ENUM ('VEHICLE', 'MACHINE', 'SITE', 'OTHER');

-- CreateEnum
CREATE TYPE "TaxKind" AS ENUM ('CGST', 'SGST', 'IGST');

-- CreateEnum
CREATE TYPE "TaxDirection" AS ENUM ('OUTPUT', 'INPUT');

-- CreateEnum
CREATE TYPE "ReturnNoteKind" AS ENUM ('CREDIT', 'DEBIT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ItemMovementType" ADD VALUE 'SALES_RETURN';
ALTER TYPE "ItemMovementType" ADD VALUE 'PURCHASE_RETURN';
ALTER TYPE "ItemMovementType" ADD VALUE 'ADJUSTMENT_IN';
ALTER TYPE "ItemMovementType" ADD VALUE 'ADJUSTMENT_OUT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "VoucherType" ADD VALUE 'CREDIT_NOTE';
ALTER TYPE "VoucherType" ADD VALUE 'DEBIT_NOTE';
ALTER TYPE "VoucherType" ADD VALUE 'STOCK_ADJUSTMENT';
ALTER TYPE "VoucherType" ADD VALUE 'YEAR_CLOSE';

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "accountingSettings" JSONB,
ADD COLUMN     "lockedUpTo" DATE;

-- AlterTable
ALTER TABLE "items" ADD COLUMN     "gstRate" DECIMAL(5,2),
ADD COLUMN     "hsnCode" TEXT;

-- AlterTable
ALTER TABLE "ledgers" ADD COLUMN     "address" TEXT,
ADD COLUMN     "bankAccountNo" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "billWise" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "creditDays" INTEGER,
ADD COLUMN     "groupId" TEXT,
ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "ifsc" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "stateCode" TEXT;

-- AlterTable
ALTER TABLE "sales_invoice_items" ADD COLUMN     "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "sales_invoices" ADD COLUMN     "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "voucher_entries" ADD COLUMN     "bankDate" DATE,
ADD COLUMN     "costCentreId" TEXT;

-- AlterTable
ALTER TABLE "vouchers" ADD COLUMN     "financialYearId" TEXT,
ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "instrumentDate" DATE,
ADD COLUMN     "instrumentNo" TEXT,
ADD COLUMN     "requestHash" TEXT;

-- CreateTable
CREATE TABLE "financial_years" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "FinancialYearStatus" NOT NULL DEFAULT 'OPEN',
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closeVoucherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_groups" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "primary" "LedgerGroup" NOT NULL,
    "parentId" TEXT,
    "systemKey" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_refs" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "ledgerId" TEXT NOT NULL,
    "voucherId" TEXT,
    "refType" "BillRefType" NOT NULL,
    "refNo" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "dueDate" DATE,
    "side" "BillSide" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_refs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_allocations" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "billRefId" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "ledgerId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_centres" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "CostCentreKind" NOT NULL,
    "memberId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_centres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_tax_lines" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "ledgerId" TEXT NOT NULL,
    "kind" "TaxKind" NOT NULL,
    "direction" "TaxDirection" NOT NULL,
    "rate" DECIMAL(5,2) NOT NULL,
    "taxable" DECIMAL(14,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "sign" INTEGER NOT NULL DEFAULT 1,
    "hsnCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voucher_tax_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_notes" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "kind" "ReturnNoteKind" NOT NULL,
    "noteNumber" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "partyLedgerId" TEXT NOT NULL,
    "againstRef" TEXT,
    "withGoods" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT,
    "taxableAmount" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL,
    "voucherId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "return_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_note_items" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "qty" DECIMAL(14,3) NOT NULL,
    "rate" DECIMAL(14,4) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "costValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,

    CONSTRAINT "return_note_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "financial_years_closeVoucherId_key" ON "financial_years"("closeVoucherId");

-- CreateIndex
CREATE INDEX "financial_years_companyId_startDate_idx" ON "financial_years"("companyId", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "financial_years_companyId_name_key" ON "financial_years"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_groups_companyId_name_key" ON "ledger_groups"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_groups_companyId_systemKey_key" ON "ledger_groups"("companyId", "systemKey");

-- CreateIndex
CREATE INDEX "bill_refs_companyId_ledgerId_idx" ON "bill_refs"("companyId", "ledgerId");

-- CreateIndex
CREATE INDEX "bill_refs_voucherId_idx" ON "bill_refs"("voucherId");

-- CreateIndex
CREATE INDEX "bill_allocations_billRefId_idx" ON "bill_allocations"("billRefId");

-- CreateIndex
CREATE INDEX "bill_allocations_voucherId_idx" ON "bill_allocations"("voucherId");

-- CreateIndex
CREATE UNIQUE INDEX "cost_centres_memberId_key" ON "cost_centres"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "cost_centres_companyId_name_key" ON "cost_centres"("companyId", "name");

-- CreateIndex
CREATE INDEX "voucher_tax_lines_companyId_direction_idx" ON "voucher_tax_lines"("companyId", "direction");

-- CreateIndex
CREATE INDEX "voucher_tax_lines_voucherId_idx" ON "voucher_tax_lines"("voucherId");

-- CreateIndex
CREATE UNIQUE INDEX "return_notes_voucherId_key" ON "return_notes"("voucherId");

-- CreateIndex
CREATE INDEX "return_notes_companyId_date_idx" ON "return_notes"("companyId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "return_notes_companyId_kind_noteNumber_key" ON "return_notes"("companyId", "kind", "noteNumber");

-- CreateIndex
CREATE INDEX "return_note_items_noteId_idx" ON "return_note_items"("noteId");

-- CreateIndex
CREATE INDEX "voucher_entries_companyId_costCentreId_idx" ON "voucher_entries"("companyId", "costCentreId");

-- CreateIndex
CREATE UNIQUE INDEX "vouchers_companyId_idempotencyKey_key" ON "vouchers"("companyId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "ledgers" ADD CONSTRAINT "ledgers_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ledger_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_financialYearId_fkey" FOREIGN KEY ("financialYearId") REFERENCES "financial_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_entries" ADD CONSTRAINT "voucher_entries_costCentreId_fkey" FOREIGN KEY ("costCentreId") REFERENCES "cost_centres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_years" ADD CONSTRAINT "financial_years_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_groups" ADD CONSTRAINT "ledger_groups_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_groups" ADD CONSTRAINT "ledger_groups_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ledger_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_refs" ADD CONSTRAINT "bill_refs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_refs" ADD CONSTRAINT "bill_refs_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "ledgers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_refs" ADD CONSTRAINT "bill_refs_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "vouchers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_allocations" ADD CONSTRAINT "bill_allocations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_allocations" ADD CONSTRAINT "bill_allocations_billRefId_fkey" FOREIGN KEY ("billRefId") REFERENCES "bill_refs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_allocations" ADD CONSTRAINT "bill_allocations_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "vouchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_allocations" ADD CONSTRAINT "bill_allocations_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "ledgers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_centres" ADD CONSTRAINT "cost_centres_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "erp_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_tax_lines" ADD CONSTRAINT "voucher_tax_lines_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_tax_lines" ADD CONSTRAINT "voucher_tax_lines_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "vouchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_tax_lines" ADD CONSTRAINT "voucher_tax_lines_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "ledgers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_notes" ADD CONSTRAINT "return_notes_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_notes" ADD CONSTRAINT "return_notes_partyLedgerId_fkey" FOREIGN KEY ("partyLedgerId") REFERENCES "ledgers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_notes" ADD CONSTRAINT "return_notes_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "vouchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_note_items" ADD CONSTRAINT "return_note_items_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "return_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_note_items" ADD CONSTRAINT "return_note_items_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Backfill (changes no amount): customers and suppliers are tracked bill by bill from now on.
UPDATE "ledgers" SET "billWise" = true WHERE "nature" IN ('CUSTOMER', 'SUPPLIER');
