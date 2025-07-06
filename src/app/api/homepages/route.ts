import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "12");
    const search = searchParams.get("search") || "";
    const typeId = searchParams.get("typeId");
    const categoryId = searchParams.get("categoryId");
    const filter = searchParams.get("filter"); // 'new', 'promotion', 'all'

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    // Search by name
    if (search) {
      where.OR = [
        {
          name: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          code: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }

    // Filter by type
    if (typeId && typeId !== "all") {
      where.types = {
        some: {
          typeId: parseInt(typeId),
        },
      };
    }

    // Filter by category
    if (categoryId && categoryId !== "all") {
      where.categories = {
        some: {
          categoryId: parseInt(categoryId),
        },
      };
    }

    // Filter by condition
    if (filter === "new") {
      // ของใหม่วันนี้ (สร้างภายใน 24 ชั่วโมง)
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      where.createdAt = {
        gte: yesterday,
      };
    } else if (filter === "promotion") {
      // โปรโมชั่น (มีราคาโปรโมชั่น)
      where.promotionPrice = {
        not: null,
      };
    }

    // Get total count
    const total = await prisma.product.count({ where });

    // Get products
    const products = await prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      include: {
        types: {
          include: {
            type: true,
          },
        },
        categories: {
          include: {
            category: true,
          },
        },
      },
    });

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      success: true,
      data: {
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
