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

// PUT /api/departments/[id] - อัปเดต Department
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const departmentId = parseInt(params.id);
    if (isNaN(departmentId)) {
      return NextResponse.json({ error: 'Invalid department ID' }, { status: 400 });
    }

    const { name, description, managerId, status } = await request.json();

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

    // Validate status if provided
    if (status && !Object.values(Status).includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    // Check if department exists and not soft deleted
    const existingDepartment = await prisma.department.findFirst({
      where: { 
        id: departmentId,
        status: {
          not: Status.DELETED
        }
      }
    });

    if (!existingDepartment) {
      return NextResponse.json({ error: 'Department not found' }, { status: 404 });
    }

    // Check if name already exists (exclude current department)
    const nameConflict = await prisma.department.findFirst({
      where: {
        name: name.trim(),
        id: { not: departmentId },
        status: {
          not: Status.DELETED
        }
      }
    });

    if (nameConflict) {
      return NextResponse.json({ error: 'Department name already exists' }, { status: 409 });
    }

    // Update department
    const updatedDepartment = await prisma.department.update({
      where: { id: departmentId },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        managerId: managerId || null,
        ...(status && { status })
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

    return NextResponse.json(updatedDepartment);
  } catch (error) {
    console.error('PUT /api/departments/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE /api/departments/[id] - Soft Delete Department
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const departmentId = parseInt(params.id);
    if (isNaN(departmentId)) {
      return NextResponse.json({ error: 'Invalid department ID' }, { status: 400 });
    }

    // Check if department exists and not already soft deleted
    const departmentToDelete = await prisma.department.findFirst({
      where: { 
        id: departmentId,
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
      }
    });

    if (!departmentToDelete) {
      return NextResponse.json({ error: 'Department not found' }, { status: 404 });
    }

    // Soft delete - เปลี่ยน status เป็น DELETED และตัดการเชื่อมโยงกับผู้จัดการ
    const deletedDepartment = await prisma.department.update({
      where: { id: departmentId },
      data: { 
        status: Status.DELETED,
        managerId: null // ตัดการเชื่อมโยงกับผู้จัดการเมื่อถูกลบ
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

    return NextResponse.json({ 
      message: 'Department deleted successfully',
      department: deletedDepartment
    });
  } catch (error) {
    console.error('DELETE /api/departments/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PATCH /api/departments/[id] - Restore Department
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission - Only SUPER_ADMIN can restore
    if (user.role !== Role.SUPER_ADMIN) {
      return NextResponse.json({ error: 'Only Super Admin can restore departments' }, { status: 403 });
    }

    const departmentId = parseInt(params.id);
    if (isNaN(departmentId)) {
      return NextResponse.json({ error: 'Invalid department ID' }, { status: 400 });
    }

    // Check if department exists and is soft deleted
    const departmentToRestore = await prisma.department.findFirst({
      where: { 
        id: departmentId,
        status: Status.DELETED
      }
    });

    if (!departmentToRestore) {
      return NextResponse.json({ error: 'Deleted department not found' }, { status: 404 });
    }

    // Check if name conflicts with existing active departments
    const nameConflict = await prisma.department.findFirst({
      where: {
        name: departmentToRestore.name,
        id: { not: departmentId },
        status: {
          not: Status.DELETED
        }
      }
    });

    if (nameConflict) {
      return NextResponse.json({ 
        error: 'Cannot restore: Department name already exists in active departments' 
      }, { status: 409 });
    }

    // Restore department
    const restoredDepartment = await prisma.department.update({
      where: { id: departmentId },
      data: { 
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

    return NextResponse.json({ 
      message: 'Department restored successfully',
      department: restoredDepartment
    });
  } catch (error) {
    console.error('PATCH /api/departments/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}