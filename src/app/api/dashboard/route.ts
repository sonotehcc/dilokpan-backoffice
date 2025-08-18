import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET() {
  try {
    // กำหนดวันนี้ (เริ่มต้นและสิ้นสุดของวัน)
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    // กำหนดช่วงเวลาสำหรับงานค้าง (ตั้งแต่เมื่อวานขึ้นไป)
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

    // ดึงข้อมูลสถิติต่างๆ
    const [
      adminCount,
      employeeCount,
      productCount,
      departmentCount,
      todayAdminCount,
      todayEmployeeCount,
      todayProductCount,
      todayDepartmentCount,
      totalJobsToday,
      pendingJobsToday,
      overduePendingJobs,
      employeesByDepartment,
      productsByType
    ] = await Promise.all([
      // นับจำนวน Admin ที่ active
      prisma.admin.count({
        where: { status: 'ACTIVE' }
      }),
      
      // นับจำนวน Employee ที่ active
      prisma.employee.count({
        where: { status: 'ACTIVE' }
      }),
      
      // นับจำนวน Product ที่ active
      prisma.product.count({
        where: { isActive: true }
      }),
      
      // นับจำนวน Department ที่ active
      prisma.department.count({
        where: { status: 'ACTIVE' }
      }),

      // นับจำนวนที่เพิ่มขึ้นในวันนี้
      prisma.admin.count({
        where: { 
          status: 'ACTIVE',
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          }
        }
      }),

      prisma.employee.count({
        where: { 
          status: 'ACTIVE',
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          }
        }
      }),

      prisma.product.count({
        where: { 
          isActive: true,
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          }
        }
      }),

      prisma.department.count({
        where: { 
          status: 'ACTIVE',
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          }
        }
      }),

      // นับจำนวนงานทั้งหมดวันนี้
      prisma.jobOrder.count({
        where: {
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          }
        }
      }),

      // นับจำนวนงานที่ยังไม่ปิด (วันนี้)
      prisma.jobOrder.count({
        where: {
          createdAt: {
            gte: startOfDay,
            lt: endOfDay
          },
          status: {
            in: ['PENDING', 'IN_PROGRESS']
          }
        }
      }),

      // นับจำนวนงานที่ยังไม่ปิด (ตั้งแต่เมื่อวานเป็นต้นไป)
      prisma.jobOrder.count({
        where: {
          createdAt: {
            lt: yesterday
          },
          status: {
            in: ['PENDING', 'IN_PROGRESS']
          }
        }
      }),
      
      // พนักงานตามแผนก
      prisma.department.findMany({
        where: { status: 'ACTIVE' },
        include: {
          _count: {
            select: {
              employees: {
                where: { status: 'ACTIVE' }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      }),
      
      // สินค้าตามประเภท
      prisma.productType.findMany({
        where: { isActive: true },
        include: {
          _count: {
            select: {
              products: {
                where: {
                  product: { isActive: true }
                }
              }
            }
          }
        },
        orderBy: { name: 'asc' }
      })
    ]);

    // คำนวณสีสำหรับ chart
    const colors = [
      'bg-blue-500',
      'bg-green-500', 
      'bg-purple-500',
      'bg-orange-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-yellow-500',
      'bg-red-500'
    ];

    // จัดรูปแบบข้อมูลพนักงานตามแผนก
    const employeeData = employeesByDepartment.map((dept, index) => ({
      department: dept.name,
      count: dept._count.employees,
      color: colors[index % colors.length]
    }));

    // จัดรูปแบบข้อมูลสินค้าตามประเภท
    const productTypeData = productsByType.map((type, index) => ({
      type: type.name,
      count: type._count.products,
      color: colors[index % colors.length]
    }));

    // ข้อมูลสถิติหลัก
    const stats = [
      {
        name: "ผู้ดูแลระบบ",
        value: adminCount.toString(),
        icon: "UsersIcon",
        change: `+${todayAdminCount} วันนี้`,
        changeType: "positive",
        bgColor: "bg-gradient-to-r from-blue-500 to-blue-600",
        textColor: "text-blue-600"
      },
      {
        name: "พนักงาน",
        value: employeeCount.toString(),
        icon: "UserGroupIcon",
        change: `+${todayEmployeeCount} วันนี้`,
        changeType: "positive",
        bgColor: "bg-gradient-to-r from-green-500 to-green-600",
        textColor: "text-green-600"
      },
      {
        name: "สินค้า",
        value: productCount.toString(),
        icon: "CubeIcon",
        change: `+${todayProductCount} วันนี้`,
        changeType: "positive",
        bgColor: "bg-gradient-to-r from-purple-500 to-purple-600",
        textColor: "text-purple-600"
      },
      {
        name: "แผนก",
        value: departmentCount.toString(),
        icon: "BuildingOfficeIcon",
        change: `+${todayDepartmentCount} วันนี้`,
        changeType: "positive",
        bgColor: "bg-gradient-to-r from-orange-500 to-orange-600",
        textColor: "text-orange-600"
      }
    ];

    return NextResponse.json({
      success: true,
      data: {
        stats,
        employeeData,
        productTypeData,
        summary: {
          totalAdmins: adminCount,
          totalEmployees: employeeCount,
          totalProducts: productCount,
          totalDepartments: departmentCount,
          totalJobsToday,
          pendingJobsToday,
          overduePendingJobs
        }
      }
    });

  } catch (error) {
    console.error('Dashboard API Error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'เกิดข้อผิดพลาดในการดึงข้อมูล dashboard' 
      },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}