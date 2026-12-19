-- Default division per ledger, so an expense and the production batch that absorbs it share a division.
ALTER TABLE "ledgers" ADD COLUMN "defaultDivision" "DivisionCode";

UPDATE "ledgers" SET "defaultDivision" = 'QUARRY'  WHERE "systemKey" IN ('DRILLING_COST', 'BLASTING_LABOUR');
UPDATE "ledgers" SET "defaultDivision" = 'PLANT'   WHERE "systemKey" IN ('WASHING_LABOUR', 'DIRECT_POWER_WATER', 'PLANT_LABOUR', 'PLANT_POWER');
UPDATE "ledgers" SET "defaultDivision" = 'VEHICLE' WHERE "systemKey" IN ('DRIVER_BATTA', 'VEHICLE_MAINTENANCE', 'TRANSPORT_INCOME');
UPDATE "ledgers" SET "defaultDivision" = 'SALES'   WHERE "systemKey" IN ('SALES', 'COGS');

-- Re-tag existing entries on those ledgers (only where the company has that division).
UPDATE "voucher_entries" e
SET "divisionId" = d."id"
FROM "ledgers" l, "divisions" d
WHERE e."ledgerId" = l."id"
  AND l."defaultDivision" IS NOT NULL
  AND d."companyId" = e."companyId"
  AND d."code" = l."defaultDivision";
