import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import prisma from '@/lib/prisma';
import * as XLSX from 'xlsx';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch (error) {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (decoded.role !== 'SUPER_ADMIN' && decoded.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    // ดึงข้อมูลงานทั้งหมด
    const jobs = await prisma.jobOrder.findMany({
      include: {
        assignee: {
          select: {
            firstName: true,
            lastName: true,
            nickname: true,
            department: {
              select: {
                name: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // สร้าง workbook และ worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([]);

    // สร้างหัวตาราง (แถว 20)
    const headers = [
      '', // A20
      'ลำดับ', // B20
      'รหัสสี่ป่วน', // C20 
      'รายการ', // D20
      'หน่วยนับ', // E20
      'จำนวน', // F20
      'ราคา@', // G20
      'จำนวนเงิน', // H20
      'อื่นทาง', // I20
      'ปลายทาง', // J20
      '', '', // K20, L20
    ];
    
    // เพิ่มหัวตาราง ที่แถว 20 (index 19)
    XLSX.utils.sheet_add_aoa(ws, [headers], { origin: 'A20' });

    // แปลงข้อมูลงานเป็น format ที่ต้องการ (เริ่มจากแถว 23)
    const exportData = jobs.map((job, index) => [
      index + 1, // ลำดับ (A)
      job.code, // รหัสสี่ป่วน (B)
      job.name, // รายการ (C)
      job.unit, // หน่วยนับ (D)
      job.quantity, // จำนวน (E)
      parseFloat(job.pricePerUnit.toString()), // ราคา@ (F)
      parseFloat(job.totalPrice.toString()), // จำนวนเงิน (G)
      job.assignee?.department?.name || 'ไม่ระบุ', // อื่นทาง (H)
      job.assignee?.nickname || 'ไม่ระบุ', // ปลายทาง (I)
    ]);

    // เพิ่มข้อมูล ที่แถว 23 (index 22)
    XLSX.utils.sheet_add_aoa(ws, exportData, { origin: 'A23' });

    // กำหนดความกว้างของคอลัมน์
    const colWidths = [
      { wch: 8 },  // A - ลำดับ
      { wch: 12 }, // B - รหัสสี่ป่วน  
      { wch: 40 }, // C - รายการ
      { wch: 10 }, // D - หน่วยนับ
      { wch: 10 }, // E - จำนวน
      { wch: 12 }, // F - ราคา@
      { wch: 15 }, // G - จำนวนเงิน
      { wch: 15 }, // H - อื่นทาง
      { wch: 15 }, // I - ปลายทาง
      { wch: 8 },  // J
      { wch: 8 },  // K
      { wch: 8 }   // L
    ];
    ws['!cols'] = colWidths;

    // เพิ่ม worksheet เข้า workbook
    XLSX.utils.book_append_sheet(wb, ws, 'รายการงาน');

    // สร้าง buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // ส่งไฟล์
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Disposition': `attachment; filename="jobs-export-${new Date().toISOString().split('T')[0]}.xlsx"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });

  } catch (error) {
    console.error('Error exporting jobs:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}