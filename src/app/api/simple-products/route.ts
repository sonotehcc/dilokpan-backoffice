import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return decoded;
  } catch (error) {
    return null;
  }
}

// GET /api/simple-products - ดึงรายการสินค้า
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100); // จำกัดไม่เกิน 100
    const skip = (page - 1) * limit;

    // Build where condition
    const where: any = {
      isActive: true,
    };

    if (search.trim()) {
      where.OR = [
        { code: { contains: search.trim(), mode: "insensitive" } },
        { name: { contains: search.trim(), mode: "insensitive" } },
      ];
    }

    const [products, total] = await Promise.all([
      prisma.simpleProduct.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          code: true,
          name: true,
          unit: true,
          createdAt: true,
          updatedAt: true,
        }
      }),
      prisma.simpleProduct.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      }
    });
  } catch (error) {
    console.error("GET /api/simple-products error:", error);
    return NextResponse.json(
      { 
        error: "Internal Server Error",
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// POST /api/simple-products - เพิ่มสินค้าใหม่
export async function POST(request: NextRequest) {
  try {
    // Verify authentication for admin only
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { code, name, unit } = await request.json();

    // Validate required fields
    if (!code?.trim() || !name?.trim() || !unit?.trim()) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    // Check if code already exists
    const existingProduct = await prisma.simpleProduct.findFirst({
      where: { code: code.trim() },
    });

    if (existingProduct) {
      return NextResponse.json(
        { error: "Code already exists" },
        { status: 409 }
      );
    }

    const newProduct = await prisma.simpleProduct.create({
      data: {
        code: code.trim(),
        name: name.trim(),
        unit: unit.trim(),
      },
    });

    return NextResponse.json({
      success: true,
      data: newProduct,
      message: "Product created successfully"
    }, { status: 201 });
  } catch (error) {
    console.error("POST /api/simple-products error:", error);
    return NextResponse.json(
      { 
        error: "Internal Server Error",
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}