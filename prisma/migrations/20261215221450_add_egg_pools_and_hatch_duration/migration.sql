-- AlterTable
ALTER TABLE "items_catalog" ADD COLUMN     "hatch_duration_minutes" INTEGER NOT NULL DEFAULT 360;

-- CreateTable
CREATE TABLE "egg_pools" (
    "id" SERIAL NOT NULL,
    "egg_item_id" VARCHAR(50) NOT NULL,
    "species_id" VARCHAR(50) NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "egg_pools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "egg_pools_egg_item_id_idx" ON "egg_pools"("egg_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "egg_pools_egg_item_id_species_id_key" ON "egg_pools"("egg_item_id", "species_id");

-- AddForeignKey
ALTER TABLE "egg_pools" ADD CONSTRAINT "egg_pools_egg_item_id_fkey" FOREIGN KEY ("egg_item_id") REFERENCES "items_catalog"("item_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "egg_pools" ADD CONSTRAINT "egg_pools_species_id_fkey" FOREIGN KEY ("species_id") REFERENCES "digimon_species"("species_id") ON DELETE CASCADE ON UPDATE CASCADE;
