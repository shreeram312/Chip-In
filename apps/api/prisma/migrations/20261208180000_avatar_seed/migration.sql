-- Each person's avatar is drawn from a seed they can change ("shuffle").

-- AlterTable
ALTER TABLE "users" ADD COLUMN "avatar_seed" TEXT;

-- People who already have an account keep the avatar they have been seeing,
-- which was drawn from their id.
UPDATE "users" SET "avatar_seed" = "id"::text;

ALTER TABLE "users" ALTER COLUMN "avatar_seed" SET NOT NULL;
