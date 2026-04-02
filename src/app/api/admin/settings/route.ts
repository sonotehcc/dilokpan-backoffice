import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyAdminToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;
    if (payload.userType !== 'ADMIN') return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * GET /api/admin/settings
 * Get system settings (public for some keys like video URL)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');

    if (key) {
      // Get specific setting
      const setting = await prisma.systemSetting.findUnique({
        where: { key },
        select: { key: true, value: true, updatedAt: true },
      });

      if (!setting) {
        return NextResponse.json({
          success: true,
          data: null,
        });
      }

      return NextResponse.json({
        success: true,
        data: setting,
      });
    }

    // Get all settings (require auth)
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json(
        { success: false, message: API_MESSAGES.UNAUTHORIZED },
        { status: 401 }
      );
    }

    const settings = await prisma.systemSetting.findMany({
      select: { key: true, value: true, updatedAt: true },
      orderBy: { key: 'asc' },
    });

    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error('Get settings error:', error);
    return NextResponse.json(
      { success: false, message: API_MESSAGES.SERVER_ERROR },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/admin/settings
 * Update system setting (SUPER_ADMIN only)
 */
export async function PUT(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json(
        { success: false, message: API_MESSAGES.UNAUTHORIZED },
        { status: 401 }
      );
    }

    if (user.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { success: false, message: API_MESSAGES.FORBIDDEN },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { key, value } = body;

    if (!key || value === undefined) {
      return NextResponse.json(
        { success: false, message: 'กรุณาระบุ key และ value' },
        { status: 400 }
      );
    }

    const setting = await prisma.systemSetting.upsert({
      where: { key },
      create: {
        key,
        value: String(value),
        updatedBy: user.id,
      },
      update: {
        value: String(value),
        updatedBy: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'บันทึกการตั้งค่าสำเร็จ',
      data: setting,
    });
  } catch (error) {
    console.error('Update setting error:', error);
    return NextResponse.json(
      { success: false, message: API_MESSAGES.SERVER_ERROR },
      { status: 500 }
    );
  }
}
