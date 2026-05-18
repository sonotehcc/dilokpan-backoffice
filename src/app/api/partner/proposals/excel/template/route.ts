import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyPartnerToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.substring(7), JWT_SECRET) as any;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const user = verifyPartnerToken(request);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const workbook = XLSX.utils.book_new();

  // Sheet 1: แบบฟอร์ม
  const formData = [
    {
      'ชื่อสินค้า': 'น้ำดื่มตราดิโลก 600ml',
      'บาร์โค้ด': '8850999123456',
      'หน่วย': 'แพ็ค',
      'ราคา': 120,
      'โปรโมชั่น': 'ซื้อ 10 แถม 1',
      'จำนวนต่อกล่อง': 12,
      'จำนวนขั้นต่ำต่อออเดอร์': 5,
    },
  ];

  const formSheet = XLSX.utils.json_to_sheet(formData);
  formSheet['!cols'] = [
    { wch: 30 }, { wch: 18 }, { wch: 12 }, { wch: 10 },
    { wch: 25 }, { wch: 16 }, { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, formSheet, 'แบบฟอร์ม');

  // Sheet 2: คำอธิบาย
  const descData = [
    { 'คอลัมน์': 'ชื่อสินค้า', 'จำเป็น': 'ต้องกรอก', 'รายละเอียด': 'ชื่อสินค้าที่ต้องการเสนอ' },
    { 'คอลัมน์': 'บาร์โค้ด', 'จำเป็น': 'ไม่บังคับ', 'รายละเอียด': 'บาร์โค้ดสินค้า (ถ้ามี)' },
    { 'คอลัมน์': 'หน่วย', 'จำเป็น': 'ต้องกรอก', 'รายละเอียด': 'หน่วยสินค้า: ชิ้น / โหล / กุรุส / แพ็ค 6 / แพ็ค 12 / แพ็ค 24 / กล่อง / ลัง / มัด / กิโลกรัม / กรัม / ลิตร / มิลลิลิตร / ขวด / กระป๋อง / ถุง / ชุด / อื่นๆ' },
    { 'คอลัมน์': 'ราคา', 'จำเป็น': 'ต้องกรอก', 'รายละเอียด': 'ราคาต่อหน่วย (ตัวเลข เช่น 120 หรือ 99.50)' },
    { 'คอลัมน์': 'โปรโมชั่น', 'จำเป็น': 'ไม่บังคับ', 'รายละเอียด': 'เงื่อนไขโปรโมชั่นพิเศษ (ถ้ามี)' },
    { 'คอลัมน์': 'จำนวนต่อกล่อง', 'จำเป็น': 'ต้องกรอก', 'รายละเอียด': 'จำนวนชิ้นต่อกล่อง (ตัวเลขจำนวนเต็ม เช่น 12)' },
    { 'คอลัมน์': 'จำนวนขั้นต่ำต่อออเดอร์', 'จำเป็น': 'ต้องกรอก', 'รายละเอียด': 'จำนวนขั้นต่ำในการสั่งซื้อต่อครั้ง (ตัวเลขจำนวนเต็ม เช่น 5)' },
  ];

  const descSheet = XLSX.utils.json_to_sheet(descData);
  descSheet['!cols'] = [{ wch: 25 }, { wch: 12 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(workbook, descSheet, 'คำอธิบาย');

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="proposal_import_template.xlsx"',
    },
  });
}
