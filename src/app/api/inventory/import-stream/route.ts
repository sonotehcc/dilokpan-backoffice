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

            // กรองเอาแค่ค่าที่ไม่ว่างออกมา (ข้าม empty items)
            const nonEmptyValues = row.filter((cell: any) => {
              return cell !== null && cell !== undefined && cell !== '';
            });

            // ถ้ามีข้อมูลน้อยกว่า 5 คอลัมน์ที่จำเป็น (barcode, transaction, quantity, unit, name) ให้ใช้วิธีเดิม
            let barcode, transaction, quantity, unit, name, shelfLocation, notes, imageUrl;

            if (nonEmptyValues.length >= 5) {
              // ใช้ข้อมูลที่กรองแล้ว
              barcode = nonEmptyValues[0]?.toString().trim() || '';
              transaction = nonEmptyValues[1]?.toString().trim() || null;
              quantity = parseFloat(nonEmptyValues[2]?.toString() || '0');
              unit = nonEmptyValues[3]?.toString().trim() || '';
              name = nonEmptyValues[4]?.toString().trim() || '';
              shelfLocation = nonEmptyValues[5]?.toString().trim() || null;
              notes = nonEmptyValues[6]?.toString().trim() || null;
              imageUrl = nonEmptyValues[7]?.toString().trim() || null;

              // Debug: ถ้ายังขาด name หรือ unit ให้ log ออกมา
              if (!name || !unit) {
                console.log(`Row ${rowNumber} after filter:`, {
                  nonEmptyLength: nonEmptyValues.length,
                  nonEmptyValues: nonEmptyValues.slice(0, 8),
                  parsed: { barcode, transaction, quantity, unit, name, shelfLocation },
                });
              }
            } else {
              // ใช้ตำแหน่งแบบเดิม (สำหรับไฟล์ที่มีโครงสร้างถูกต้อง)
              barcode = row[0]?.toString().trim() || '';
              transaction = row[1]?.toString().trim() || null;
              quantity = parseFloat(row[2]?.toString() || '0');
              unit = row[3]?.toString().trim() || '';
              name = row[4]?.toString().trim() || '';
              shelfLocation = row[5]?.toString().trim() || null;
              notes = row[6]?.toString().trim() || null;
              imageUrl = row[7]?.toString().trim() || null;
            }

            // ตรวจสอบว่า notes เป็น URL รูปภาพหรือไม่ ถ้าใช่ให้ย้ายไป imageUrl
            // และถ้า imageUrl ว่างให้ใช้ notes เป็น imageUrl แทน
            if (notes && (notes.startsWith('http://') || notes.startsWith('https://')) && !imageUrl) {
              imageUrl = notes;
              notes = null;
            }

            // ถอด action จาก transaction format (in/out/move)
            let action: 'IN' | 'OUT' | 'MOVE' = 'IN'; // default
            if (transaction) {
              const lowerTransaction = transaction.toLowerCase();
              if (lowerTransaction.startsWith('out')) {
                action = 'OUT';
              } else if (lowerTransaction.startsWith('move')) {
                action = 'MOVE';
              } else if (lowerTransaction.startsWith('in')) {
                action = 'IN';
              }
            }

            // ตรวจสอบข้อมูลที่จำเป็น
            if (!barcode || !name || !unit) {
              const missingFields = [];
              if (!barcode) missingFields.push('barcode');
              if (!name) missingFields.push('name');
              if (!unit) missingFields.push('unit');
              errors.push(`แถว ${rowNumber}: ข้อมูลไม่ครบถ้วน (ไม่มี: ${missingFields.join(', ')})`);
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

            // เตรียมข้อมูลสำหรับบันทึก
            let fromLoc = null;
            let toLoc = null;

            // สำหรับ MOVE: แยก fromLocation -> toLocation จาก notes (ถ้ามี)
            if (action === 'MOVE' && notes) {
              // รูปแบบ notes อาจเป็น "A1 -> B2" หรือ "A1 → B2"
              const movePattern = /^(.+?)\s*[-→>]+\s*(.+)$/;
              const match = notes.match(movePattern);

              if (match) {
                fromLoc = match[1].trim();
                toLoc = match[2].trim();
                // ถ้าแยกได้แล้ว ให้ notes เป็น null (ไม่ซ้ำกับตำแหน่ง)
                notes = null;
              }
            }

            // เพิ่มข้อมูลเข้า batch
            batch.push({
              barcode,
              name,
              quantity,
              unit,
              shelfLocation, // เก็บค่าจาก column F ตรงๆ สำหรับทุก action (IN/OUT/MOVE)
              imageUrl,
              action,
              fromLocation: fromLoc, // มีแค่ MOVE (ถ้ามี notes แบบ "A -> B")
              toLocation: toLoc,     // มีแค่ MOVE (ถ้ามี notes แบบ "A -> B")
              notes: notes,          // ไม่ใส่ transaction ซ้ำ
              transactionDateTime: transaction,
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
                for (let batchIndex = 0; batchIndex < batch.length; batchIndex++) {
                  const item = batch[batchIndex];
                  const itemRowNumber = i - batch.length + batchIndex + 2;
                  try {
                    await prisma.inventory.create({ data: item });
                    imported++;
                  } catch (itemError: any) {
                    const errorMsg = itemError.message || 'ไม่ทราบสาเหตุ';
                    errors.push(`แถว ${itemRowNumber} (${item.barcode}): ${errorMsg}`);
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
