-- A trip can have a cover photo. The photo itself is in object storage; this is
-- where to find it.

-- AlterTable
ALTER TABLE "trips" ADD COLUMN "photo_key" TEXT;
