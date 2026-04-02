import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cleanPhoneNumber } from '@/lib/validation';
import { API_MESSAGES } from '@/lib/constants';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

/**
 * POST /api/partner/login
 * Partner Login Endpoint
 *
 * เข้าสู่ระบบสำหรับคู่ค้า
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body; // username คือ phone

    // ===== Validation =====

    if (!username || !password) {
      return NextResponse.json(
        {
          success: false,
          message: 'กรุณากรอกเบอร์โทรและรหัสผ่าน',
        },
        { status: 400 }
      );
    }

    const cleanedPhone = cleanPhoneNumber(username);

    // ===== Find Partner =====

    const partner = await prisma.partner.findUnique({
      where: { phone: cleanedPhone },
      select: {
        id: true,
        phone: true,
        password: true,
        companyName: true,
        salesPersonName: true,
        status: true,
        createdAt: true,
      },
    });

    if (!partner) {
      return NextResponse.json(
        {
          success: false,
          message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
        },
        { status: 401 }
      );
    }

    // ===== Verify Password =====

    const isPasswordValid = await bcrypt.compare(password, partner.password);

    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: 'เบอร์โทรหรือรหัสผ่านไม่ถูกต้อง',
        },
        { status: 401 }
      );
    }

    // ===== Check Partner Status =====

    if (partner.status === 'PENDING_REVIEW') {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.PARTNER_PENDING,
          status: 'PENDING_REVIEW',
        },
        { status: 403 }
      );
    }

    if (partner.status === 'SUSPENDED') {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.PARTNER_SUSPENDED,
          status: 'SUSPENDED',
        },
        { status: 403 }
      );
    }

    if (partner.status === 'DELETED') {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.PARTNER_DELETED,
          status: 'DELETED',
        },
        { status: 403 }
      );
    }

    // Only ACTIVE partners can login
    if (partner.status !== 'ACTIVE') {
      return NextResponse.json(
        {
          success: false,
          message: 'ไม่สามารถเข้าสู่ระบบได้ กรุณาติดต่อผู้ดูแลระบบ',
        },
        { status: 403 }
      );
    }

    // ===== Generate JWT Token =====

    const token = jwt.sign(
      {
        id: partner.id,
        username: partner.phone,
        name: partner.companyName,
        role: 'PARTNER',
        userType: 'PARTNER',
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // ===== Return Success =====

    return NextResponse.json(
      {
        success: true,
        message: 'เข้าสู่ระบบสำเร็จ',
        token,
        partner: {
          id: partner.id,
          phone: partner.phone,
          companyName: partner.companyName,
          salesPersonName: partner.salesPersonName,
          role: 'PARTNER',
          userType: 'PARTNER',
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Partner login error:', error);

    return NextResponse.json(
      {
        success: false,
        message: API_MESSAGES.SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}
