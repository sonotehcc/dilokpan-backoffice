import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import * as XLSX from "xlsx";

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

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Read Excel file
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(worksheet);

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const row of data) {
      try {
        const rowData = row as any;

        // ตรวจสอบว่ามีข้อมูลครบ
        const code = rowData["รหัสซื้อขาย"]?.toString().trim();
        const name = rowData["ชื่อ"]?.toString().trim();
        const unit = rowData["หน่วย"]?.toString().trim();

        if (!code || !name || !unit) {
          skipped++;
          errors.push(`ข้อมูลไม่ครบถ้วน: ${JSON.stringify(rowData)}`);
          continue;
        }

        // ตรวจสอบว่ามีสินค้าอยู่แล้วหรือไม่
        const existingProduct = await prisma.simpleProduct.findFirst({
          where: { code },
        });

        if (existingProduct) {
          // อัปเดตข้อมูลที่มีอยู่
          await prisma.simpleProduct.update({
            where: { id: existingProduct.id },
            data: {
              name,
              unit,
              updatedAt: new Date(),
            },
          });
          updated++;
        } else {
          // สร้างใหม่
          await prisma.simpleProduct.create({
            data: {
              code,
              name,
              unit,
            },
          });
          created++;
        }
      } catch (error) {
        console.error("Error processing row:", error);
        skipped++;
        errors.push(`เกิดข้อผิดพลาดในแถว: ${JSON.stringify(row)}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Import completed",
      created,
      updated,
      skipped,
      errors: errors.slice(0, 10), // แสดงแค่ 10 error แรก
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "Import failed" }, { status: 500 });
  }
}
