-- CreateIndex
CREATE INDEX "admins_status_idx" ON "admins"("status");

-- CreateIndex
CREATE INDEX "admins_createdAt_idx" ON "admins"("createdAt");

-- CreateIndex
CREATE INDEX "categories_typeId_idx" ON "categories"("typeId");

-- CreateIndex
CREATE INDEX "categories_isActive_idx" ON "categories"("isActive");

-- CreateIndex
CREATE INDEX "categories_sortOrder_idx" ON "categories"("sortOrder");

-- CreateIndex
CREATE INDEX "categories_isPopular_idx" ON "categories"("isPopular");

-- CreateIndex
CREATE INDEX "categories_isFeatured_idx" ON "categories"("isFeatured");

-- CreateIndex
CREATE INDEX "departments_status_idx" ON "departments"("status");

-- CreateIndex
CREATE INDEX "departments_createdAt_idx" ON "departments"("createdAt");

-- CreateIndex
CREATE INDEX "employees_departmentId_idx" ON "employees"("departmentId");

-- CreateIndex
CREATE INDEX "employees_status_idx" ON "employees"("status");

-- CreateIndex
CREATE INDEX "employees_createdAt_idx" ON "employees"("createdAt");

-- CreateIndex
CREATE INDEX "job_orders_status_idx" ON "job_orders"("status");

-- CreateIndex
CREATE INDEX "job_orders_createdAt_idx" ON "job_orders"("createdAt");

-- CreateIndex
CREATE INDEX "job_orders_assigneeId_idx" ON "job_orders"("assigneeId");

-- CreateIndex
CREATE INDEX "job_orders_adminAssigneeId_idx" ON "job_orders"("adminAssigneeId");

-- CreateIndex
CREATE INDEX "product_category_relations_productId_idx" ON "product_category_relations"("productId");

-- CreateIndex
CREATE INDEX "product_category_relations_categoryId_idx" ON "product_category_relations"("categoryId");

-- CreateIndex
CREATE INDEX "product_type_relations_productId_idx" ON "product_type_relations"("productId");

-- CreateIndex
CREATE INDEX "product_type_relations_typeId_idx" ON "product_type_relations"("typeId");

-- CreateIndex
CREATE INDEX "product_types_isActive_idx" ON "product_types"("isActive");

-- CreateIndex
CREATE INDEX "product_types_sortOrder_idx" ON "product_types"("sortOrder");

-- CreateIndex
CREATE INDEX "product_types_isPopular_idx" ON "product_types"("isPopular");

-- CreateIndex
CREATE INDEX "product_types_isFeatured_idx" ON "product_types"("isFeatured");

-- CreateIndex
CREATE INDEX "products_code_idx" ON "products"("code");

-- CreateIndex
CREATE INDEX "products_isActive_sortOrder_idx" ON "products"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "products_isActive_createdAt_idx" ON "products"("isActive", "createdAt");

-- CreateIndex
CREATE INDEX "products_isPopular_idx" ON "products"("isPopular");

-- CreateIndex
CREATE INDEX "products_createdAt_idx" ON "products"("createdAt");
