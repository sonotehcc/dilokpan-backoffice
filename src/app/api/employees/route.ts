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

// GET /api/employees - ดึงรายการ Employee ทั้งหมด หรือตาม departmentId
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

    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get('departmentId');

    // Build where clause
    const whereClause: any = {
      status: {
        not: Status.DELETED
      }
    };

    if (departmentId) {
      whereClause.departmentId = parseInt(departmentId);
    }

    const employees = await prisma.employee.findMany({
      where: whereClause,
      include: {
        department: {
          select: {
            id: true,
            name: true,
            description: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return NextResponse.json(employees);
  } catch (error) {
    console.error('GET /api/employees error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST /api/employees - สร้าง Employee ใหม่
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

    const { 
      firstName, 
      lastName, 
      nickname, 
      profileImage, 
      email, 
      phone, 
      position, 
      startDate, 
      departmentId 
    } = await request.json();

    // Validate required fields
    if (!firstName?.trim()) {
      return NextResponse.json({ error: 'First name is required' }, { status: 400 });
    }

    if (!lastName?.trim()) {
      return NextResponse.json({ error: 'Last name is required' }, { status: 400 });
    }

    if (!nickname?.trim()) {
      return NextResponse.json({ error: 'Nickname is required' }, { status: 400 });
    }

    if (!email?.trim()) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    if (!position?.trim()) {
      return NextResponse.json({ error: 'Position is required' }, { status: 400 });
    }

    if (!departmentId) {
      return NextResponse.json({ error: 'Department is required' }, { status: 400 });
    }

    // Validate department exists and is active
    const department = await prisma.department.findFirst({
      where: { 
        id: departmentId,
        status: Status.ACTIVE
      }
    });

    if (!department) {
      return NextResponse.json({ error: 'Department not found or inactive' }, { status: 400 });
    }

    // Parse start date
    const parsedStartDate = startDate ? new Date(startDate) : new Date();

    // Create new employee
    const newEmployee = await prisma.employee.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        nickname: nickname.trim(),
        profileImage: profileImage?.trim() || null,
        phone: phone?.trim() || null,
        position: position?.trim()  || null,
        startDate: parsedStartDate,
        departmentId: departmentId,
        status: Status.ACTIVE
      },
      include: {
        department: {
          select: {
            id: true,
            name: true,
            description: true
          }
        }
      }
    });

    return NextResponse.json(newEmployee, { status: 201 });
  } catch (error) {
    console.error('POST /api/employees error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}