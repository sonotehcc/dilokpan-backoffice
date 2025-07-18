-- CreateIndex
CREATE INDEX "simple_products_code_idx" ON "simple_products"("code");

-- CreateIndex
CREATE INDEX "simple_products_name_idx" ON "simple_products"("name");

-- CreateIndex
CREATE INDEX "simple_products_isActive_idx" ON "simple_products"("isActive");

-- CreateIndex
CREATE INDEX "simple_products_updatedAt_idx" ON "simple_products"("updatedAt");
