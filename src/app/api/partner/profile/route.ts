import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

/**
 * Helper function to verify partner token
 */
function verifyPartnerToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;

    // ตรวจสอบว่าเป็น Partner
    if (payload.userType !== 'PARTNER') {
      return null;
    }

    return payload;
  } catch (error) {
    return null;
  }
}

/**
 * GET /api/partner/profile
 * รับข้อมูลโปรไฟล์ของ Partner
 */
export async function GET(request: NextRequest) {
  try {
    const user = verifyPartnerToken(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.UNAUTHORIZED,
        },
        { status: 401 }
      );
    }

    // ===== Get Partner Profile =====

    const partner = await prisma.partner.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        phone: true,
        companyName: true,
        salesPersonName: true,
        videoUrl: true,
        videoThumbnailUrl: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            productProposals: true,
          },
        },
      },
    });

    if (!partner) {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.NOT_FOUND,
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: partner,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get partner profile error:', error);

    return NextResponse.json(
      {
        success: false,
        message: API_MESSAGES.SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/partner/profile
 * อัพเดทข้อมูลโปรไฟล์ของ Partner
 */
export async function PUT(request: NextRequest) {
  try {
    const user = verifyPartnerToken(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: API_MESSAGES.UNAUTHORIZED,
        },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { companyName, salesPersonName } = body;

    // ===== Validation =====

    if (!companyName || !salesPersonName) {
      return NextResponse.json(
        {
          success: false,
          message: 'กรุณากรอกข้อมูลให้ครบถ้วน',
        },
        { status: 400 }
      );
    }

    // ===== Update Partner =====

    const partner = await prisma.partner.update({
      where: { id: user.id },
      data: {
        companyName: companyName.trim(),
        salesPersonName: salesPersonName.trim(),
      },
      select: {
        id: true,
        phone: true,
        companyName: true,
        salesPersonName: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: API_MESSAGES.PROFILE_UPDATED,
        data: partner,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Update partner profile error:', error);

    return NextResponse.json(
      {
        success: false,
        message: API_MESSAGES.SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}
