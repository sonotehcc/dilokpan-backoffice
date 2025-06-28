import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const productTypes = await prisma.productType.findMany({
      where: {
        isActive: true,
      },
      orderBy: [
        { isPopular: 'desc' },
        { sortOrder: 'asc' },
        { name: 'asc' }
      ],
      include: {
        _count: {
          select: {
            products: true
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      data: productTypes
    });
  } catch (error) {
    console.error('Error fetching product types:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch product types' },
      { status: 500 }
    );
  }
}