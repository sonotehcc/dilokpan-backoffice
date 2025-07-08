import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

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

// GET /api/product-types - ดึงข้อมูลประเภทสินค้าทั้งหมด
export async function GET(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const all = searchParams.get("all") === "true";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const includeInactive = searchParams.get("includeInactive") === "true";
    const includeCategories = searchParams.get("includeCategories") === "true";
    const isPopular = searchParams.get("isPopular") === "true";
    const isFeatured = searchParams.get("isFeatured") === "true";

    const skip = all ? 0 : (page - 1) * limit;
    const take = all ? undefined : limit;

    // Build where condition
    const where: any = {};

    if (!includeInactive) {
      where.isActive = true;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (isPopular) {
      where.isPopular = true;
    }

    if (isFeatured) {
      where.isFeatured = true;
    }

    // Get total count
    const total = await prisma.productType.count({ where });

    // Get paginated data
    const productTypes = await prisma.productType.findMany({
      where,
      include: {
        categories: includeCategories
          ? {
              where: includeInactive ? {} : { isActive: true },
              orderBy: { sortOrder: "asc" },
            }
          : false,
        _count: {
          select: {
            categories: true,
          },
        },
      },
      orderBy: { sortOrder: "asc" },
      skip,
      take,
    });

    return NextResponse.json({
      success: true,
      data: productTypes,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error fetching product types:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch product types",
      },
      { status: 500 }
    );
  }
}

// POST /api/product-types - สร้างประเภทสินค้าใหม่
export async function POST(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, description, emoji, image, isPopular, isFeatured } = body;

    // สร้าง slug จากชื่อ
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, "-") // แปลง space เป็น -
      .replace(/[^\u0E00-\u0E7Fa-z0-9\-]/g, "") // เก็บเฉพาะตัวอักษรไทย อังกฤษ ตัวเลข และ -
      .replace(/-+/g, "-") // ลด - ที่ซ้ำกัน
      .replace(/^-+|-+$/g, ""); // ลบ - ที่ต้นและท้าย

    // หา sortOrder ล่าสุด
    const lastType = await prisma.productType.findFirst({
      orderBy: { sortOrder: "desc" },
    });

    const productType = await prisma.productType.create({
      data: {
        name,
        description,
        emoji,
        slug,
        image,
        isPopular: isPopular || false,
        isFeatured: isFeatured || false,
        sortOrder: (lastType?.sortOrder || 0) + 1,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product type created successfully",
      data: productType,
    });
  } catch (error) {
    console.error("Error creating product type:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create product type",
      },
      { status: 500 }
    );
  }
}
