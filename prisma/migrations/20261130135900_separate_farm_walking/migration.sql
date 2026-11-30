ALTER TABLE "user_digimons"
ADD COLUMN "is_farm_walking" BOOLEAN NOT NULL DEFAULT false;

UPDATE "user_digimons"
SET "is_farm_walking" = "is_walking",
    "is_walking" = false;
