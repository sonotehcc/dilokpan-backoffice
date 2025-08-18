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

export async function POST(request: NextRequest) {
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (decoded.role !== 'SUPER_ADMIN' && decoded.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const jobType = formData.get('jobType') as string || '';
    const assigneeId = formData.get('assigneeId') as string || '';

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // ตรวจสอบชนิดไฟล์
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      return NextResponse.json({ error: 'Invalid file format. Please upload Excel file (.xlsx or .xls)' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { 
      type: 'buffer',
      codepage: 65001 // UTF-8 encoding for Thai characters
    });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // อ่านเลขที่เอกสารจาก cell I12
    const documentNumber = worksheet['I12'] ? worksheet['I12'].v : '';
    
    // อ่านข้อมูลเป็น array of arrays และข้าม header (เริ่มจากแถว 23)
    const rawData = XLSX.utils.sheet_to_json(worksheet, { 
      header: 1, // ใช้ array แทน object
      range: 22, // เริ่มจากแถว 23 (index 22)
      raw: false, // แปลงข้อมูลเป็น string เพื่อรองรับภาษาไทย
      defval: '' // ค่า default สำหรับ cell ว่าง
    });
    
    // แปลง array of arrays เป็น objects ตามข้อมูลจริง
    const data = rawData.map((row: any) => ({
      'ลำดับ': row[0],        // Column A
      'รหัสบาร์โค้ด': row[1], // Column B  
      'รายการ': row[3],       // Column D (ไม่ใช่ C!)
      'หน่วยนับ': row[6],     // Column G
      'จำนวน': row[7],        // Column H
      'ราคา@': row[8],        // Column I
      'จำนวนเงิน': row[9]     // Column J
    })).filter(row => row['รหัสบาร์โค้ด'] && row['รายการ']); // กรองเฉพาะแถวที่มีข้อมูล

    const results = {
      total: data.length,
      success: 0,
      failed: 0,
      errors: [] as string[]
    };

    // ดึงข้อมูลพนักงานและ admin
    const [employees, admins] = await Promise.all([
      prisma.employee.findMany({
        select: {
          id: true,
          nickname: true,
          firstName: true,
          lastName: true
        }
      }),
      prisma.admin.findMany({
        select: {
          id: true,
          name: true
        },
        where: {
          status: 'ACTIVE'
        }
      })
    ]);

    // กำหนด assignee ที่จะใช้ (ทั้ง employee และ admin)
    let selectedAssigneeId = null;
    let selectedAdminAssigneeId = null;
    let assigneeWarning = '';
    if (assigneeId) {
      const assigneeIdNum = parseInt(assigneeId);
      
      // ตรวจสอบว่าเป็น employee หรือไม่
      const employee = employees.find(emp => emp.id === assigneeIdNum);
      if (employee) {
        selectedAssigneeId = assigneeIdNum;
      } else {
        // ตรวจสอบว่าเป็น admin หรือไม่
        const admin = admins.find(adm => adm.id === assigneeIdNum);
        if (admin) {
          selectedAdminAssigneeId = assigneeIdNum;
        } else {
          assigneeWarning = 'ผู้ที่ได้รับมอบหมายที่เลือกไม่พบในระบบ จะไม่ถูกกำหนดในงานที่นำเข้า';
        }
      }
    }

    for (let i = 0; i < data.length; i++) {
      const row = data[i] as any;
      try {
        // ตรวจสอบข้อมูลที่จำเป็น
        const requiredFields = ['รหัสบาร์โค้ด', 'รายการ', 'จำนวน', 'หน่วยนับ', 'ราคา@'];
        const missingFields = requiredFields.filter(field => !row[field]);
        
        if (missingFields.length > 0) {
          results.errors.push(`แถว ${i + 23}: ข้อมูลไม่ครบถ้วน - ${missingFields.join(', ')}`);
          results.failed++;
          continue;
        }

        // สร้าง unique code โดยรวม document number กับ barcode
        const jobCode = documentNumber ? `${documentNumber}-${row['รหัสบาร์โค้ด']}` : row['รหัสบาร์โค้ด'].toString();

        // ข้ามการตรวจสอบรหัสงานซ้ำ เพื่อให้สามารถ import รหัสซ้ำได้

        const quantity = parseInt(row['จำนวน']);
        const pricePerUnit = parseFloat(row['ราคา@']);

        if (isNaN(quantity) || isNaN(pricePerUnit)) {
          results.errors.push(`แถว ${i + 23}: จำนวนหรือราคาไม่ถูกต้อง`);
          results.failed++;
          continue;
        }

        // สร้างงานใหม่ (ไม่ต้องกังวลเรื่อง code ซ้ำแล้ว)
        // ทำความสะอาดข้อมูลภาษาไทยก่อนบันทึก
        const cleanName = String(row['รายการ'] || '').trim();
        const cleanUnit = String(row['หน่วยนับ'] || '').trim();
        const cleanJobCode = String(jobCode || '').trim();
        
        await prisma.jobOrder.create({
          data: {
            code: cleanJobCode,
            name: cleanName,
            quantity: quantity,
            unit: cleanUnit,
            pricePerUnit: pricePerUnit,
            totalPrice: quantity * pricePerUnit,
            assigneeId: selectedAssigneeId,
            adminAssigneeId: selectedAdminAssigneeId,
            documentNumber: documentNumber || null,
            jobType: jobType || null,
            status: 'PENDING'
          }
        });

        results.success++;

      } catch (error) {
        console.error(`Error processing row ${i + 2}:`, error);
        results.errors.push(`แถว ${i + 2}: เกิดข้อผิดพลาดในการประมวลผล`);
        results.failed++;
      }
    }

    return NextResponse.json({
      message: 'Import completed',
      results,
      warning: assigneeWarning || undefined
    });

  } catch (error) {
    console.error('Error importing jobs:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}