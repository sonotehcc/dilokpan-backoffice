import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { API_MESSAGES } from '@/lib/constants';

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
 * GET /api/partner/proposals/[id]
 * ดูรายละเอียดสินค้า
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const proposal = await prisma.partnerProduct.findUnique({
      where: { id: parseInt(id) },
      include: {
        partner: { select: { companyName: true, phone: true } },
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

    // Verify ownership
    if (proposal.partnerId !== user.id) {
      return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: proposal });
  } catch (error) {
    console.error('Get proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}

/**
 * PUT /api/partner/proposals/[id]
 * แก้ไขข้อเสนอสินค้า (เฉพาะ UNDER_REVIEW และ INFO_REQUESTED)
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const proposal = await prisma.partnerProduct.findUnique({
      where: { id: parseInt(id) },
    });

    if (!proposal) {
      return NextResponse.json({ success: false, message: API_MESSAGES.NOT_FOUND }, { status: 404 });
    }

    if (proposal.partnerId !== user.id) {
      return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });
    }

    // Check if editable
    if (proposal.status !== 'UNDER_REVIEW' && proposal.status !== 'INFO_REQUESTED') {
      return NextResponse.json({
        success: false,
        message: 'ไม่สามารถแก้ไขสินค้าในสถานะนี้ได้',
      }, { status: 400 });
    }

    const body = await request.json();
    const { name, barcode, unit, price, promotion, quantityPerBox, minOrderQuantity, imageUrls } = body;

    const oldStatus = proposal.status;
    const newStatus = oldStatus === 'INFO_REQUESTED' ? 'UNDER_REVIEW' : oldStatus;

    const updated = await prisma.partnerProduct.update({
      where: { id: parseInt(id) },
      data: {
        name: name?.trim(),
        barcode: barcode?.trim() || null,
        unit: unit?.trim(),
        price: price ? parseFloat(price) : undefined,
        promotion: promotion?.trim() || null,
        quantityPerBox: quantityPerBox ? parseInt(quantityPerBox) : undefined,
        minOrderQuantity: minOrderQuantity ? parseInt(minOrderQuantity) : undefined,
        imageUrls: imageUrls || undefined,
        status: newStatus,
      },
    });

    // Add status history if changed
    if (oldStatus !== newStatus) {
      await prisma.proposalStatusHistory.create({
        data: {
          proposalId: updated.id,
          fromStatus: oldStatus,
          toStatus: newStatus,
          comment: 'Partner แก้ไขข้อมูลและส่งกลับเพื่อพิจารณาใหม่',
          changedById: user.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: API_MESSAGES.PROPOSAL_UPDATED,
      data: updated,
    });
  } catch (error) {
    console.error('Update proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}

/**
 * DELETE /api/partner/proposals/[id]
 * ลบข้อเสนอสินค้า (เฉพาะ UNDER_REVIEW)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = verifyPartnerToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const proposal = await prisma.partnerProduct.findUnique({
      where: { id: parseInt(id) },
    });

    if (!proposal) {
      return NextResponse.json({ success: false, message: API_MESSAGES.NOT_FOUND }, { status: 404 });
    }

    if (proposal.partnerId !== user.id) {
      return NextResponse.json({ success: false, message: API_MESSAGES.FORBIDDEN }, { status: 403 });
    }

    if (proposal.status !== 'UNDER_REVIEW') {
      return NextResponse.json({
        success: false,
        message: 'ไม่สามารถลบสินค้าในสถานะนี้ได้',
      }, { status: 400 });
    }

    await prisma.partnerProduct.delete({
      where: { id: parseInt(id) },
    });

    return NextResponse.json({
      success: true,
      message: API_MESSAGES.PROPOSAL_DELETED,
    });
  } catch (error) {
    console.error('Delete proposal error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
