import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "12");
    const search = searchParams.get("search") || "";
    const typeIds = searchParams.getAll("typeId"); // รองรับ multiple typeId
    const categoryId = searchParams.get("categoryId");
    const filter = searchParams.get("filter"); // 'new', 'promotion', 'all'

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    // Search by name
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

    // Filter by type (รองรับ multiple types)
    if (typeIds && typeIds.length > 0 && !typeIds.includes("all")) {
      const validTypeIds = typeIds
        .filter(id => id && id !== "all" && !isNaN(parseInt(id)))
        .map(id => parseInt(id));
      
      if (validTypeIds.length > 0) {
        where.types = {
          some: {
            typeId: {
              in: validTypeIds,
            },
          },
        };
      }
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
