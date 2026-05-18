import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import * as XLSX from 'xlsx';
import jwt from 'jsonwebtoken';
import { PROPOSAL_STATUS_LABELS } from '@/lib/constants';
import { ProposalStatus } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyAdminToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.substring(7), JWT_SECRET) as any;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user || !['SUPER_ADMIN', 'ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const statusParam = searchParams.get('status') as ProposalStatus | null;
    const search = searchParams.get('search') || '';
    const partnerIdParam = searchParams.get('partnerId');

    const where: any = {};
    if (statusParam) where.status = statusParam;
    if (partnerIdParam) where.partnerId = parseInt(partnerIdParam);
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const MAX_EXPORT = 10000;
    const BATCH_SIZE = 1000;
    let allProposals: any[] = [];
    let cursor: number | undefined;

    while (allProposals.length < MAX_EXPORT) {
      const batch: any[] = await prisma.partnerProduct.findMany({
        where,
        take: BATCH_SIZE,
        skip: cursor ? 1 : 0,
        cursor: cursor ? { id: cursor } : undefined,
        include: {
          partner: { select: { companyName: true, phone: true } },
        },
        orderBy: { submittedAt: 'desc' },
      });

      if (batch.length === 0) break;
      allProposals.push(...batch);
      cursor = batch[batch.length - 1].id;
      if (batch.length < BATCH_SIZE) break;
    }

    const excelData = allProposals.map((p) => ({
      'ชื่อสินค้า': p.name,
      'บาร์โค้ด': p.barcode || '',
      'หน่วย': p.unit,
      'ราคา': Number(p.price),
      'โปรโมชั่น': p.promotion || '',
      'จำนวนต่อกล่อง': p.quantityPerBox,
      'จำนวนขั้นต่ำ': p.minOrderQuantity,
      'สถานะ': PROPOSAL_STATUS_LABELS[p.status as ProposalStatus] || p.status,
      'บริษัทคู่ค้า': p.partner?.companyName || '',
      'วันที่ส่ง': new Date(p.submittedAt).toLocaleDateString('th-TH'),
      'วันที่พิจารณา': p.reviewedAt ? new Date(p.reviewedAt).toLocaleDateString('th-TH') : '',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    worksheet['!cols'] = [
      { wch: 30 }, { wch: 15 }, { wch: 10 }, { wch: 12 },
      { wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 20 },
      { wch: 25 }, { wch: 14 }, { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(workbook, worksheet, 'สินค้าจากคู่ค้า');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const dateStr = new Date().toISOString().split('T')[0];
    const statusSuffix = statusParam ? `_${statusParam}` : '_ALL';

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="proposals${statusSuffix}_${dateStr}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
