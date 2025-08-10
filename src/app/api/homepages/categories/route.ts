import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const typeIds = searchParams.getAll('typeId');

    const categories = await prisma.category.findMany({
      where: {
        isActive: true,
        ...(typeIds.length > 0 && { 
          typeId: { 
            in: typeIds.map(id => parseInt(id)).filter(id => !isNaN(id))
          }
        })
      },
      orderBy: [
        { isPopular: 'desc' },
        { sortOrder: 'asc' },
        { name: 'asc' }
      ],
      include: {
        type: true,
        _count: {
          select: {
            products: true
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}