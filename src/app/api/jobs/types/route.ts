import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    // ดึงประเภทงานที่ไม่ซ้ำกันจากตาราง JobOrder
    const jobTypes = await prisma.jobOrder.findMany({
      where: {
        jobType: {
          not: null,
          notIn: ['', ' ']
        }
      },
      select: {
        jobType: true
      },
      distinct: ['jobType'],
      orderBy: {
        jobType: 'asc'
      }
    });

    // กรองและจัดรูปแบบข้อมูล
    const uniqueJobTypes = jobTypes
      .map(job => job.jobType)
      .filter((type): type is string => type !== null && type.trim() !== '')
      .sort();

    return NextResponse.json({
      success: true,
      jobTypes: uniqueJobTypes
    });

  } catch (error) {
    console.error('Job types API Error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'เกิดข้อผิดพลาดในการดึงข้อมูลประเภทงาน' 
      },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}