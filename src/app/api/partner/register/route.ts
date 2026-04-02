import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { isValidThaiPhone, validatePassword, cleanPhoneNumber } from '@/lib/validation';
import { DEFAULT_TERMS_VERSION, API_MESSAGES } from '@/lib/constants';

/**
 * POST /api/partner/register
 * Partner Registration Endpoint
 *
 * สมัครสมาชิกสำหรับคู่ค้า
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      phone,
      password,
      confirmPassword,
      companyName,
      salesPersonName,
      videoUrl,
      videoThumbnailUrl,
      termsAccepted,
      consignmentAccepted,
    } = body;

    // ===== Validation =====

    // 1. ตรวจสอบว่ากรอกข้อมูลครบถ้วน
    if (!phone || !password || !confirmPassword || !companyName || !salesPersonName) {
      return NextResponse.json(
        {
          success: false,
          message: 'กรุณากรอกข้อมูลให้ครบถ้วน',
        },
        { status: 400 }
      );
    }

    // 2. ตรวจสอบเบอร์โทรศัพท์
    const cleanedPhone = cleanPhoneNumber(phone);
    if (!isValidThaiPhone(cleanedPhone)) {
      return NextResponse.json(
        {
          success: false,
          message: 'รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง (ตัวอย่าง: 0812345678)',
        },
        { status: 400 }
      );
    }

    // 3. ตรวจสอบรหัสผ่าน
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          message: passwordValidation.errors[0],
        },
        { status: 400 }
      );
    }

    // 4. ตรวจสอบรหัสผ่านตรงกัน
    if (password !== confirmPassword) {
      return NextResponse.json(
        {
          success: false,
          message: 'รหัสผ่านไม่ตรงกัน',
        },
        { status: 400 }
      );
    }

    // 5. ตรวจสอบ checkbox ยอมรับเงื่อนไข
    if (!termsAccepted || !consignmentAccepted) {
      return NextResponse.json(
        {
          success: false,
          message: 'กรุณายอมรับข้อกำหนดและเงื่อนไขทั้งหมด',
        },
        { status: 400 }
      );
    }

    // ===== Check for Existing Partner =====

    const existingPartner = await prisma.partner.findUnique({
      where: { phone: cleanedPhone },
    });

    if (existingPartner) {
      return NextResponse.json(
        {
          success: false,
          message: 'เบอร์โทรศัพท์นี้ถูกใช้งานแล้ว',
        },
        { status: 400 }
      );
    }

    // ===== Hash Password =====

    const hashedPassword = await bcrypt.hash(password, 10);

    // ===== Create Partner =====

    const partner = await prisma.partner.create({
      data: {
        phone: cleanedPhone,
        password: hashedPassword,
        companyName: companyName.trim(),
        salesPersonName: salesPersonName.trim(),
        videoUrl: videoUrl || null,
        videoThumbnailUrl: videoThumbnailUrl || null,
        termsAcceptedAt: new Date(),
        termsVersion: DEFAULT_TERMS_VERSION,
        consignmentAcceptedAt: new Date(),
        status: 'ACTIVE',
      },
    });

    // ===== Return Success =====

    return NextResponse.json(
      {
        success: true,
        message: 'สมัครสมาชิกสำเร็จ',
        data: {
          id: partner.id,
          phone: partner.phone,
          companyName: partner.companyName,
          status: partner.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Partner registration error:', error);

    return NextResponse.json(
      {
        success: false,
        message: API_MESSAGES.SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}
