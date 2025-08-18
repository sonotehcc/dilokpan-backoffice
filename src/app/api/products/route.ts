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

// GET /api/products - ดึงรายการสินค้าทั้งหมด
export async function GET(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const typeId = searchParams.get("typeId");
    const categoryId = searchParams.get("categoryId");

    const all = searchParams.get("all") === "true";
    const isActive = searchParams.get("isActive") === "true";
    const isPromotion = searchParams.get("isPromotion") === "true";
    
    // เพิ่ม filter สำหรับ popular และ featured
    const isPopular = searchParams.get("isPopular") === "true";
    const isFeatured = searchParams.get("isFeatured") === "true";

    const skip = all ? 0 : (page - 1) * limit;
    const take = all ? undefined : limit;

    // Build where clause
    const where: any = {};

    // Search filter
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    // Type filter
    if (typeId) {
      const typeCondition: any = { typeId: parseInt(typeId) };
      
      // ถ้าต้องการ filter popular/featured สำหรับ type
      if (isPopular || isFeatured) {
        const typeFilter: any = {};
        if (isPopular) typeFilter.isPopular = true;
        if (isFeatured) typeFilter.isFeatured = true;
        typeCondition.type = typeFilter;
      }
      
      where.types = { some: typeCondition };
    }

    // Category filter
    if (categoryId) {
      const categoryCondition: any = { categoryId: parseInt(categoryId) };
      
      // ถ้าต้องการ filter popular/featured สำหรับ category
      if (isPopular || isFeatured) {
        const categoryFilter: any = {};
        if (isPopular) categoryFilter.isPopular = true;
        if (isFeatured) categoryFilter.isFeatured = true;
        categoryCondition.category = categoryFilter;
      }
      
      where.categories = { some: categoryCondition };
    }

    // ถ้าไม่ได้เลือก type หรือ category แต่ต้องการ filter popular/featured
    // ให้หาสินค้าที่มี type หรือ category ที่เป็น popular/featured หรือตัวสินค้าเองเป็น popular
    if (!typeId && !categoryId && (isPopular || isFeatured)) {
      const popularFeaturedConditions = [];
      
      if (isPopular) {
        popularFeaturedConditions.push(
          { isPopular: true }, // เพิ่มการ filter จาก Product's isPopular
          { types: { some: { type: { isPopular: true } } } },
          { categories: { some: { category: { isPopular: true } } } }
        );
      }
      
      if (isFeatured) {
        popularFeaturedConditions.push(
          { types: { some: { type: { isFeatured: true } } } },
          { categories: { some: { category: { isFeatured: true } } } }
        );
      }

      if (popularFeaturedConditions.length > 0) {
        // ถ้ามี search condition อยู่แล้ว ต้องรวมกับ AND
        if (where.OR && search) {
          where.AND = [
            { OR: where.OR }, // search conditions
            { OR: popularFeaturedConditions } // popular/featured conditions
          ];
          delete where.OR;
        } else {
          where.OR = popularFeaturedConditions;
        }
      }
    }

    // Promotion filter
    if (isPromotion) {
      where.promotionPrice = { not: null };
    }

    // Active filter - ไม่ filter isActive ถ้าเป็น all=true
    if (!all) {
      where.isActive = isActive;
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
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
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.product.count({
        where,
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch products",
      },
      { status: 500 }
    );
  }
}

// POST /api/products - สร้างสินค้าใหม่
export async function POST(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user || ![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      sortOrder = 0,
      metaTitle,
      metaDescription,
      isPopular = false,
    } = body;

    // Validate required fields
    if (!code || !name || !price) {
      return NextResponse.json(
        {
          error: "Missing required fields: code, name, price",
        },
        { status: 400 }
      );
    }

    // Check if code already exists
    const existingProduct = await prisma.product.findUnique({
      where: { code },
    });

    if (existingProduct) {
      return NextResponse.json(
        {
          error: "Product code already exists",
        },
        { status: 400 }
      );
    }

    // Generate slug from name
    const baseSlug = name
      .toLowerCase()
      .replace(/\s+/g, "-") // แปลง space เป็น -
      .replace(/[^\u0E00-\u0E7Fa-z0-9\-]/g, "") // เก็บเฉพาะตัวอักษรไทย อังกฤษ ตัวเลข และ -
      .replace(/-+/g, "-") // ลด - ที่ซ้ำกัน
      .replace(/^-+|-+$/g, ""); // ลบ - ที่ต้นและท้าย

    const slug = `${baseSlug}-${Date.now()}`;

    // Create product with relations in transaction
    const product = await prisma.$transaction(async (tx) => {
      // Create the product - ใช้เฉพาะ field ที่มีใน database
      const newProduct = await tx.product.create({
        data: {
          code,
          name,
          description,
          price: parseFloat(price),
          memberPrice: memberPrice ? parseFloat(memberPrice) : null,
          promotionPrice: promotionPrice ? parseFloat(promotionPrice) : null,
          conditionPromotion: conditionPromotion || null,
          unit,
          productImage,
          labelImage,
          promotionImage,
          sortOrder,
          slug,
          metaTitle: metaTitle || name,
          metaDescription: metaDescription || description,
          isPopular,
        },
      });

      // Create type relations
      if (typeIds.length > 0) {
        await tx.productTypeRelation.createMany({
          data: typeIds.map((typeId: number) => ({
            productId: newProduct.id,
            typeId,
          })),
        });
      }

      // Create category relations
      if (categoryIds.length > 0) {
        await tx.productCategoryRelation.createMany({
          data: categoryIds.map((categoryId: number) => ({
            productId: newProduct.id,
            categoryId,
          })),
        });
      }

      return newProduct;
    });

    // Fetch complete product with relations
    const completeProduct = await prisma.product.findUnique({
      where: { id: product.id },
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
      message: "Product created successfully",
      data: completeProduct,
    });
  } catch (error) {
    console.error("Error creating product:", error);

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
      if (error.message.includes("slug")) {
        return NextResponse.json(
          {
            error: "Product slug already exists",
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to create product",
      },
      { status: 500 }
    );
  }
}