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

// GET /api/inventory/details?barcode=xxx&shelfLocation=xxx
// ดึงรายละเอียด transaction ทั้งหมดของ barcode + shelfLocation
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
    const barcode = searchParams.get("barcode");
    const shelfLocation = searchParams.get("shelfLocation");

    if (!barcode) {
      return NextResponse.json(
        { success: false, error: "Barcode is required" },
        { status: 400 }
      );
    }

    // Build where clause
    const where: any = { barcode };

    if (shelfLocation === "null" || shelfLocation === "") {
      where.shelfLocation = null;
    } else if (shelfLocation) {
      where.shelfLocation = shelfLocation;
    }

    // ดึงข้อมูล transactions ทั้งหมด
    const transactions = await prisma.inventory.findMany({
      where,
      orderBy: [
        { transactionDateTime: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        admin: {
          select: {
            name: true,
            username: true,
          },
        },
      },
    });

    // คำนวณผลรวม
    let totalIn = 0;
    let totalOut = 0;

    for (const tx of transactions) {
      const qty = parseFloat(tx.quantity.toString());

      // รองรับทั้งกรณีที่ quantity เป็นค่าบวก (ใช้ action) และค่าลบ (จาก Excel)
      if (tx.action === "IN" || tx.action === "MOVE") {
        totalIn += Math.abs(qty);
      } else if (tx.action === "OUT") {
        totalOut += Math.abs(qty);
      }
    }

    const currentBalance = totalIn - totalOut;

    return NextResponse.json({
      success: true,
      data: {
        barcode,
        name: transactions[0]?.name || "",
        unit: transactions[0]?.unit || "",
        shelfLocation: transactions[0]?.shelfLocation || null,
        summary: {
          totalIn,
          totalOut,
          currentBalance,
          transactionCount: transactions.length,
        },
        transactions,
      },
    });
  } catch (error) {
    console.error("GET /api/inventory/details error:", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
