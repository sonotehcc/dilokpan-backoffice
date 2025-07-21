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
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    // Build where condition
    const where: any = {
      isActive: true,
    };

    if (search) {
      // Clean search term - remove special characters and normalize spaces
      const cleanSearch = search
        .trim()
        .replace(/[=\s]+/g, " ")
        .trim();

      // Split search into words for partial matching
      const searchWords = cleanSearch
        .split(/\s+/)
        .filter((word) => word.length > 0);

      const searchConditions = [];

      // Search for exact phrase (original approach)
      searchConditions.push(
        { code: { contains: search.trim(), mode: "insensitive" } },
        { name: { contains: search.trim(), mode: "insensitive" } },
        { code: { contains: cleanSearch, mode: "insensitive" } },
        { name: { contains: cleanSearch, mode: "insensitive" } }
      );

      // Search for individual words (new approach for partial matching)
      if (searchWords.length > 1) {
        searchConditions.push(
          {
            AND: searchWords.map((word) => ({
              code: { contains: word, mode: "insensitive" },
            })),
          },
          {
            AND: searchWords.map((word) => ({
              name: { contains: word, mode: "insensitive" },
            })),
          }
        );
      }

      where.OR = searchConditions;
    }

    const [products, total] = await Promise.all([
      prisma.simpleProduct.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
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
      },
    });
  } catch (error) {
    console.error("GET /api/simple-products error:", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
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
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    const { code, name, unit } = await request.json();

    // Validate required fields
    if (!code || !name || !unit) {
      return NextResponse.json(
        { success: false, error: "All fields are required" },
        { status: 400 }
      );
    }

    // Check if code already exists
    const existingProduct = await prisma.simpleProduct.findFirst({
      where: { code },
    });

    if (existingProduct) {
      return NextResponse.json(
        { success: false, error: "Code already exists" },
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

    return NextResponse.json(
      { success: true, data: newProduct },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/simple-products error:", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
