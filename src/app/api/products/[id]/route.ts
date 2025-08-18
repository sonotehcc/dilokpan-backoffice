import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
}

// GET /api/products/[id] - ดึงข้อมูลสินค้าตาม ID
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const productId = parseInt(params.id);
    if (isNaN(productId)) {
      return NextResponse.json(
        { error: "Invalid product ID" },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        types: {
          include: {
            type: true,
          },
        },
        categories: {
          include: {
            category: {
              include: {
                type: true,
              },
            },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error("Error fetching product:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch product",
      },
      { status: 500 }
    );
  }
}

// PUT /api/products/[id] - อัปเดตสินค้า
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    const user = verifyToken(request);
    if (!user || ![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const productId = parseInt(params.id);
    if (isNaN(productId)) {
      return NextResponse.json(
        { error: "Invalid product ID" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      code,
      name,
      description,
      price,
      memberPrice,
      promotionPrice,
      conditionPromotion,
      unit,
      productImage,
      labelImage,
      promotionImage,
      typeIds = [],
      categoryIds = [],
      sortOrder,
      metaTitle,
      metaDescription,
      isPopular,
    } = body;

    // Check if product exists
    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Check if code is being changed and if new code already exists
    if (code && code !== existingProduct.code) {
      const codeExists = await prisma.product.findUnique({
        where: { code },
      });

      if (codeExists) {
        return NextResponse.json(
          {
            error: "Product code already exists",
          },
          { status: 400 }
        );
      }
    }

    // Generate new slug if name changed
    let slug = existingProduct.slug;
    if (name && name !== existingProduct.name) {
      const baseSlug = name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .trim();
      slug = `${baseSlug}-${Date.now()}`;
    }

    // Update product with relations in transaction
    const product = await prisma.$transaction(async (tx) => {
      // Delete existing relations
      await tx.productTypeRelation.deleteMany({
        where: { productId },
      });
      await tx.productCategoryRelation.deleteMany({
        where: { productId },
      });

      // Update product - ใช้เฉพาะ field ที่มีใน database
      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: {
          ...(code && { code }),
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(price && { price: parseFloat(price) }),
          ...(memberPrice !== undefined && {
            memberPrice: memberPrice ? parseFloat(memberPrice) : null,
          }),
          ...(promotionPrice !== undefined && {
            promotionPrice: promotionPrice ? parseFloat(promotionPrice) : null,
          }),
          ...(conditionPromotion !== undefined && {
            conditionPromotion: conditionPromotion || null,
          }),
          ...(unit !== undefined && { unit }),
          ...(productImage !== undefined && { productImage }),
          ...(labelImage !== undefined && { labelImage }),
          ...(promotionImage !== undefined && { promotionImage }),
          ...(sortOrder !== undefined && { sortOrder }),
          ...(isPopular !== undefined && { isPopular }),
          slug,
          ...(metaTitle && { metaTitle }),
          ...(metaDescription !== undefined && { metaDescription }),
          updatedAt: new Date(),
        },
      });

      // Create new type relations
      if (typeIds.length > 0) {
        await tx.productTypeRelation.createMany({
          data: typeIds.map((typeId: number) => ({
            productId,
            typeId,
          })),
        });
      }

      // Create new category relations
      if (categoryIds.length > 0) {
        await tx.productCategoryRelation.createMany({
          data: categoryIds.map((categoryId: number) => ({
            productId,
            categoryId,
          })),
        });
      }

      return updatedProduct;
    });

    // Fetch complete updated product
    const completeProduct = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        types: {
          include: {
            type: true,
          },
        },
        categories: {
          include: {
            category: {
              include: {
                type: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product updated successfully",
      data: completeProduct,
    });
  } catch (error) {
    console.error("Error updating product:", error);

    // Handle unique constraint violations
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      if (error.message.includes("code")) {
        return NextResponse.json(
          {
            error: "Product code already exists",
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to update product",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/products/[id] - ลบสินค้า
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    const user = verifyToken(request);
    if (!user || ![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const productId = parseInt(params.id);
    if (isNaN(productId)) {
      return NextResponse.json(
        { error: "Invalid product ID" },
        { status: 400 }
      );
    }

    // Check if product exists
    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Soft delete with slug modification
    const updateData: any = { isActive: false };
    updateData.slug = `${existingProduct.slug}-deleted-${Date.now()}`;

    await prisma.product.delete({
      where: { id: productId },
    });

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting product:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete product",
      },
      { status: 500 }
    );
  }
}
