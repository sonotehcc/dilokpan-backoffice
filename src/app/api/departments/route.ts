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

// GET /api/departments - ดึงรายการ Department ทั้งหมด พร้อมข้อมูลผู้จัดการ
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

    // ดึงเฉพาะ departments ที่ไม่ได้ถูก soft delete พร้อมข้อมูลผู้จัดการ
    const departments = await prisma.department.findMany({
      where: {
        status: {
          not: Status.DELETED
        }
      },
      include: {
        manager: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    console.log('departments:', departments);
    

    return NextResponse.json(departments);
  } catch (error) {
    console.error('GET /api/departments error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST /api/departments - สร้าง Department ใหม่
export async function POST(request: NextRequest) {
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

    const { name, description, managerId } = await request.json();

    // Validate required fields
    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Department name is required' }, { status: 400 });
    }

    // Validate name length
    if (name.length < 2) {
      return NextResponse.json({ error: 'Department name must be at least 2 characters' }, { status: 400 });
    }

    if (name.length > 100) {
      return NextResponse.json({ error: 'Department name must not exceed 100 characters' }, { status: 400 });
    }

    // Validate manager if provided
    if (managerId) {
      const manager = await prisma.admin.findFirst({
        where: { 
          id: managerId,
          role: Role.ADMIN, // เฉพาะ Admin เท่านั้นที่สามารถเป็นผู้จัดการได้
          status: Status.ACTIVE
        }
      });

      if (!manager) {
        return NextResponse.json({ error: 'Manager not found or not eligible' }, { status: 400 });
      }
    }

    // Check if department name already exists (only active departments)
    const existingDepartment = await prisma.department.findFirst({
      where: { 
        name: name.trim(),
        status: {
          not: Status.DELETED
        }
      }
    });

    if (existingDepartment) {
      return NextResponse.json({ error: 'Department name already exists' }, { status: 409 });
    }

    // Create new department
    const newDepartment = await prisma.department.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        managerId: managerId || null,
        status: Status.ACTIVE
      },
      include: {
        manager: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true
          }
        }
      }
    });

    return NextResponse.json(newDepartment, { status: 201 });
  } catch (error) {
    console.error('POST /api/departments error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}