import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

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

// POST /api/inventory/move - ย้ายสินค้าไปตำแหน่งใหม่ (สร้าง log ใหม่)
export async function POST(request: NextRequest) {
  try {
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

    const { barcode, name, quantity, unit, fromLocation, toLocation, imageUrl, notes } = await request.json();

    if (!barcode || !name || quantity === undefined || !unit || !toLocation) {
      return NextResponse.json(
        { success: false, error: "barcode, name, quantity, unit, and toLocation are required" },
        { status: 400 }
      );
    }

    const quantityNum = parseFloat(quantity);
    if (quantityNum <= 0) {
      return NextResponse.json(
        { success: false, error: "Quantity must be greater than 0" },
        { status: 400 }
      );
    }

    // สร้าง log การย้ายสินค้า (action = MOVE)
    const newLog = await prisma.inventory.create({
      data: {
        barcode: barcode.trim(),
        name: name.trim(),
        quantity: quantityNum,
        unit: unit.trim(),
        shelfLocation: toLocation.trim(), // ตำแหน่งใหม่
        fromLocation: fromLocation?.trim() || null, // ตำแหน่งเดิม
        toLocation: toLocation.trim(), // ตำแหน่งใหม่
        imageUrl: imageUrl?.trim() || null,
        action: "MOVE", // การกระทำ: ย้าย
        notes: notes?.trim() || null,
        adminId: user.id,
      },
    });

    return NextResponse.json({ success: true, data: newLog });
  } catch (error: any) {
    console.error("POST /api/inventory/move error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
