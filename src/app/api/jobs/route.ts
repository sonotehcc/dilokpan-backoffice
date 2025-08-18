import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import prisma from '@/lib/prisma';
import { JobStatus } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch (error) {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status');
    const assigneeId = searchParams.get('assigneeId');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const priceFrom = searchParams.get('priceFrom');
    const priceTo = searchParams.get('priceTo');

    const skip = (page - 1) * limit;

    const where: any = {};

    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } }
      ];
    }

    if (status && Object.values(JobStatus).includes(status as JobStatus)) {
      where.status = status;
    }

    if (assigneeId) {
      const assigneeIdNum = parseInt(assigneeId);
      where.OR = [
        ...(where.OR || []),
        { assigneeId: assigneeIdNum },
        { adminAssigneeId: assigneeIdNum }
      ];
      // If search exists, we need to combine search and assignee filters with AND
      if (search) {
        where.AND = [
          {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } }
            ]
          },
          {
            OR: [
              { assigneeId: assigneeIdNum },
              { adminAssigneeId: assigneeIdNum }
            ]
          }
        ];
        delete where.OR;
      }
    }


    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom + 'T00:00:00.000Z');
      }
      if (dateTo) {
        where.createdAt.lte = new Date(dateTo + 'T23:59:59.999Z');
      }
    }

    if (priceFrom || priceTo) {
      where.totalPrice = {};
      if (priceFrom) {
        where.totalPrice.gte = parseFloat(priceFrom);
      }
      if (priceTo) {
        where.totalPrice.lte = parseFloat(priceTo);
      }
    }

    const [jobs, total] = await Promise.all([
      prisma.jobOrder.findMany({
        where,
        include: {
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              nickname: true,
              department: {
                select: {
                  name: true
                }
              }
            }
          },
          adminAssignee: {
            select: {
              id: true,
              name: true,
              username: true,
              role: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.jobOrder.count({ where })
    ]);

    return NextResponse.json({
      jobs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching jobs:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (decoded.role !== 'SUPER_ADMIN' && decoded.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { code, name, quantity, unit, pricePerUnit, assigneeId, documentNumber, jobType, image1, image2, image3 } = await request.json();

    // Determine if assigneeId refers to employee or admin
    let employeeId = null;
    let adminId = null;
    
    if (assigneeId) {
      const assigneeIdNum = parseInt(assigneeId);
      
      // Check if it's an employee first
      const employee = await prisma.employee.findUnique({ where: { id: assigneeIdNum } });
      if (employee) {
        employeeId = assigneeIdNum;
      } else {
        // Check if it's an admin
        const admin = await prisma.admin.findUnique({ where: { id: assigneeIdNum } });
        if (admin) {
          adminId = assigneeIdNum;
        }
      }
    }

    if (!code || !name || !quantity || !unit || !pricePerUnit) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // ไม่ต้องตรวจสอบ code ซ้ำแล้ว เพราะยกเลิก unique constraint

    const totalPrice = quantity * parseFloat(pricePerUnit.toString());

    const job = await prisma.jobOrder.create({
      data: {
        code,
        name,
        quantity: parseInt(quantity),
        unit,
        pricePerUnit: parseFloat(pricePerUnit.toString()),
        totalPrice,
        assigneeId: employeeId,
        adminAssigneeId: adminId,
        documentNumber: documentNumber || null,
        jobType: jobType || null,
        status: JobStatus.PENDING,
        image1: image1 || null,
        image2: image2 || null,
        image3: image3 || null
      },
      include: {
        assignee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            nickname: true,
            department: {
              select: {
                name: true
              }
            }
          }
        },
        adminAssignee: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true
          }
        }
      }
    });

    return NextResponse.json(job);

  } catch (error) {
    console.error('Error creating job:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}