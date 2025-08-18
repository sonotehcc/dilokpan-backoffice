-- AlterTable
ALTER TABLE "job_orders" ADD COLUMN     "adminAssigneeId" INTEGER;

-- AddForeignKey
ALTER TABLE "job_orders" ADD CONSTRAINT "job_orders_adminAssigneeId_fkey" FOREIGN KEY ("adminAssigneeId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
