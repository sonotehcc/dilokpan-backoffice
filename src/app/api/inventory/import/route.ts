import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import * as XLSX from 'xlsx';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

interface JWTPayload {
  adminId: number;
  email: string;
}

export async function POST(request: NextRequest) {
  try {
    // ตรวจสอบ authentication
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    let decoded: JWTPayload;

    try {
      decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch (error) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    // รับไฟล์จาก request
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'ไม่พบไฟล์' }, { status: 400 });
    }

    // อ่านไฟล์ Excel
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (data.length <= 1) {
      return NextResponse.json({ error: 'ไฟล์ไม่มีข้อมูล' }, { status: 400 });
    }

    // ข้ามแถวแรก (header) และประมวลผลข้อมูล
    const rows = data.slice(1);
    let imported = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 2; // +2 เพราะเริ่มที่ row 2 (row 1 คือ header)

      // ตรวจสอบว่าแถวว่างหรือไม่
      if (!row || row.length === 0 || !row[0]) {
        continue;
      }

      const barcode = row[0]?.toString().trim();
      const name = row[1]?.toString().trim();
      const quantity = parseFloat(row[2]?.toString() || '0');
      const unit = row[3]?.toString().trim();
      const shelfLocation = row[4]?.toString().trim() || null;
      const imageUrl = row[5]?.toString().trim() || null;
      const notes = row[6]?.toString().trim() || null;

      // ตรวจสอบข้อมูลที่จำเป็น
      if (!barcode || !name || !quantity || !unit) {
        errors.push(`แถว ${rowNumber}: ข้อมูลไม่ครบถ้วน (ต้องมี barcode, name, quantity, unit)`);
        continue;
      }

      if (quantity <= 0) {
        errors.push(`แถว ${rowNumber}: จำนวนต้องมากกว่า 0`);
        continue;
      }

      try {
        // สร้าง inventory log
        await prisma.inventory.create({
          data: {
            barcode,
            name,
            quantity,
            unit,
            shelfLocation,
            imageUrl,
            action: 'IN',
            notes,
          },
        });

        imported++;
      } catch (error: any) {
        errors.push(`แถว ${rowNumber}: ${error.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      imported,
      errors: errors.length > 0 ? errors : undefined,
      message: `นำเข้าสำเร็จ ${imported} รายการ${errors.length > 0 ? `, พบข้อผิดพลาด ${errors.length} รายการ` : ''}`,
    });

  } catch (error: any) {
    console.error('Error importing inventory:', error);
    return NextResponse.json(
      { error: error.message || 'เกิดข้อผิดพลาดในการนำเข้าข้อมูล' },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}
