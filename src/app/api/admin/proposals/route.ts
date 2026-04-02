import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';
import { ProposalStatus } from '@prisma/client';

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
 * GET /api/admin/proposals
 * รายการสินค้าทั้งหมดจากคู่ค้า (REVIEW_PROPOSALS permission)
 */
export async function GET(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as ProposalStatus | null;
    const partnerId = searchParams.get('partnerId');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (partnerId) where.partnerId = parseInt(partnerId);
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search } },
      ];
    }

    const [proposals, total] = await Promise.all([
      prisma.partnerProduct.findMany({
        where,
        include: {
          partner: { select: { companyName: true, phone: true } },
          reviewedBy: { select: { name: true } },
          statusHistory: {
            orderBy: { changedAt: 'desc' },
            take: 1,
            select: { comment: true, changedAt: true },
          },
        },
        orderBy: { submittedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.partnerProduct.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: proposals,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Get proposals error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
