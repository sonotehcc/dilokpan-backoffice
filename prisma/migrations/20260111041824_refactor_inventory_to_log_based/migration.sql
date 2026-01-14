-- DropForeignKey
ALTER TABLE "inventory_transactions" DROP CONSTRAINT IF EXISTS "inventory_transactions_adminId_fkey";
ALTER TABLE "inventory_transactions" DROP CONSTRAINT IF EXISTS "inventory_transactions_inventoryId_fkey";

-- Drop inventory_transactions table
DROP TABLE IF EXISTS "inventory_transactions";

-- Drop TransactionType enum
DROP TYPE IF EXISTS "TransactionType";

-- Rename InventoryStatus to InventoryAction
ALTER TYPE "InventoryStatus" RENAME TO "InventoryAction";

-- Rename status column to action in inventories table
ALTER TABLE "inventories" RENAME COLUMN "status" TO "action";

-- Add new columns to inventories table
ALTER TABLE "inventories" ADD COLUMN IF NOT EXISTS "fromLocation" TEXT;
ALTER TABLE "inventories" ADD COLUMN IF NOT EXISTS "toLocation" TEXT;
ALTER TABLE "inventories" ADD COLUMN IF NOT EXISTS "adminId" INTEGER;

-- Add foreign key for adminId
ALTER TABLE "inventories" ADD CONSTRAINT "inventories_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Drop old index on status
DROP INDEX IF EXISTS "inventories_status_idx";

-- Create new indexes
CREATE INDEX IF NOT EXISTS "inventories_action_idx" ON "inventories"("action");
CREATE INDEX IF NOT EXISTS "inventories_shelfLocation_idx" ON "inventories"("shelfLocation");
