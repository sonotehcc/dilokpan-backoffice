-- CreateTable
CREATE TABLE "issue_reports" (
    "id" SERIAL NOT NULL,
    "bannerImage" TEXT,
    "name" TEXT,
    "phone" TEXT,
    "department" TEXT,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "issue_reports_createdAt_idx" ON "issue_reports"("createdAt");
