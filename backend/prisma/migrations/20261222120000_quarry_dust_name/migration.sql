-- "Podi" (Malayalam) is called Quarry Dust in the app: rename the item and its code, and the
-- washing-plant default that points at it.
UPDATE "items" SET "code" = 'QUARRY_DUST', "name" = 'Quarry Dust' WHERE "code" = 'PODI';
UPDATE "companies"
SET "productionDefaults" = replace("productionDefaults"::text, '"PODI"', '"QUARRY_DUST"')::jsonb
WHERE "productionDefaults"::text LIKE '%"PODI"%';
