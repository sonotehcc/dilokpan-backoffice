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
 * PUT /api/admin/proposals/[id]/status
 * เปลี่ยนสถานะสินค้า (CHANGE_PROPOSAL_STATUS permission)
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ success: false, message: API_MESSAGES.UNAUTHORIZED }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, comment } = body;

    const validStatuses = [
      'UNDER_REVIEW',
      'INFO_REQUESTED',
      'APPROVED',
      'REJECTED',
      'PO_ISSUED',
      'ON_TRIAL',
      'TRIAL_PASSED',
    ];

    if (!status || !validStatuses.includes(status)) {
      return NextResponse.json({ success: false, message: 'สถานะไม่ถูกต้อง' }, { status: 400 });
    }

    const proposal = await prisma.partnerProduct.findUnique({
      where: { id: parseInt(id) },
    });

    if (!proposal) {
      return NextResponse.json({ success: false, message: API_MESSAGES.NOT_FOUND }, { status: 404 });
    }

    const oldStatus = proposal.status;

    // Update proposal
    const updated = await prisma.partnerProduct.update({
      where: { id: parseInt(id) },
      data: {
        status: status as ProposalStatus,
        reviewedAt: new Date(),
        reviewedById: user.id,
      },
    });

    // Create status history
    await prisma.proposalStatusHistory.create({
      data: {
        proposalId: updated.id,
        fromStatus: oldStatus,
        toStatus: status as ProposalStatus,
        comment: comment || null,
        changedById: user.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: API_MESSAGES.PROPOSAL_STATUS_CHANGED,
      data: updated,
    });
  } catch (error) {
    console.error('Change status error:', error);
    return NextResponse.json({ success: false, message: API_MESSAGES.SERVER_ERROR }, { status: 500 });
  }
}
