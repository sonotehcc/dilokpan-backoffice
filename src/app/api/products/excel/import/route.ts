import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import * as XLSX from 'xlsx';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    // Authentication check
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get file from form data
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Read file
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer);
    const worksheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[worksheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);

    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const row of data) {
      try {
        const rowData = row as any;
        
        // ตรวจสอบว่ามีรหัสสินค้า
        const productCode = rowData['รหัสสินค้า']?.toString().trim();
        if (!productCode) {
          skipped++;
          continue;
        }

        // หาสินค้าที่มีอยู่แล้ว
        const existingProduct = await prisma.product.findUnique({
          where: { code: productCode },
        });

        if (!existingProduct) {
          skipped++;
          errors.push(`รหัสสินค้า ${productCode} ไม่พบในระบบ`);
          continue;
        }

        // เตรียมข้อมูลสำหรับอัปเดต
        const updateData: any = {};

        // อัปเดตเฉพาะฟิลด์ที่มีข้อมูล
        if (rowData['ชื่อสินค้า']) {
          updateData.name = rowData['ชื่อสินค้า'].toString().trim();
        }

        if (rowData['คำอธิบาย']) {
          updateData.description = rowData['คำอธิบาย'].toString().trim();
        }

        if (rowData['ราคาปกติ']) {
          const price = parseFloat(rowData['ราคาปกติ'].toString());
          if (!isNaN(price) && price >= 0) {
            updateData.price = price;
          }
        }

        if (rowData['ราคาสมาชิก']) {
          const memberPrice = parseFloat(rowData['ราคาสมาชิก'].toString());
          if (!isNaN(memberPrice) && memberPrice >= 0) {
            updateData.memberPrice = memberPrice;
          } else if (rowData['ราคาสมาชิก'] === '') {
            updateData.memberPrice = null;
          }
        }

        if (rowData['ราคาโปรโมชั่น']) {
          const promotionPrice = parseFloat(rowData['ราคาโปรโมชั่น'].toString());
          if (!isNaN(promotionPrice) && promotionPrice >= 0) {
            updateData.promotionPrice = promotionPrice;
          } else if (rowData['ราคาโปรโมชั่น'] === '') {
            updateData.promotionPrice = null;
          }
        }

        if (rowData['หน่วย']) {
          updateData.unit = rowData['หน่วย'].toString().trim();
        }

        if (rowData['เงื่อนไขโปรโมชั่น']) {
          updateData.conditionPromotion = rowData['เงื่อนไขโปรโมชั่น'].toString().trim();
        }

        if (rowData['รูปสินค้าหลัก']) {
          updateData.productImage = rowData['รูปสินค้าหลัก'].toString().trim();
        }

        if (rowData['รูปป้ายราคา']) {
          updateData.labelImage = rowData['รูปป้ายราคา'].toString().trim();
        }

        if (rowData['รูปโปรโมชั่น']) {
          updateData.promotionImage = rowData['รูปโปรโมชั่น'].toString().trim();
        }

        if (rowData['สถานะ']) {
          const status = rowData['สถานะ'].toString().trim();
          updateData.isActive = status === 'ใช้งาน';
        }

        // อัปเดตข้อมูลสินค้า
        if (Object.keys(updateData).length > 0) {
          await prisma.product.update({
            where: { code: productCode },
            data: {
              ...updateData,
              updatedAt: new Date(),
            },
          });
          updated++;
        } else {
          skipped++;
        }

      } catch (error) {
        console.error('Error processing row:', error);
        skipped++;
        errors.push(`เกิดข้อผิดพลาดในแถว: ${JSON.stringify(row)}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Import completed',
      updated,
      skipped,
      errors: errors.slice(0, 10), // แสดงแค่ 10 error แรก
    });

  } catch (error) {
    console.error('Import error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}