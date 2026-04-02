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
 * GET /api/admin/partners
 * รายการคู่ค้าทั้งหมด (VIEW_PARTNERS permission)
 */
export async function GET(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as PartnerStatus | null;
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { companyName: { contains: search, mode: 'insensitive' } },
        { salesPersonName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ];
    }

    const [partners, total] = await Promise.all([
      prisma.partner.findMany({
        where,
        include: {
          _count: { select: { productProposals: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.partner.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: partners,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Get partners error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
