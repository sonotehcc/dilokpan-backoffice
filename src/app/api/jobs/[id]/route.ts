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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params;
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const job = await prisma.jobOrder.findUnique({
      where: { id: parseInt(params.id) },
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

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    return NextResponse.json(job);

  } catch (error) {
    console.error('Error fetching job:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params;
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (decoded.role !== 'SUPER_ADMIN' && decoded.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const { code, name, quantity, unit, pricePerUnit, assigneeId, documentNumber, jobType, status, image1, image2, image3 } = await request.json();

    const existingJob = await prisma.jobOrder.findUnique({
      where: { id: parseInt(params.id) }
    });

    if (!existingJob) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    // ไม่ต้องตรวจสอบ code ซ้ำแล้ว เพราะยกเลิก unique constraint

    // Check if trying to complete job without 3 images
    if (status === 'COMPLETED') {
      const finalImage1 = image1 !== undefined ? image1 : existingJob.image1;
      const finalImage2 = image2 !== undefined ? image2 : existingJob.image2;
      const finalImage3 = image3 !== undefined ? image3 : existingJob.image3;
      
      if (!finalImage1 || !finalImage2 || !finalImage3) {
        return NextResponse.json({ error: 'Cannot complete job without 3 images' }, { status: 400 });
      }
    }

    const updateData: any = {};

    if (code) updateData.code = code;
    if (name) updateData.name = name;
    if (quantity) updateData.quantity = parseInt(quantity);
    if (unit) updateData.unit = unit;
    if (pricePerUnit) updateData.pricePerUnit = parseFloat(pricePerUnit.toString());
    if (assigneeId !== undefined) {
      const assigneeIdNum = assigneeId ? parseInt(assigneeId) : null;
      
      // Reset both fields first
      updateData.assigneeId = null;
      updateData.adminAssigneeId = null;
      
      if (assigneeIdNum) {
        // Check if it's an employee first
        const employee = await prisma.employee.findUnique({ where: { id: assigneeIdNum } });
        if (employee) {
          updateData.assigneeId = assigneeIdNum;
        } else {
          // Check if it's an admin
          const admin = await prisma.admin.findUnique({ where: { id: assigneeIdNum } });
          if (admin) {
            updateData.adminAssigneeId = assigneeIdNum;
          }
        }
      }
    }
    if (documentNumber !== undefined) updateData.documentNumber = documentNumber || null;
    if (jobType !== undefined) updateData.jobType = jobType || null;
    if (status && Object.values(JobStatus).includes(status as JobStatus)) {
      updateData.status = status;
    }
    
    // Handle image updates
    if (image1 !== undefined) updateData.image1 = image1;
    if (image2 !== undefined) updateData.image2 = image2;
    if (image3 !== undefined) updateData.image3 = image3;

    if (updateData.quantity || updateData.pricePerUnit) {
      const qty = updateData.quantity || existingJob.quantity;
      const price = updateData.pricePerUnit || existingJob.pricePerUnit;
      updateData.totalPrice = qty * parseFloat(price.toString());
    }

    const job = await prisma.jobOrder.update({
      where: { id: parseInt(params.id) },
      data: updateData,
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
    console.error('Error updating job:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params;
  try {
    const decoded = verifyToken(request);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (decoded.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Only SUPER_ADMIN can delete jobs' }, { status: 403 });
    }

    const job = await prisma.jobOrder.findUnique({
      where: { id: parseInt(params.id) }
    });

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    await prisma.jobOrder.delete({
      where: { id: parseInt(params.id) }
    });

    return NextResponse.json({ message: 'Job deleted successfully' });

  } catch (error) {
    console.error('Error deleting job:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}