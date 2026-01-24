import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import * as XLSX from 'xlsx';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

interface JWTPayload {
  adminId: number;
  email: string;
}

interface ParsedTransaction {
  action: 'IN' | 'OUT' | 'MOVE';
  datetimeString: string;
  transactionId: string; // transaction ID without quantity (e.g., in256901021757)
  quantity: number;
}

interface ParseResult {
  success: boolean;
  data?: ParsedTransaction;
  error?: string;
}

/**
 * Parse transaction format: {action}{YYYYMMDDHHmm}-{quantity}
 * Returns the original transaction string for storage
 */
function parseTransactionFormat(text: string): ParseResult {
  const trimmed = text.trim();
  const regex = /^(in|out|move)(\d{12})-([-]?\d+(?:\.\d+)?)$/i;
  const match = trimmed.match(regex);

  if (!match) {
    return {
      success: false,
      error: 'รูปแบบไม่ถูกต้อง ต้องเป็น: {action}{YYYYMMDDHHmm}-{quantity}'
    };
  }

  const actionRaw = match[1].toUpperCase() as 'IN' | 'OUT' | 'MOVE';
  const datetimeStr = match[2];
  const quantityStr = match[3];

  if (!['IN', 'OUT', 'MOVE'].includes(actionRaw)) {
    return { success: false, error: `Action ไม่ถูกต้อง: ${actionRaw}` };
  }

  const yearBE = parseInt(datetimeStr.substring(0, 4));
  const month = parseInt(datetimeStr.substring(4, 6));
  const day = parseInt(datetimeStr.substring(6, 8));
  const hour = parseInt(datetimeStr.substring(8, 10));
  const minute = parseInt(datetimeStr.substring(10, 12));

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

  let quantity = parseFloat(quantityStr);
  if (isNaN(quantity)) {
    return { success: false, error: `จำนวนไม่ถูกต้อง: ${quantityStr}` };
  }

  // ถ้า action เป็น OUT และ quantity เป็นบวก ให้เปลี่ยนเป็นลบ
  if (actionRaw === 'OUT' && quantity > 0) {
    quantity = -quantity;
  }
  // ถ้า action เป็น IN และ quantity เป็นลบ ให้เปลี่ยนเป็นบวก
  if (actionRaw === 'IN' && quantity < 0) {
    quantity = Math.abs(quantity);
  }

  // สร้าง transaction ID โดยตัด -{quantity} ออก
  const transactionId = `${actionRaw.toLowerCase()}${datetimeStr}`;

  return {
    success: true,
    data: { action: actionRaw, datetimeString: trimmed, transactionId, quantity }
  };
}

