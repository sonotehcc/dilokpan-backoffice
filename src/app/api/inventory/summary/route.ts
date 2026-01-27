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

    // รวมกลุ่มข้อมูลตาม barcode (ไม่แยกตาม shelfLocation)
    // จะคำนวณตำแหน่งสุดท้ายจาก transaction ล่าสุดที่มี shelfLocation
    const groupedMap = new Map<string, {
      barcode: string;
      name: string;
      unit: string;
      shelfLocation: string | null;
      totalQuantity: number;
      transactionCount: number;
      lastUpdated: Date;
      lastTransactionDateTime: string | null;
      lastTransactionId: number;
      lastShelfLocationId: number; // เก็บ id ของ transaction ล่าสุดที่มี shelfLocation
    }>();

    for (const item of allItems) {
      const key = item.barcode; // Group by barcode only

      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          barcode: item.barcode,
          name: item.name,
          unit: item.unit,
          shelfLocation: item.shelfLocation, // เริ่มต้นด้วย shelfLocation จาก item แรก
          totalQuantity: 0,
          transactionCount: 0,
          lastUpdated: item.updatedAt,
          lastTransactionDateTime: item.transactionDateTime,
          lastTransactionId: item.id,
          lastShelfLocationId: item.shelfLocation ? item.id : 0, // เก็บ id ถ้ามี shelfLocation
        });
      }

      const group = groupedMap.get(key)!;

      // คำนวณ quantity - ไม่ใช้ action แต่ใช้เครื่องหมายของจำนวนแทน
      // เพราะ OUT และ MOVE อาจมีค่าลบหรือบวกได้ตาม Excel
      const qty = parseFloat(item.quantity.toString());
      group.totalQuantity += qty;

      group.transactionCount++;

      // อัพเดทวันที่จาก transaction ล่าสุด
      if (item.id > group.lastTransactionId) {
        group.lastTransactionId = item.id;
        group.lastUpdated = item.updatedAt;
        group.lastTransactionDateTime = item.transactionDateTime;
      }

      // อัพเดท shelfLocation จาก transaction ล่าสุดที่มี shelfLocation
      if (item.shelfLocation && item.id > group.lastShelfLocationId) {
        group.shelfLocation = item.shelfLocation;
        group.lastShelfLocationId = item.id;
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
      })
      // ลบ lastShelfLocationId ออกจาก response (ใช้แค่ internal)
      .map(({ lastShelfLocationId, ...rest }) => rest);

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
