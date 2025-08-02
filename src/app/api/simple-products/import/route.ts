import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import * as XLSX from "xlsx";
import { setProgress } from "../import-progress/route";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";
const BATCH_SIZE = 500; // ลดขนาด batch เพื่อหลีกเลี่ยง timeout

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
    const sessionId = formData.get("sessionId") as string || `import-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // ตรวจสอบขนาดไฟล์ (จำกัดที่ 50MB)
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ 
        error: "ไฟล์ใหญ่เกินไป กรุณาใช้ไฟล์ที่มีขนาดไม่เกิน 50MB" 
      }, { status: 400 });
    }

    // Initialize progress
    console.log('Initializing progress for session:', sessionId);
    setProgress(sessionId, 0, "กำลังอ่านไฟล์ Excel...");

    // Read Excel file
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(worksheet);

    console.log(`Starting import process for ${data.length} rows`);
    setProgress(sessionId, 5, `พบข้อมูล ${data.length} รายการ กำลังเตรียมประมวลผล...`);

    if (data.length === 0) {
      setProgress(sessionId, 100, "ไฟล์ว่างเปล่า", true, { error: "ไฟล์ว่างเปล่า" });
      return NextResponse.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
    }

    // เตือนถ้าข้อมูลเยอะมาก
    if (data.length > 100000) {
      console.log(`Large dataset detected: ${data.length} rows`);
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    // ประมวลผลแบบ batch เพื่อหลีกเลี่ยง memory overflow
    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      const batch = data.slice(i, i + BATCH_SIZE);
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(data.length / BATCH_SIZE);
      const progressPercent = Math.round(10 + (i / data.length) * 85); // 10-95% for processing
      
      setProgress(sessionId, progressPercent, `กำลังประมวลผล batch ${batchNumber}/${totalBatches} (${progressPercent}%)`);
      console.log(`Processing batch ${batchNumber}/${totalBatches} (${batch.length} items) - ${progressPercent}%`);

      // เตรียมข้อมูลสำหรับ batch
      const validItems: Array<{code: string, name: string, unit: string, price?: number, memberPrice?: number}> = [];
      
      for (const row of batch) {
        try {
          const rowData = row as any;

          // ตรวจสอบว่ามีข้อมูลครบ
          const code = rowData["บาร์โค้ด"]?.toString().trim();
          const name = rowData["ชื่อ"]?.toString().trim();
          const unit = rowData["หน่วย"]?.toString().trim() || "ชิ้น"; // กำหนดค่าเริ่มต้นเป็น "ชิ้น"

          if (!code || !name || !unit) {
            skipped++;
            if (errors.length < 50) { // จำกัด error log
              errors.push(`แถว ${i + validItems.length + 1}: ข้อมูลไม่ครบถ้วน`);
            }
            continue;
          }

          // ประมวลผลราคา (optional)
          let price: number | undefined;
          if (rowData["ราคาปกติ"]) {
            const priceValue = parseFloat(rowData["ราคาปกติ"].toString());
            if (!isNaN(priceValue) && priceValue >= 0) {
              price = priceValue;
            }
          }

          // ประมวลผลราคาสมาชิก (optional)
          let memberPrice: number | undefined;
          if (rowData["ราคาสมาชิก"]) {
            const memberPriceValue = parseFloat(rowData["ราคาสมาชิก"].toString());
            if (!isNaN(memberPriceValue) && memberPriceValue >= 0) {
              memberPrice = memberPriceValue;
            }
          }

          validItems.push({ code, name, unit, price, memberPrice });
        } catch (error) {
          skipped++;
          if (errors.length < 50) {
            errors.push(`แถว ${i + validItems.length + 1}: รูปแบบข้อมูลไม่ถูกต้อง`);
          }
        }
      }

      if (validItems.length === 0) continue;

      // ใช้ transaction เพื่อประสิทธิภาพ (with retry)
      let retryCount = 0;
      const maxRetries = 3;
      
      while (retryCount < maxRetries) {
        try {
          await prisma.$transaction(async (tx) => {
          // ดึงข้อมูลที่มีอยู่แล้วในฐานข้อมูล
          const existingCodes = validItems.map(item => item.code);
          const existingProducts = await tx.simpleProduct.findMany({
            where: { 
              code: { in: existingCodes } 
            },
            select: { id: true, code: true }
          });

          const existingCodeMap = new Map(
            existingProducts.map(p => [p.code, p.id])
          );

          // แยกข้อมูลที่ต้อง create และ update
          const toCreate: Array<{code: string, name: string, unit: string, price?: number, memberPrice?: number}> = [];
          const toUpdate: Array<{id: number, name: string, unit: string, price?: number, memberPrice?: number}> = [];

          for (const item of validItems) {
            const existingId = existingCodeMap.get(item.code);
            if (existingId) {
              toUpdate.push({
                id: existingId,
                name: item.name,
                unit: item.unit,
                price: item.price,
                memberPrice: item.memberPrice
              });
            } else {
              toCreate.push(item);
            }
          }

          // Bulk create ใหม่
          if (toCreate.length > 0) {
            await tx.simpleProduct.createMany({
              data: toCreate
            });
            created += toCreate.length;
          }

          // Bulk update (ทำทีละตัวเพราะ Prisma ไม่รองรับ updateMany กับ different data)
          for (const item of toUpdate) {
            await tx.simpleProduct.update({
              where: { id: item.id },
              data: { 
                name: item.name, 
                unit: item.unit,
                price: item.price,
                memberPrice: item.memberPrice,
                updatedAt: new Date()
              }
            });
          }
          updated += toUpdate.length;
          }, {
            timeout: 60000, // 60 seconds timeout
          });

          const currentPercent = Math.round(10 + ((i + batch.length) / data.length) * 85);
          setProgress(sessionId, currentPercent, `เสร็จสิ้น batch ${batchNumber}/${totalBatches} (+${validItems.length} รายการ)`);
          console.log(`Batch ${batchNumber} completed: +${validItems.length} items`);
          break; // Success, exit retry loop
          
        } catch (error) {
          retryCount++;
          console.error(`Error in batch ${batchNumber} (attempt ${retryCount}):`, error);
          
          if (retryCount >= maxRetries) {
            skipped += validItems.length;
            if (errors.length < 50) {
              errors.push(`Batch ${batchNumber}: เกิดข้อผิดพลาดในการบันทึกข้อมูล (${maxRetries} ครั้ง)`);
            }
            break;
          } else {
            // Wait before retry
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
            console.log(`Retrying batch ${batchNumber}...`);
          }
        }
      }
    }

    console.log(`Import completed: created=${created}, updated=${updated}, skipped=${skipped}`);

    const result = {
      success: true,
      message: "Import completed successfully",
      created,
      updated,
      skipped,
      totalProcessed: data.length,
      errors: errors.slice(0, 20), // แสดง 20 error แรก
      sessionId
    };

    setProgress(sessionId, 100, "เสร็จสิ้นการ Import", true, result);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Import error:", error);
    // Set error progress if sessionId exists
    try {
      const formData = await request.formData();
      const sessionId = formData.get("sessionId") as string;
      if (sessionId) {
        setProgress(sessionId, 100, "เกิดข้อผิดพลาดในการ Import", true, { error: "เกิดข้อผิดพลาดในการ Import ข้อมูล" });
      }
    } catch {}
    
    return NextResponse.json({ 
      error: "เกิดข้อผิดพลาดในการ Import ข้อมูล" 
    }, { status: 500 });
  }
}
