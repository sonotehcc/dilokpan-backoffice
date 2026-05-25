import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { uploadToSpaces } from '@/lib/digitalocean';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyAdminToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.substring(7), JWT_SECRET) as any;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== Role.SUPER_ADMIN) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const issues = await prisma.issueReport.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: issues });
  } catch (error) {
    console.error('Fetch issues error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาด' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = verifyAdminToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== Role.WAREHOUSE) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const description = formData.get('description') as string;
    if (!description?.trim()) {
      return NextResponse.json({ error: 'กรุณากรอกรายละเอียดปัญหา' }, { status: 400 });
    }

    const name = formData.get('name') as string | null;
    const phone = formData.get('phone') as string | null;
    const department = formData.get('department') as string | null;

    let bannerImageUrl: string | null = null;
    const bannerFile = formData.get('bannerImage') as File | null;
    if (bannerFile && bannerFile.size > 0) {
      const buffer = Buffer.from(await bannerFile.arrayBuffer());
      const result = await uploadToSpaces(buffer, bannerFile.name, bannerFile.type, { folder: 'issues' });
      bannerImageUrl = result.url;
    }

    const issue = await prisma.issueReport.create({
      data: {
        description: description.trim(),
        name: name?.trim() || null,
        phone: phone?.trim() || null,
        department: department?.trim() || null,
        bannerImage: bannerImageUrl,
      },
    });

    return NextResponse.json({ success: true, data: issue });
  } catch (error) {
    console.error('Create issue error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาด' }, { status: 500 });
  }
}