export async function POST(request: NextRequest) {
  // ตรวจสอบ authentication
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return new Response('Unauthorized', { status: 401 });
  }

  const token = authHeader.substring(7);
  let decoded: JWTPayload;

  try {
    decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    return new Response('Invalid token', { status: 401 });
  }

  try {
    // รับไฟล์จาก request
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return new Response('ไม่พบไฟล์', { status: 400 });
    }

    // อ่านไฟล์ Excel
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (data.length <= 1) {
      return new Response('ไฟล์ไม่มีข้อมูล', { status: 400 });
    }

    const rows = data.slice(1);
    const totalRows = rows.length;

    // สร้าง ReadableStream สำหรับส่ง progress
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let imported = 0;
        const errors: string[] = [];
        const BATCH_SIZE = 100; // Process in batches of 100
        let batch: any[] = [];

        const sendProgress = (progress: any) => {
          const message = `data: ${JSON.stringify(progress)}\n\n`;
          controller.enqueue(encoder.encode(message));
        };

        try {
          // ลบข้อมูลเก่าทั้งหมดก่อน import (truncate)
          await prisma.inventory.deleteMany({});
          sendProgress({
            type: 'progress',
            current: 0,
            total: totalRows,
            imported: 0,
            errors: 0,
            percentage: 0,
            message: 'ล้างข้อมูลเก่าเรียบร้อย กำลังเริ่มนำเข้า...'
          });

          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const rowNumber = i + 2;

            // ตรวจสอบว่าแถวว่างหรือไม่
            if (!row || row.length === 0 || !row[0]) {
              continue;
            }

            const barcode = row[0]?.toString().trim();
            const transactionFormat = row[1]?.toString().trim() || null;
            const quantityFromColumn = parseFloat(row[2]?.toString() || '0');
            const unit = row[3]?.toString().trim();
            const name = row[4]?.toString().trim();
            const shelfLocation = row[5]?.toString().trim() || null;
            const notes = row[6]?.toString().trim() || null;
            const imageUrl = row[7]?.toString().trim() || null;

            // Parse transaction format
            let parsedAction: 'IN' | 'OUT' | 'MOVE' = 'IN';
            let parsedTransactionId: string | null = null;
            let finalQuantity: number = quantityFromColumn;

            // ถ้ามี transaction format ให้ใช้ quantity จาก transaction แทน
            if (transactionFormat) {
              const parseResult = parseTransactionFormat(transactionFormat);
              if (parseResult.success && parseResult.data) {
                parsedAction = parseResult.data.action;
                parsedTransactionId = parseResult.data.transactionId; // เก็บเฉพาะ transaction ID (ไม่มี quantity)
                finalQuantity = parseResult.data.quantity; // ใช้ quantity จาก transaction
              } else {
                console.warn(`Row ${rowNumber}: ${parseResult.error}`);
                // ถ้า parse ไม่สำเร็จ ให้ใช้ quantity จากคอลัมน์ 3
                finalQuantity = quantityFromColumn;
              }
            }

            // ตรวจสอบข้อมูลที่จำเป็น
            if (!barcode || !name || !unit) {
              errors.push(`แถว ${rowNumber}: ข้อมูลไม่ครบถ้วน (ต้องมี barcode, name, unit)`);
              sendProgress({
                type: 'progress',
                current: i + 1,
                total: totalRows,
                imported,
                errors: errors.length,
                percentage: Math.round(((i + 1) / totalRows) * 100)
              });
              continue;
            }

            // เพิ่มข้อมูลเข้า batch
            batch.push({
              barcode,
              name,
              quantity: finalQuantity,
              unit,
              shelfLocation,
              imageUrl,
              action: parsedAction,
              notes,
              transactionDateTime: parsedTransactionId,
            });

            // เมื่อ batch เต็มหรือเป็น row สุดท้าย ให้ insert
            if (batch.length >= BATCH_SIZE || i === rows.length - 1) {
              try {
                await prisma.inventory.createMany({
                  data: batch,
                  skipDuplicates: false,
                });
                imported += batch.length;
              } catch (error: any) {
                // ถ้า batch insert ล้มเหลว ให้ทำทีละรายการ
                for (const item of batch) {
                  try {
                    await prisma.inventory.create({ data: item });
                    imported++;
                  } catch (itemError: any) {
                    errors.push(`แถว ${rowNumber}: ${itemError.message}`);
                  }
                }
              }
              batch = [];
            }

            // ส่ง progress ทุก 50 rows หรือ row สุดท้าย
            if ((i + 1) % 50 === 0 || i === rows.length - 1) {
              sendProgress({
                type: 'progress',
                current: i + 1,
                total: totalRows,
                imported,
                errors: errors.length,
                percentage: Math.round(((i + 1) / totalRows) * 100)
              });
            }
          }

          // ส่งข้อความเสร็จสิ้น
          sendProgress({
            type: 'complete',
            imported,
            errors: errors.length > 0 ? errors : undefined,
            message: `นำเข้าสำเร็จ ${imported} รายการ${errors.length > 0 ? `, พบข้อผิดพลาด ${errors.length} รายการ` : ''}`,
          });

        } catch (error: any) {
          sendProgress({
            type: 'error',
            error: error.message || 'เกิดข้อผิดพลาดในการนำเข้าข้อมูล'
          });
        } finally {
          await prisma.$disconnect();
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error: any) {
    console.error('Error importing inventory:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'เกิดข้อผิดพลาดในการนำเข้าข้อมูล' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
