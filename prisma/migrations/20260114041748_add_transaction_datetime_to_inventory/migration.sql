-- AlterTable
ALTER TABLE "inventories" ADD COLUMN     "transactionDateTime" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "inventories_transactionDateTime_idx" ON "inventories"("transactionDateTime");
