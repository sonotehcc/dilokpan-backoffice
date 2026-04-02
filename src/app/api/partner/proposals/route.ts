import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';
import { ProposalStatus } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyPartnerToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;
    if (payload.userType !== 'PARTNER') return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * GET /api/partner/proposals
 * ดึงรายการสินค้าทั้งหมดของ Partner
 */
export async function GET(request: NextRequest) {
  try {
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as ProposalStatus | null;
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 100);
    const skip = (page - 1) * limit;
    const orderBy = searchParams.get('orderBy') || 'submittedAt';
    const orderDir = searchParams.get('orderDir') === 'asc' ? 'asc' : 'desc';

    const validOrderBy = ['submittedAt', 'name', 'price', 'status'];
    const safeOrderBy = validOrderBy.includes(orderBy) ? orderBy : 'submittedAt';

    const where: any = { partnerId: user.id };
    if (status) where.status = status;
    if (search) where.name = { contains: search, mode: 'insensitive' };

    const [proposals, total] = await Promise.all([
      prisma.partnerProduct.findMany({
        where,
        include: {
          partner: { select: { companyName: true } },
          reviewedBy: { select: { name: true } },
          statusHistory: {
            take: 1,
            orderBy: { changedAt: 'desc' },
            include: { changedBy: { select: { name: true } } },
          },
        },
        orderBy: { [safeOrderBy]: orderDir },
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

/**
 * POST /api/partner/proposals
 * สร้างข้อเสนอสินค้าใหม่
 */
export async function POST(request: NextRequest) {
  try {
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const body = await request.json();
    const { name, barcode, unit, price, promotion, quantityPerBox, minOrderQuantity, imageUrls } = body;

    // Validation
    if (!name || !unit || !price || !quantityPerBox || !minOrderQuantity) {
      return NextResponse.json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบถ้วน' }, { status: 400 });
    }

    if (!imageUrls || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      return NextResponse.json({ success: false, message: 'กรุณาอัพโหลดรูปภาพอย่างน้อย 1 รูป' }, { status: 400 });
    }

    const proposal = await prisma.partnerProduct.create({
      data: {
        partnerId: user.id,
        name: name.trim(),
        barcode: barcode?.trim() || null,
        unit: unit.trim(),
        price: parseFloat(price),
        promotion: promotion?.trim() || null,
        quantityPerBox: parseInt(quantityPerBox),
        minOrderQuantity: parseInt(minOrderQuantity),
        imageUrls,
        status: 'UNDER_REVIEW',
      },
    });

    // Create initial status history
    await prisma.proposalStatusHistory.create({
      data: {
        proposalId: proposal.id,
        fromStatus: null,
        toStatus: 'UNDER_REVIEW',
        comment: 'สร้างข้อเสนอสินค้าใหม่',
        changedById: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: API_MESSAGES.PROPOSAL_SUBMITTED,
      data: proposal,
    }, { status: 201 });
  } catch (error) {
    console.error('Create proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
