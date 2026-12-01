-- AlterTable
ALTER TABLE "items_catalog" ADD COLUMN     "bundle_items" JSONB,
ADD COLUMN     "currency_type" VARCHAR(10) NOT NULL DEFAULT 'FREE';
