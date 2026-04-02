import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';
import { PartnerStatus } from '@prisma/client';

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
 * GET /api/admin/partners/[id]
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { id } = await params;
    const partner = await prisma.partner.findUnique({
      where: { id: parseInt(id) },
      include: {
        productProposals: {
          orderBy: { submittedAt: 'desc' },
          take: 10,
        },
        _count: { select: { productProposals: true } },
      },
    });

    if (!partner) {
      return NextResponse.json({ success: false, message: API_MESSAGES.NOT_FOUND }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: partner });
  } catch (error) {
    console.error('Get partner error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}

/**
 * PUT /api/admin/partners/[id]
 * อัพเดทสถานะ Partner (SUPER_ADMIN only)
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    if (user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    if (!status || !['PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'DELETED'].includes(status)) {
      return NextResponse.json({ success: false, message: 'สถานะไม่ถูกต้อง' }, { status: 400 });
    }

    const partner = await prisma.partner.update({
      where: { id: parseInt(id) },
      data: { status: status as PartnerStatus },
    });

    return NextResponse.json({
      success: true,
      message: 'อัพเดทสถานะสำเร็จ',
      data: partner,
    });
  } catch (error) {
    console.error('Update partner error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
