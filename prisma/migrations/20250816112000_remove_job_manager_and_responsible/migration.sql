-- First, update any existing JOB_MANAGER roles to ADMIN
UPDATE "admins" SET role = 'ADMIN' WHERE role = 'JOB_MANAGER';

-- Drop the responsible relation foreign key constraint
ALTER TABLE "job_orders" DROP CONSTRAINT IF EXISTS "job_orders_responsibleId_fkey";

-- Drop the responsibleId column
ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "responsibleId";

-- Remove JOB_MANAGER from Role enum
ALTER TYPE "Role" RENAME TO "Role_old";
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN');
ALTER TABLE "admins" ALTER COLUMN "role" TYPE "Role" USING "role"::text::"Role";
DROP TYPE "Role_old";