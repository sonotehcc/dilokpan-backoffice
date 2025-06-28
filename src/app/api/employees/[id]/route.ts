import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { Role, Status } from '@prisma/client';
import { deleteFromSpaces } from '@/lib/digitalocean';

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

// PUT /api/employees/[id] - อัปเดต Employee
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

    const employeeId = parseInt(params.id);
    if (isNaN(employeeId)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
    }

    const { 
      firstName, 
      lastName, 
      nickname, 
      profileImage, 
      phone, 
      position, 
      startDate, 
      departmentId,
      status 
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

    if (!position?.trim()) {
      return NextResponse.json({ error: 'Position is required' }, { status: 400 });
    }

    // Validate status if provided
    if (status && !Object.values(Status).includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    // Check if employee exists and not soft deleted
    const existingEmployee = await prisma.employee.findFirst({
      where: { 
        id: employeeId,
        status: {
          not: Status.DELETED
        }
      }
    });

    if (!existingEmployee) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Validate department if provided
    if (departmentId) {
      const department = await prisma.department.findFirst({
        where: { 
          id: departmentId,
          status: Status.ACTIVE
        }
      });

      if (!department) {
        return NextResponse.json({ error: 'Department not found or inactive' }, { status: 400 });
      }
    }

    // Parse start date
    const parsedStartDate = startDate ? new Date(startDate) : undefined;

    // Update employee
    const updatedEmployee = await prisma.employee.update({
      where: { id: employeeId },
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        nickname: nickname.trim(),
        profileImage: profileImage?.trim() || null,
        phone: phone?.trim() || null,
        position: position?.trim() || null,
        ...(parsedStartDate && { startDate: parsedStartDate }),
        ...(departmentId && { departmentId }),
        ...(status && { status })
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

    return NextResponse.json(updatedEmployee);
  } catch (error) {
    console.error('PUT /api/employees/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE /api/employees/[id] - Soft Delete Employee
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

    const employeeId = parseInt(params.id);
    if (isNaN(employeeId)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
    }

    // Check if employee exists and not already soft deleted
    const employeeToDelete = await prisma.employee.findFirst({
      where: { 
        id: employeeId,
        status: {
          not: Status.DELETED
        }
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

    if (!employeeToDelete) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    // Soft delete - เปลี่ยน status เป็น DELETED
    const deletedEmployee = await prisma.employee.update({
      where: { id: employeeId },
      data: { 
        status: Status.DELETED 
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

    return NextResponse.json({ 
      message: 'Employee deleted successfully',
      employee: deletedEmployee
    });
  } catch (error) {
    console.error('DELETE /api/employees/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// PATCH /api/employees/[id] - Restore Employee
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
      return NextResponse.json({ error: 'Only Super Admin can restore employees' }, { status: 403 });
    }

    const employeeId = parseInt(params.id);
    if (isNaN(employeeId)) {
      return NextResponse.json({ error: 'Invalid employee ID' }, { status: 400 });
    }

    // Check if employee exists and is soft deleted
    const employeeToRestore = await prisma.employee.findFirst({
      where: { 
        id: employeeId,
        status: Status.DELETED
      }
    });

    if (!employeeToRestore) {
      return NextResponse.json({ error: 'Deleted employee not found' }, { status: 404 });
    }

    // Check if department is still active
    const department = await prisma.department.findFirst({
      where: { 
        id: employeeToRestore.departmentId,
        status: Status.ACTIVE
      }
    });

    if (!department) {
      return NextResponse.json({ 
        error: 'Cannot restore: Department is inactive or deleted' 
      }, { status: 400 });
    }

    // Restore employee
    const restoredEmployee = await prisma.employee.update({
      where: { id: employeeId },
      data: { 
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

    return NextResponse.json({ 
      message: 'Employee restored successfully',
      employee: restoredEmployee
    });
  } catch (error) {
    console.error('PATCH /api/employees/[id] error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}