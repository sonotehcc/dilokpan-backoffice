import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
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

    if (decoded.role !== 'SUPER_ADMIN' && decoded.role !== 'JOB_MANAGER') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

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

    // สร้างข้อมูลตัวอย่าง (เริ่มจากแถว 23)
    const sampleData = [
      [1, 'J35918', 'เก้าอี้ประเดิมขึ้นกับไส่ #B575', 'ชิ้น', 28, 83.58, 2340.24, 21, 11], // A23-I23
      [2, 'J35918', 'เก้าอี้ประเดิมขึ้นกับไส่ #B575', 'ชิ้น', 28, 83.58, 2340.24, 21, 11], // A24-I24  
      [3, 'J35566', 'ไม้กวาด #B1317', 'ชิ้น', 30, 56.70, 1701.00, 21, 11], // A25-I25
      [4, 'J35565', 'ไม้ส้อม #B1316', 'ชิ้น', 100, 1.52, 152.00, 21, 11], // A26-I26
      [5, 'J35924', 'ถุงขยะ #B667', 'ชิ้น', 40, 175.66, 7026.40, 21, 11], // A27-I27
      [6, 'J35563', 'ไม้กวาดพลาสติกพร้อมด้าม #B1304', 'ชิ้น', 100, 16.60, 1660.00, 21, 11], // A28-I28
      [7, 'J35498', 'สแลมลี้ดา 80% 70g. 2x10m. #B021', 'ชิ้น', 40, 117.32, 4692.80, 21, 11], // A29-I29
      [8, 'J35494', 'สแลมสีเขียว 80% 2x10m. #B023', 'ชิ้น', 40, 109.57, 4382.80, 21, 11] // A30-I30
    ];

    // เพิ่มข้อมูลตัวอย่าง ที่แถว 23 (index 22)
    XLSX.utils.sheet_add_aoa(ws, sampleData, { origin: 'A23' });

    // กำหนดความกว้างของคอลัมน์
    const colWidths = [
      { wch: 8 },  // A - ลำดับ
      { wch: 12 }, // B - รหัสสี่ป่วน  
      { wch: 40 }, // C - รายการ
      { wch: 10 }, // D - หน่วยนับ
      { wch: 10 }, // E - จำนวน
      { wch: 12 }, // F - ราคา@
      { wch: 15 }, // G - จำนวนเงิน
      { wch: 10 }, // H - อื่นทาง
      { wch: 10 }, // I - ปลายทาง
      { wch: 8 },  // J
      { wch: 8 },  // K
      { wch: 8 }   // L
    ];
    ws['!cols'] = colWidths;

    // เพิ่ม worksheet เข้า workbook
    XLSX.utils.book_append_sheet(wb, ws, 'รายการงาน');

    // สร้าง sheet สำหรับคำอธิบาย
    const instructionData = [
      { 'คำอธิบาย': 'รูปแบบไฟล์สำหรับนำเข้าข้อมูลงาน' },
      { 'คำอธิบาย': '' },
      { 'คำอธิบาย': 'คอลัมน์ที่จำเป็น:' },
      { 'คำอธิบาย': '• รหัสงาน (ไม่ซ้ำกัน)' },
      { 'คำอธิบาย': '• ชื่องาน' },
      { 'คำอธิบาย': '• จำนวน (ตัวเลข)' },
      { 'คำอธิบาย': '• หน่วย' },
      { 'คำอธิบาย': '• ราคาต่อหน่วย (ตัวเลข)' },
      { 'คำอธิบาย': '• ผู้รับผิดชอบ (ชื่อเล่นของพนักงานที่มีอยู่ในระบบ)' },
      { 'คำอธิบาย': '' },
      { 'คำอธิบาย': 'สถานะที่รองรับ:' },
      { 'คำอธิบาย': '• รอดำเนินการ' },
      { 'คำอธิบาย': '• กำลังดำเนินการ' },
      { 'คำอธิบาย': '• เสร็จสิ้น' },
      { 'คำอธิบาย': '• ยกเลิก' },
      { 'คำอธิบาย': '' },
      { 'คำอธิบาย': 'หมายเหตุ: ราคารวมจะถูกคำนวณอัตโนมัติ' }
    ];

    const instructionWs = XLSX.utils.json_to_sheet(instructionData);
    instructionWs['!cols'] = [{ wch: 50 }];
    XLSX.utils.book_append_sheet(wb, instructionWs, 'คำแนะนำ');

    // สร้าง buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // ส่งไฟล์
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Disposition': 'attachment; filename="job-import-template.xlsx"',
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });

  } catch (error) {
    console.error('Error creating template:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}