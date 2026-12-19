-- Insert-order sequence for item movements (used to detect later stock entries on cancel)
ALTER TABLE "item_movements" ADD COLUMN "seq" SERIAL NOT NULL;
CREATE UNIQUE INDEX "item_movements_seq_key" ON "item_movements"("seq");
