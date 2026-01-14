import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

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

// GET /api/inventory/summary - ดึงข้อมูลสรุปสินค้าในคลัง (grouped by barcode + shelfLocation)
export async function GET(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    // ดึงข้อมูลทั้งหมดที่ตรงเงื่อนไข
    const where: any = {};

    if (search) {
      where.OR = [
        { barcode: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
      ];
    }

    const allItems = await prisma.inventory.findMany({
      where,
      orderBy: [
        { name: "asc" },
        { barcode: "asc" },
        { shelfLocation: "asc" },
      ],
    });

    // รวมกลุ่มข้อมูล: barcode + shelfLocation
    const groupedMap = new Map<string, {
      barcode: string;
      name: string;
      unit: string;
      shelfLocation: string | null;
      totalQuantity: number;
      transactionCount: number;
      lastUpdated: Date;
      lastTransactionDateTime: string | null;
    }>();

    for (const item of allItems) {
      const key = `${item.barcode}|||${item.shelfLocation || "NULL"}`;

      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          barcode: item.barcode,
          name: item.name,
          unit: item.unit,
          shelfLocation: item.shelfLocation,
          totalQuantity: 0,
          transactionCount: 0,
          lastUpdated: item.updatedAt,
          lastTransactionDateTime: item.transactionDateTime,
        });
      }

      const group = groupedMap.get(key)!;

      // คำนวณ quantity ตาม action
      if (item.action === "IN") {
        group.totalQuantity += parseFloat(item.quantity.toString());
      } else if (item.action === "OUT") {
        group.totalQuantity -= parseFloat(item.quantity.toString());
      }

      group.transactionCount++;

      // อัพเดทวันที่ล่าสุด (transactionDateTime เป็น String เช่น "in256901112319-100")
      // เปรียบเทียบ String โดยตรง หรือใช้ updatedAt
      if (item.transactionDateTime && (!group.lastTransactionDateTime || item.transactionDateTime > group.lastTransactionDateTime)) {
        group.lastUpdated = item.updatedAt;
        group.lastTransactionDateTime = item.transactionDateTime;
      } else if (!item.transactionDateTime && item.updatedAt > group.lastUpdated) {
        group.lastUpdated = item.updatedAt;
      }
    }

    // แปลงเป็น array และเรียงลำดับ
    const groupedArray = Array.from(groupedMap.values())
      .sort((a, b) => {
        // เรียงตามชื่อก่อน แล้ว barcode แล้ว shelfLocation
        if (a.name !== b.name) return a.name.localeCompare(b.name);
        if (a.barcode !== b.barcode) return a.barcode.localeCompare(b.barcode);
        const locA = a.shelfLocation || "";
        const locB = b.shelfLocation || "";
        return locA.localeCompare(locB);
      });

    // Pagination
    const total = groupedArray.length;
    const paginatedData = groupedArray.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paginatedData,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET /api/inventory/summary error:", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
