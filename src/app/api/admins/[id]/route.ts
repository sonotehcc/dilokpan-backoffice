import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role, Status } from "@prisma/client";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
}

// PUT /api/admins/[id] - อัปเดต Admin
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // Await params to get the actual values
    const params = await context.params;
    
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const adminId = parseInt(params.id);
    if (isNaN(adminId)) {
      return NextResponse.json({ error: "Invalid admin ID" }, { status: 400 });
    }

    const { name, username, password, role } = await request.json();

    // Validate required fields (except password which is optional for updates)
    if (!name || !username || !role) {
      return NextResponse.json(
        { error: "Name, username, and role are required" },
        { status: 400 }
      );
    }

    // Validate field lengths
    if (username.length < 3) {
      return NextResponse.json(
        { error: "Username must be at least 3 characters" },
        { status: 400 }
      );
    }

    if (password && password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    // Validate role
    const validRoles = [Role.SUPER_ADMIN, Role.ADMIN, Role.WAREHOUSE];
    if (!validRoles.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    // Check if admin exists
    const existingAdmin = await prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!existingAdmin) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    // Check if username already exists (exclude current admin)
    const usernameConflict = await prisma.admin.findFirst({
      where: {
        username,
        id: { not: adminId },
      },
    });

    if (usernameConflict) {
      return NextResponse.json(
        { error: "Username already exists" },
        { status: 409 }
      );
    }

    // Prepare update data
    const updateData: any = {
      name,
      username,
      role,
    };

    // Hash new password if provided
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    // Update admin
    const updatedAdmin = await prisma.admin.update({
      where: { id: adminId },
      data: updateData,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(updatedAdmin);
  } catch (error) {
    console.error("PUT /api/admins/[id] error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admins/[id] - ลบ Admin
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // Await params to get the actual values
    const params = await context.params;
    
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const adminId = parseInt(params.id);
    if (isNaN(adminId)) {
      return NextResponse.json({ error: "Invalid admin ID" }, { status: 400 });
    }

    // Check if admin exists
    const adminToDelete = await prisma.admin.findUnique({
      where: { id: adminId },
    });

    if (!adminToDelete) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    // Prevent deleting the last superadmin
    if (adminToDelete.role === Role.SUPER_ADMIN) {
      const superAdminCount = await prisma.admin.count({
        where: { role: Role.SUPER_ADMIN },
      });

      if (superAdminCount <= 1) {
        return NextResponse.json(
          {
            error: "Cannot delete the last super admin",
          },
          { status: 400 }
        );
      }
    }

    // Prevent self-deletion
    if (adminToDelete.id === user.id) {
      return NextResponse.json(
        {
          error: "Cannot delete your own account",
        },
        { status: 400 }
      );
    }

    // Delete admin
    await prisma.admin.update({
      where: { id: adminId },
      data: { status: Status.DELETED }, // Soft delete
    });

    return NextResponse.json({ message: "Admin deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/admins/[id] error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}