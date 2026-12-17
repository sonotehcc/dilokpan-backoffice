import { NextRequest, NextResponse } from 'next/server';
import prisma from "@/lib/prisma";
import * as XLSX from 'xlsx';
import jwt from 'jsonwebtoken';

export async function GET(request: NextRequest) {
  try {
    // Authentication check
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const typeId = searchParams.get('typeId');
    const categoryId = searchParams.get('categoryId');
    const isPromotion = searchParams.get('isPromotion') === 'true';
    const isPopular = searchParams.get('isPopular') === 'true';
    const isFeatured = searchParams.get('isFeatured') === 'true';
    const isActive = searchParams.get('isActive') !== 'false';

    // Build where clause
    const where: any = {
      isActive: isActive,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (typeId) {
      where.types = {
        some: {
          typeId: parseInt(typeId),
        },
      };
    }

    if (categoryId) {
      where.categories = {
        some: {
          categoryId: parseInt(categoryId),
        },
      };
    }

    if (isPromotion) {
      where.promotionPrice = { not: null };
    }

    if (isPopular) {
      where.OR = [
        ...(where.OR || []),
        {
          types: {
            some: {
              type: { isPopular: true },
            },
          },
        },
        {
          categories: {
            some: {
              category: { isPopular: true },
            },
          },
        },
      ];
    }

    if (isFeatured) {
      where.OR = [
        ...(where.OR || []),
        {
          types: {
            some: {
              type: { isFeatured: true },
            },
          },
        },
        {
          categories: {
            some: {
              category: { isFeatured: true },
            },
          },
        },
      ];
    }

    // Fetch products with cursor-based pagination to prevent memory overflow
    // จำกัดสูงสุด 10,000 รายการต่อ export
    const MAX_EXPORT = 10000;
    const BATCH_SIZE = 1000;

    let allProducts: any[] = [];
    let cursor: number | undefined = undefined;
    let fetchedCount = 0;

    while (fetchedCount < MAX_EXPORT) {
      const batch: any[] = await prisma.product.findMany({
        where,
        take: BATCH_SIZE,
        skip: cursor ? 1 : 0,
        cursor: cursor ? { id: cursor } : undefined,
        include: {
          types: {
            select: {
              type: { select: { id: true, name: true } }
            },
          },
          categories: {
            select: {
              category: { select: { id: true, name: true } }
            },
          },
        },
        orderBy: [
          { sortOrder: 'asc' },
          { createdAt: 'desc' },
        ],
      });

      if (batch.length === 0) break;

      allProducts.push(...batch);
      fetchedCount += batch.length;
      cursor = batch[batch.length - 1].id;

      // ถ้า batch น้อยกว่า BATCH_SIZE แสดงว่าหมดแล้ว
      if (batch.length < BATCH_SIZE) break;
    }

    const products = allProducts;

    // URL หน้าสินค้าบนหน้าร้าน จาก template ใน env เช่น https://example.com/products/{slug}
    const urlTemplate = process.env.STOREFRONT_PRODUCT_URL_TEMPLATE || '';
    const buildProductUrl = (product: any, encode: boolean) => {
      if (!urlTemplate) return '';
      const enc = (v: unknown) => (encode ? encodeURIComponent(String(v)) : String(v));
      return urlTemplate
        .replace(/\{slug\}/g, enc(product.slug))
        .replace(/\{id\}/g, enc(product.id))
        .replace(/\{code\}/g, enc(product.code));
    };

    // Transform data for Excel
    const excelData = products.map((product) => ({
      'รหัสสินค้า': product.code,
      'Slug (URL)': product.slug,
      'URL': buildProductUrl(product, false),
      'ชื่อสินค้า': product.name,
      'คำอธิบาย': product.description || '',
      'ราคาปกติ': Number(product.price),
      'ราคาสมาชิก': product.memberPrice ? Number(product.memberPrice) : '',
      'ราคาโปรโมชั่น': product.promotionPrice ? Number(product.promotionPrice) : '',
      'หน่วย': product.unit || '',
      'เงื่อนไขโปรโมชั่น': product.conditionPromotion || '',
      'แท็ก': product.isPopular ? 'ถูกชัวร์ ขายก็รวย ใช้ก็ดี' : '',
      'ประเภทสินค้า': product.types?.map((t: any) => t.type?.name).filter(Boolean).join(', ') || '',
      'หมวดหมู่สินค้า': product.categories?.map((c: any) => c.category?.name).filter(Boolean).join(', ') || '',
      'รูปสินค้าหลัก': product.productImage || '',
      'รูปป้ายราคา': product.labelImage || '',
      'รูปโปรโมชั่น': product.promotionImage || '',
      // 'สถานะ': product.isActive ? 'ใช้งาน' : 'ไม่ใช้งาน',
      'วันที่สร้าง': product.createdAt.toISOString().split('T')[0],
      // 'วันที่อัปเดต': product.updatedAt.toISOString().split('T')[0],
    }));

    // Create workbook
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Set column widths
    const colWidths = [
      { wch: 15 }, // รหัสสินค้า
      { wch: 40 }, // Slug (URL)
      { wch: 60 }, // URL
      { wch: 30 }, // ชื่อสินค้า
      { wch: 40 }, // คำอธิบาย
      { wch: 12 }, // ราคาปกติ
      { wch: 12 }, // ราคาสมาชิก
      { wch: 15 }, // ราคาโปรโมชั่น
      { wch: 10 }, // หน่วย
      { wch: 25 }, // เงื่อนไขโปรโมชั่น
      { wch: 25 }, // แท็ก
      { wch: 20 }, // ประเภทสินค้า
      { wch: 20 }, // หมวดหมู่สินค้า
      { wch: 30 }, // รูปสินค้าหลัก
      { wch: 30 }, // รูปป้ายราคา
      { wch: 30 }, // รูปโปรโมชั่น
      // { wch: 10 }, // สถานะ
      { wch: 12 }, // วันที่สร้าง
      // { wch: 12 }, // วันที่อัปเดต
    ];
    worksheet['!cols'] = colWidths;

    // ทำให้คอลัมน์ URL (คอลัมน์ C) คลิกเปิดได้ ตัวอักษรที่แสดงยังเป็นภาษาไทยอ่านง่าย
    // ส่วนลิงก์จริงเข้ารหัสไว้ให้เปิดได้ทุกโปรแกรม
    if (urlTemplate) {
      products.forEach((product, i) => {
        const cell = worksheet[XLSX.utils.encode_cell({ r: i + 1, c: 2 })];
        if (cell) cell.l = { Target: buildProductUrl(product, true) };
      });
    }

    XLSX.utils.book_append_sheet(workbook, worksheet, 'สินค้า');

    // Generate buffer
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // Return file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="products_${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });

  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}