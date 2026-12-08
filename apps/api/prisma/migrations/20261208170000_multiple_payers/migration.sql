-- An expense can now be paid by several people. Who paid how much moves from
-- the single expenses.paid_by column into its own table.

-- CreateTable
CREATE TABLE "expense_payments" (
    "expense_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,

    CONSTRAINT "expense_payments_pkey" PRIMARY KEY ("expense_id","user_id")
);

-- CreateIndex
CREATE INDEX "expense_payments_user_id_idx" ON "expense_payments"("user_id");

-- AddForeignKey
ALTER TABLE "expense_payments" ADD CONSTRAINT "expense_payments_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_payments" ADD CONSTRAINT "expense_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Carry existing expenses over: each one had a single payer who paid all of it.
-- This has to happen before the old column is dropped.
INSERT INTO "expense_payments" ("expense_id", "user_id", "amount_paise")
SELECT "id", "paid_by", "amount_paise" FROM "expenses";

-- DropForeignKey
ALTER TABLE "expenses" DROP CONSTRAINT "expenses_paid_by_fkey";

-- AlterTable
ALTER TABLE "expenses" DROP COLUMN "paid_by";
