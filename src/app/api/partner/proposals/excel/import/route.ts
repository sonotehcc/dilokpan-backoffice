import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import * as XLSX from 'xlsx';
import jwt from 'jsonwebtoken';
import { setProgress } from '@/lib/progress-store';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';
const BATCH_SIZE = 200;

const REQUIRED_COLUMNS = ['ชื่อสินค้า', 'หน่วย', 'ราคา', 'จำนวนต่อกล่อง', 'จำนวนขั้นต่ำต่อออเดอร์'];

function verifyPartnerToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.substring(7), JWT_SECRET) as any;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const partner = await prisma.partner.findUnique({ where: { id: user.id } });
    if (!partner) {
      return NextResponse.json({ error: 'ไม่พบข้อมูลคู่ค้า' }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const sessionId = (formData.get('sessionId') as string) || `import-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

    if (!file) {
      return NextResponse.json({ error: 'ไม่พบไฟล์' }, { status: 400 });
    }

    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ error: 'ไฟล์ใหญ่เกินไป กรุณาใช้ไฟล์ที่มีขนาดไม่เกิน 50MB' }, { status: 400 });
    }

    setProgress(sessionId, 0, 'กำลังอ่านไฟล์ Excel...');

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(worksheet);

    if (data.length === 0) {
      setProgress(sessionId, 100, 'ไฟล์ว่างเปล่า', true, { error: 'ไฟล์ว่างเปล่า' });
      return NextResponse.json({ error: 'ไฟล์ว่างเปล่า' }, { status: 400 });
    }

    // ตรวจสอบ required columns
    const firstRow = data[0] as any;
    const missingCols = REQUIRED_COLUMNS.filter((col) => !(col in firstRow));
    if (missingCols.length > 0) {
      const msg = `คอลัมน์ที่ขาด: ${missingCols.join(', ')}`;
      setProgress(sessionId, 100, msg, true, { error: msg });
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    setProgress(sessionId, 5, `พบข้อมูล ${data.length} รายการ กำลังเตรียมประมวลผล...`);

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];
    let processedCount = 0;

    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      const batch = data.slice(i, i + BATCH_SIZE);
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(data.length / BATCH_SIZE);
      const progressPercent = Math.round(10 + (i / data.length) * 85);

      setProgress(sessionId, progressPercent, `กำลังประมวลผล batch ${batchNumber}/${totalBatches}`);

      for (const row of batch) {
        try {
          processedCount++;
          const r = row as any;

          const name = r['ชื่อสินค้า']?.toString().trim();
          const unit = r['หน่วย']?.toString().trim();
          const priceRaw = r['ราคา'];
          const qtyPerBox = r['จำนวนต่อกล่อง'];
          const minOrder = r['จำนวนขั้นต่ำต่อออเดอร์'];

          if (!name || !unit) {
            skipped++;
            if (errors.length < 50) errors.push(`แถว ${processedCount}: ชื่อสินค้าหรือหน่วยว่างเปล่า`);
            continue;
          }

          const price = parseFloat(String(priceRaw));
          const quantityPerBox = parseInt(String(qtyPerBox));
          const minOrderQuantity = parseInt(String(minOrder));

          if (isNaN(price) || price < 0) {
            skipped++;
            if (errors.length < 50) errors.push(`แถว ${processedCount} (${name}): ราคาไม่ถูกต้อง`);
            continue;
          }

          if (isNaN(quantityPerBox) || quantityPerBox < 1) {
            skipped++;
            if (errors.length < 50) errors.push(`แถว ${processedCount} (${name}): จำนวนต่อกล่องไม่ถูกต้อง`);
            continue;
          }

          if (isNaN(minOrderQuantity) || minOrderQuantity < 1) {
            skipped++;
            if (errors.length < 50) errors.push(`แถว ${processedCount} (${name}): จำนวนขั้นต่ำไม่ถูกต้อง`);
            continue;
          }

          const barcode = r['บาร์โค้ด'] ? String(r['บาร์โค้ด']).trim() || null : null;
          const promotion = r['โปรโมชั่น'] ? String(r['โปรโมชั่น']).trim() || null : null;

          await prisma.partnerProduct.create({
            data: {
              partnerId: partner.id,
              name,
              barcode,
              unit,
              price,
              promotion,
              quantityPerBox,
              minOrderQuantity,
              imageUrls: [],
              status: 'UNDER_REVIEW',
            },
          });

          created++;
        } catch (error) {
          skipped++;
          if (errors.length < 50) {
            errors.push(`แถว ${processedCount}: ${(error as Error).message}`);
          }
        }
      }

      const currentPercent = Math.round(10 + ((i + batch.length) / data.length) * 85);
      setProgress(sessionId, currentPercent, `เสร็จสิ้น batch ${batchNumber}/${totalBatches}`);
    }

    const result = {
      success: true,
      created,
      skipped,
      totalProcessed: data.length,
      errors: errors.slice(0, 20),
      sessionId,
    };

    setProgress(sessionId, 100, 'เสร็จสิ้นการ Import', true, result);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการ Import ข้อมูล' }, { status: 500 });
  }
}
