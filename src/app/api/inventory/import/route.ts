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

interface ParsedTransaction {
  action: 'IN' | 'OUT' | 'MOVE';
  datetime: Date;
  quantity: number;
}

interface ParseResult {
  success: boolean;
  data?: ParsedTransaction;
  error?: string;
}

/**
 * Parse transaction format: {action}{YYYYMMDDHHmm}-{quantity}
 * Examples: in256901112319-28, out256901112329-93, move256901102026-15
 */
function parseTransactionFormat(text: string): ParseResult {
  const trimmed = text.trim();

  // Regex: (in|out|move)(\d{12})-(-?\d+(?:\.\d+)?)
  const regex = /^(in|out|move)(\d{12})-([-]?\d+(?:\.\d+)?)$/i;
  const match = trimmed.match(regex);

  if (!match) {
    return {
      success: false,
      error: 'รูปแบบไม่ถูกต้อง ต้องเป็น: {action}{YYYYMMDDHHmm}-{quantity}'
    };
  }

  const actionRaw = match[1].toUpperCase() as 'IN' | 'OUT' | 'MOVE';
  const datetimeStr = match[2]; // YYYYMMDDHHmm
  const quantityStr = match[3];

  // Validate action
  if (!['IN', 'OUT', 'MOVE'].includes(actionRaw)) {
    return { success: false, error: `Action ไม่ถูกต้อง: ${actionRaw}` };
  }

  // Parse datetime components
  const yearBE = parseInt(datetimeStr.substring(0, 4)); // พ.ศ.
  const month = parseInt(datetimeStr.substring(4, 6));
  const day = parseInt(datetimeStr.substring(6, 8));
  const hour = parseInt(datetimeStr.substring(8, 10));
  const minute = parseInt(datetimeStr.substring(10, 12));

  // Validate ranges
  if (yearBE < 2500 || yearBE > 2600) {
    return { success: false, error: `ปี พ.ศ. ไม่ถูกต้อง: ${yearBE}` };
  }
  if (month < 1 || month > 12) {
    return { success: false, error: `เดือนไม่ถูกต้อง: ${month}` };
  }
  if (day < 1 || day > 31) {
    return { success: false, error: `วันไม่ถูกต้อง: ${day}` };
  }
  if (hour < 0 || hour > 23) {
    return { success: false, error: `ชั่วโมงไม่ถูกต้อง: ${hour}` };
  }
  if (minute < 0 || minute > 59) {
    return { success: false, error: `นาทีไม่ถูกต้อง: ${minute}` };
  }

  // Convert Buddhist Era to Anno Domini (พ.ศ. → ค.ศ.)
  const yearAD = yearBE - 543;

  // Create Date object
  const datetime = new Date(yearAD, month - 1, day, hour, minute);

  // Validate date exists (handles Feb 30, etc.)
  if (isNaN(datetime.getTime())) {
    return { success: false, error: `วันที่ไม่ถูกต้อง: ${yearBE}/${month}/${day}` };
  }

  // Parse quantity (keep negative values)
  const quantity = parseFloat(quantityStr);
  if (isNaN(quantity)) {
    return { success: false, error: `จำนวนไม่ถูกต้อง: ${quantityStr}` };
  }

  return {
    success: true,
    data: { action: actionRaw, datetime, quantity }
  };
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

      // New column order: barcode, transaction, quantity, unit, name, shelfLocation, notes, imageUrl
      const barcode = row[0]?.toString().trim();
      const transactionFormat = row[1]?.toString().trim() || null;
      const quantity = parseFloat(row[2]?.toString() || '0');
      const unit = row[3]?.toString().trim();
      const name = row[4]?.toString().trim();
      const shelfLocation = row[5]?.toString().trim() || null;
      const notes = row[6]?.toString().trim() || null;
      const imageUrl = row[7]?.toString().trim() || null;

      // Parse transaction format if provided
      let parsedAction: 'IN' | 'OUT' | 'MOVE' = 'IN'; // Default
      let parsedDateTime: Date | null = null;
      let finalQuantity: number = quantity;

      if (transactionFormat) {
        const parseResult = parseTransactionFormat(transactionFormat);

        if (parseResult.success && parseResult.data) {
          parsedAction = parseResult.data.action;
          parsedDateTime = parseResult.data.datetime;
          finalQuantity = parseResult.data.quantity; // Use quantity from transaction format
        } else {
          // Warning: Cannot parse, use default values
          console.warn(`Row ${rowNumber}: ${parseResult.error}`);
        }
      }

      // ตรวจสอบข้อมูลที่จำเป็น
      if (!barcode || !name || !unit) {
        errors.push(`แถว ${rowNumber}: ข้อมูลไม่ครบถ้วน (ต้องมี barcode, name, unit)`);
        continue;
      }

      // Allow zero or negative quantities (removed the > 0 check)

      try {
        // สร้าง inventory log
        await prisma.inventory.create({
          data: {
            barcode,
            name,
            quantity: finalQuantity, // Use parsed quantity (supports negative)
            unit,
            shelfLocation,
            imageUrl,
            action: parsedAction, // Use parsed action instead of hardcoded 'IN'
            notes,
            transactionDateTime: parsedDateTime, // NEW: Store parsed datetime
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
