-- Whether a person's avatar is drawn as a man or a woman.
-- Everyone who already has an account starts as "man"; they can change it.

-- CreateEnum
CREATE TYPE "avatar_look" AS ENUM ('man', 'woman');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "avatar_look" "avatar_look" NOT NULL DEFAULT 'man';
