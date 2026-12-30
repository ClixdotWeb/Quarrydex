-- AlterTable
ALTER TABLE "return_notes" ADD COLUMN     "againstInvoiceId" TEXT,
ADD COLUMN     "againstPurchaseId" TEXT;

-- CreateIndex
CREATE INDEX "return_notes_againstInvoiceId_idx" ON "return_notes"("againstInvoiceId");

-- CreateIndex
CREATE INDEX "return_notes_againstPurchaseId_idx" ON "return_notes"("againstPurchaseId");

-- AddForeignKey
ALTER TABLE "return_notes" ADD CONSTRAINT "return_notes_againstInvoiceId_fkey" FOREIGN KEY ("againstInvoiceId") REFERENCES "sales_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_notes" ADD CONSTRAINT "return_notes_againstPurchaseId_fkey" FOREIGN KEY ("againstPurchaseId") REFERENCES "vouchers"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Link notes written before this release to their invoice when the reference is exactly the invoice number
-- of the same customer (conservative; anything else stays unlinked).
UPDATE "return_notes" n
SET "againstInvoiceId" = si."id"
FROM "sales_invoices" si
WHERE n."kind" = 'CREDIT' AND n."againstInvoiceId" IS NULL
  AND si."companyId" = n."companyId" AND si."customerLedgerId" = n."partyLedgerId"
  AND n."againstRef" = si."invoiceNumber";

-- Safety nets in the database itself (the posting engine already enforces these). NOT VALID: they apply to
-- every new or changed row but do not re-check old rows, so the deploy can never fail on existing data.
ALTER TABLE "voucher_entries" ADD CONSTRAINT "voucher_entries_one_sided_chk"
  CHECK ("debitAmount" >= 0 AND "creditAmount" >= 0 AND (("debitAmount" > 0) <> ("creditAmount" > 0))) NOT VALID;
ALTER TABLE "items" ADD CONSTRAINT "items_stock_not_negative_chk"
  CHECK ("currentStock" >= 0 AND "stockValue" >= 0) NOT VALID;
ALTER TABLE "bill_refs" ADD CONSTRAINT "bill_refs_amount_positive_chk" CHECK ("amount" > 0) NOT VALID;
ALTER TABLE "bill_allocations" ADD CONSTRAINT "bill_allocations_amount_positive_chk" CHECK ("amount" > 0) NOT VALID;
