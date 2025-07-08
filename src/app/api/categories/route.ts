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

// GET /api/categories - ดึงข้อมูลหมวดหมู่สินค้าทั้งหมด
export async function GET(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const includeInactive = searchParams.get('includeInactive') === 'true';
    const typeId = searchParams.get('typeId');
    const isPopular = searchParams.get('isPopular') === 'true';
    const isFeatured = searchParams.get('isFeatured') === 'true';

    const skip = all ? 0 : (page - 1) * limit;
    const take = all ? undefined : limit;

    // Build where condition
    const where: any = {};
    
    if (!includeInactive) {
      where.isActive = true;
    }
    
    if (typeId) {
      where.typeId = parseInt(typeId);
    }
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    
    if (isPopular) {
      where.isPopular = true;
    }
    
    if (isFeatured) {
      where.isFeatured = true;
    }

    // Get total count
    const total = await prisma.category.count({ where });

    // Get paginated data
    const categories = await prisma.category.findMany({
      where,
      include: {
        type: true
      },
      orderBy: { sortOrder: 'asc' },
      skip,
      take,
    });

    return NextResponse.json({
      success: true,
      data: categories,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json({ 
      success: false,
      error: 'ไม่สามารถดึงข้อมูลหมวดหมู่ได้' 
    }, { status: 500 });
  }
}

// POST /api/categories - สร้างหมวดหมู่สินค้าใหม่
export async function POST(request: NextRequest) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { name, description, emoji, image, typeId, isPopular, isFeatured } = body;

    if (!typeId) {
      return NextResponse.json({ 
        success: false,
        error: 'กรุณาระบุประเภทสินค้า' 
      }, { status: 400 });
    }

    // ตรวจสอบชื่อซ้ำ
    const existingCategory = await prisma.category.findFirst({
      where: { 
        name: {
          equals: name,
          mode: 'insensitive'
        }
      }
    });

    if (existingCategory) {
      return NextResponse.json({ 
        success: false,
        error: 'ชื่อหมวดหมู่นี้มีอยู่แล้ว' 
      }, { status: 400 });
    }

    // ตรวจสอบว่า ProductType มีอยู่จริง
    const productType = await prisma.productType.findUnique({
      where: { id: parseInt(typeId) }
    });

    if (!productType) {
      return NextResponse.json({ 
        success: false,
        error: 'ไม่พบประเภทสินค้าที่ระบุ' 
      }, { status: 404 });
    }

    // สร้าง slug จากชื่อ
    const slug = name.toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    // หา sortOrder ล่าสุดในประเภทเดียวกัน
    const lastCategory = await prisma.category.findFirst({
      where: { typeId: parseInt(typeId) },
      orderBy: { sortOrder: 'desc' }
    });

    const category = await prisma.category.create({
      data: {
        name,
        description,
        emoji,
        slug,
        image,
        typeId: parseInt(typeId),
        isPopular: isPopular || false,
        isFeatured: isFeatured || false,
        sortOrder: (lastCategory?.sortOrder || 0) + 1
      },
      include: {
        type: true
      }
    });

    return NextResponse.json({
      success: true,
      message: 'สร้างหมวดหมู่สำเร็จ',
      data: category
    });

  } catch (error) {
    console.error('Error creating category:', error);
    return NextResponse.json({ 
      success: false,
      error: 'ไม่สามารถสร้างหมวดหมู่ได้' 
    }, { status: 500 });
  }
}