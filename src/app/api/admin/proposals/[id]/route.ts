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
 * GET /api/admin/proposals/[id]
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { id } = await params;
    const proposal = await prisma.partnerProduct.findUnique({
      where: { id: parseInt(id) },
      include: {
        partner: true,
        reviewedBy: { select: { name: true } },
        statusHistory: {
          orderBy: { changedAt: 'desc' },
          include: { changedBy: { select: { name: true } } },
        },
      },
    });

    if (!proposal) {
      return NextResponse.json({ success: false, message: API_MESSAGES.NOT_FOUND }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: proposal });
  } catch (error) {
    console.error('Get proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/proposals/[id]
 * แก้ไขข้อมูลสินค้า — SUPER_ADMIN เท่านั้น
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    if (user.role !== 'SUPER_ADMIN') return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });

    const { id } = await params;
    const body = await request.json();
    const { name, barcode, price, description } = body;

    const updated = await prisma.partnerProduct.update({
      where: { id: parseInt(id) },
      data: {
        ...(name !== undefined && { name }),
        ...(barcode !== undefined && { barcode }),
        ...(price !== undefined && { price }),
        ...(description !== undefined && { description }),
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Patch proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/proposals/[id]
 * ลบสินค้า — SUPER_ADMIN เท่านั้น
 */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    if (user.role !== 'SUPER_ADMIN') return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });

    const { id } = await params;
    await prisma.proposalStatusHistory.deleteMany({ where: { proposalId: parseInt(id) } });
    await prisma.partnerProduct.delete({ where: { id: parseInt(id) } });

    return NextResponse.json({ success: true, message: API_MESSAGES.PROPOSAL_DELETED });
  } catch (error) {
    console.error('Delete proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
