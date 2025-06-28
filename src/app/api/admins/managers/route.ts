import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { Role, Status } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
}

// GET /api/admins/managers - ดึงรายการ Admin ที่สามารถเป็นผู้จัดการได้
export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // ดึงรายชื่อ Admin ที่มี role ADMIN และ status ACTIVE
    const managers = await prisma.admin.findMany({
      where: {
        role: Role.ADMIN,
        status: Status.ACTIVE
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true
      },
      orderBy: {
        name: 'asc'
      }
    });

    return NextResponse.json(managers);
  } catch (error) {
    console.error('GET /api/admins/managers error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}