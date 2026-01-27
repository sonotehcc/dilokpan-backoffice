import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return decoded;
  } catch (error) {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ location: string }> }
) {
  try {
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { location: rawLocation } = await params;
    const location = decodeURIComponent(rawLocation);

    // ดึงข้อมูลสินค้าทั้งหมดในตำแหน่งนี้
    const allItems = await prisma.inventory.findMany({
      where: {
        shelfLocation: location,
      },
      orderBy: [
        { name: 'asc' },
        { barcode: 'asc' },
      ],
    });

    // รวมกลุ่มข้อมูล: barcode
    const groupedMap = new Map<string, {
      barcode: string;
      name: string;
      unit: string;
      totalQuantity: number;
      transactionCount: number;
      lastUpdated: Date;
      lastTransactionDateTime: string | null;
      imageUrl: string | null;
      lastImageId: number;
    }>();

    for (const item of allItems) {
      const key = item.barcode;

      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          barcode: item.barcode,
          name: item.name,
          unit: item.unit,
          totalQuantity: 0,
          transactionCount: 0,
          lastUpdated: item.updatedAt,
          lastTransactionDateTime: item.transactionDateTime,
          imageUrl: item.imageUrl,
          lastImageId: item.imageUrl ? item.id : 0,
        });
      }

      const group = groupedMap.get(key)!;

      // คำนวณ quantity ตาม action
      if (item.action === 'IN') {
        group.totalQuantity += parseFloat(item.quantity.toString());
      } else if (item.action === 'OUT') {
        group.totalQuantity -= parseFloat(item.quantity.toString());
      }

      group.transactionCount++;

      // อัพเดทวันที่ล่าสุด
      if (item.transactionDateTime && (!group.lastTransactionDateTime || item.transactionDateTime > group.lastTransactionDateTime)) {
        group.lastUpdated = item.updatedAt;
        group.lastTransactionDateTime = item.transactionDateTime;
      } else if (!item.transactionDateTime && item.updatedAt > group.lastUpdated) {
        group.lastUpdated = item.updatedAt;
      }

      // อัพเดท imageUrl จาก transaction ล่าสุดที่มีรูป
      if (item.imageUrl && item.id > group.lastImageId) {
        group.imageUrl = item.imageUrl;
        group.lastImageId = item.id;
      }
    }

    // แปลงเป็น array และเรียงลำดับ
    const formattedData = Array.from(groupedMap.values())
      .sort((a, b) => {
        // เรียงตามชื่อก่อน แล้ว barcode
        if (a.name !== b.name) return a.name.localeCompare(b.name);
        return a.barcode.localeCompare(b.barcode);
      })
      // ลบ lastImageId ออกจาก response (ใช้แค่ internal)
      .map(({ lastImageId, ...rest }) => rest);

    return NextResponse.json({
      success: true,
      data: formattedData,
      location: location,
    });

  } catch (error) {
    console.error('Error fetching location inventory:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
