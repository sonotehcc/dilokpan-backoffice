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

// PUT /api/product-types/[id] - อัปเดตประเภทสินค้า
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt(params.id);
    const body = await request.json();
    const { name, description, emoji, image, isPopular, isFeatured } = body;

    // ตรวจสอบชื่อซ้ำ (ยกเว้น product-type ปัจจุบัน)
    const existingProductType = await prisma.productType.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
        id: {
          not: id,
        },
      },
    });

    if (existingProductType) {
      return NextResponse.json(
        {
          success: false,
          error: "Product Type name already exists",
        },
        { status: 400 }
      );
    }

    // อัปเดต slug จากชื่อใหม่ (ถ้ามีการเปลี่ยนชื่อ)
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, "-") // แปลง space เป็น -
      .replace(/[^\u0E00-\u0E7Fa-z0-9\-]/g, "") // เก็บเฉพาะตัวอักษรไทย อังกฤษ ตัวเลข และ -
      .replace(/-+/g, "-") // ลด - ที่ซ้ำกัน
      .replace(/^-+|-+$/g, ""); // ลบ - ที่ต้นและท้าย

    const productType = await prisma.productType.update({
      where: { id },
      data: {
        name,
        description,
        emoji,
        slug,
        image,
        isPopular: isPopular || false,
        isFeatured: isFeatured || false,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product type updated successfully",
      data: productType,
    });
  } catch (error) {
    console.error("Error updating product type:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update product type",
      },
      { status: 500 }
    );
  }
}

// PATCH /api/product-types/[id] - Update specific fields ประเภทสินค้า
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt(params.id);
    const body = await request.json();

    // ตรวจสอบว่ามี product type นี้อยู่หรือไม่
    const existingProductType = await prisma.productType.findUnique({
      where: { id }
    });

    if (!existingProductType) {
      return NextResponse.json(
        {
          success: false,
          error: "Product type not found",
        },
        { status: 404 }
      );
    }

    // Update specific fields only
    const updateData: any = {};
    
    if (body.isActive !== undefined) {
      updateData.isActive = body.isActive;
    }
    
    if (body.sortOrder !== undefined) {
      updateData.sortOrder = body.sortOrder;
    }

    // ถ้าไม่มีข้อมูลที่จะอัปเดต
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No data to update",
        },
        { status: 400 }
      );
    }

    const updatedProductType = await prisma.productType.update({
      where: { id },
      data: updateData,
      include: {
        _count: {
          select: {
            categories: true,
            products: true
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: "Product type updated successfully",
      data: updatedProductType
    });
  } catch (error) {
    console.error("Error updating product type:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update product type",
      },
      { status: 500 }
    );
  }
}
