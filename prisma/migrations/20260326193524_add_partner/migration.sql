-- CreateEnum
CREATE TYPE "PartnerStatus" AS ENUM ('PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('UNDER_REVIEW', 'INFO_REQUESTED', 'APPROVED', 'REJECTED', 'PO_ISSUED', 'ON_TRIAL', 'TRIAL_PASSED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'PURCHASING_OFFICER';

-- CreateTable
CREATE TABLE "partners" (
    "id" SERIAL NOT NULL,
    "phone" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "salesPersonName" TEXT NOT NULL,
    "videoUrl" TEXT,
    "videoThumbnailUrl" TEXT,
    "termsAcceptedAt" TIMESTAMP(3),
    "termsVersion" TEXT,
    "consignmentAcceptedAt" TIMESTAMP(3),
    "status" "PartnerStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_products" (
    "id" SERIAL NOT NULL,
    "partnerId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "unit" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "promotion" TEXT,
    "quantityPerBox" INTEGER NOT NULL,
    "minOrderQuantity" INTEGER NOT NULL,
    "imageUrls" JSONB NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'UNDER_REVIEW',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partner_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_status_history" (
    "id" SERIAL NOT NULL,
    "proposalId" INTEGER NOT NULL,
    "fromStatus" "ProposalStatus",
    "toStatus" "ProposalStatus" NOT NULL,
    "comment" TEXT,
    "changedById" INTEGER NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposal_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" INTEGER,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partners_phone_key" ON "partners"("phone");

-- CreateIndex
CREATE INDEX "partners_phone_idx" ON "partners"("phone");

-- CreateIndex
CREATE INDEX "partners_status_idx" ON "partners"("status");

-- CreateIndex
CREATE INDEX "partners_createdAt_idx" ON "partners"("createdAt");

-- CreateIndex
CREATE INDEX "partner_products_partnerId_idx" ON "partner_products"("partnerId");

-- CreateIndex
CREATE INDEX "partner_products_status_idx" ON "partner_products"("status");

-- CreateIndex
CREATE INDEX "partner_products_barcode_idx" ON "partner_products"("barcode");

-- CreateIndex
CREATE INDEX "partner_products_submittedAt_idx" ON "partner_products"("submittedAt");

-- CreateIndex
CREATE INDEX "proposal_status_history_proposalId_idx" ON "proposal_status_history"("proposalId");

-- CreateIndex
CREATE INDEX "proposal_status_history_changedAt_idx" ON "proposal_status_history"("changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- AddForeignKey
ALTER TABLE "partner_products" ADD CONSTRAINT "partner_products_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_products" ADD CONSTRAINT "partner_products_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_status_history" ADD CONSTRAINT "proposal_status_history_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "partner_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_status_history" ADD CONSTRAINT "proposal_status_history_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "admins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
