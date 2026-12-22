-- Item: selling rate and an alternate buying unit (e.g. Podi bought by Load, stocked in CFT)
ALTER TABLE "items" ADD COLUMN "saleRate" DECIMAL(14,4);
ALTER TABLE "items" ADD COLUMN "altUnit" TEXT;
ALTER TABLE "items" ADD COLUMN "altFactor" DECIMAL(14,4);

-- Employees, vehicles and machineries, each with its own ledger
CREATE TYPE "MemberKind" AS ENUM ('EMPLOYEE', 'VEHICLE', 'MACHINERY');

CREATE TABLE "erp_members" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "kind" "MemberKind" NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "type" TEXT,
    "phone" TEXT,
    "division" "DivisionCode",
    "notes" TEXT,
    "ledgerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "erp_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "erp_members_ledgerId_key" ON "erp_members"("ledgerId");
CREATE INDEX "erp_members_companyId_kind_idx" ON "erp_members"("companyId", "kind");
CREATE UNIQUE INDEX "erp_members_companyId_kind_name_key" ON "erp_members"("companyId", "kind", "name");

ALTER TABLE "erp_members" ADD CONSTRAINT "erp_members_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "erp_members" ADD CONSTRAINT "erp_members_ledgerId_fkey" FOREIGN KEY ("ledgerId") REFERENCES "ledgers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Podi is usually bought by the load: default 1 Load = 100 CFT (editable per item)
UPDATE "items" SET "altUnit" = 'Load', "altFactor" = 100 WHERE "code" = 'PODI' AND "unit" = 'CFT';
