import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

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

// PUT /api/categories/[id] - อัปเดตหมวดหมู่สินค้า
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;

    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = parseInt(params.id);
    const body = await request.json();
    const { name, description, emoji, image, typeId, isPopular, isFeatured } = body;

    // ตรวจสอบชื่อซ้ำ (ยกเว้น category ปัจจุบัน)
    const existingCategory = await prisma.category.findFirst({
      where: { 
        name: {
          equals: name,
          mode: 'insensitive'
        },
        id: {
          not: id
        }
      }
    });

    if (existingCategory) {
      return NextResponse.json({ 
        success: false,
        error: 'ชื่อหมวดหมู่นี้มีอยู่แล้ว' 
      }, { status: 400 });
    }
    
    // อัปเดต slug จากชื่อใหม่ (ถ้ามีการเปลี่ยนชื่อ)
    const slug = name.toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const category = await prisma.category.update({
      where: { id },
      data: {
        name,
        description,
        emoji,
        slug,
        image,
        typeId: parseInt(typeId),
        isPopular: isPopular || false,
        isFeatured: isFeatured || false,
      },
      include: {
        type: true
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Category updated successfully',
      data: category
    });

  } catch (error) {
    console.error('Error updating category:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to update category' 
    }, { status: 500 });
  }
}

// PATCH /api/categories/[id] - Soft delete/restore หมวดหมู่สินค้า
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const id = parseInt(params.id);
    const body = await request.json();
    const { isActive } = body;

    // ถ้าเป็นการ deactivate ให้เพิ่ม timestamp ลงใน slug
    let updateData: any = { isActive };
    
    if (!isActive) {
      const currentCategory = await prisma.category.findUnique({
        where: { id }
      });
      
      if (currentCategory) {
        updateData.slug = `${currentCategory.slug}-deleted-${Date.now()}`;
      }
    }

    const category = await prisma.category.update({
      where: { id },
      data: updateData,
      include: {
        type: true
      }
    });

    return NextResponse.json({
      success: true,
      message: `Category ${isActive ? 'restored' : 'deactivated'} successfully`,
      data: category
    });

  } catch (error) {
    console.error('Error updating category status:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to update category status' 
    }, { status: 500 });
  }
}