import { PrismaClient, Role, InventoryAction } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // ล้างข้อมูลเก่า
  await prisma.admin.deleteMany();
  await prisma.inventory.deleteMany();

  // สร้าง admin ตัวอย่าง
  const admins = [
    {
      name: "Super Admin",
      username: "AUM",
      password: await bcrypt.hash('system', 10),
      role: Role.SUPER_ADMIN,
    },
  ];

  for (const adminData of admins) {
    const admin = await prisma.admin.create({ data: adminData });
    console.log('Seed admin created:', admin);
  }

  // สร้าง inventory ตัวอย่าง
  const inventoryItems = [
    {
      barcode: '8850999320113',
      name: 'น้ำดื่ม สิงห์ 600 มล.',
      quantity: 100,
      unit: 'ขวด',
      shelfLocation: 'A-01',
      imageUrl: null,
      action: InventoryAction.IN,
      notes: 'สินค้าพร้อมจำหน่าย',
    },
    {
      barcode: '8851234567890',
      name: 'ข้าวสาร หอมมะลิ 5 กก.',
      quantity: 50,
      unit: 'ถุง',
      shelfLocation: 'B-05',
      imageUrl: null,
      action: InventoryAction.IN,
      notes: null,
    },
    {
      barcode: '8850123456789',
      name: 'น้ำมันพืช ตรา X 1 ลิตร',
      quantity: 75,
      unit: 'ขวด',
      shelfLocation: 'C-12',
      imageUrl: null,
      action: InventoryAction.IN,
      notes: null,
    },
  ];

  for (const item of inventoryItems) {
    const inventory = await prisma.inventory.create({ data: item });
    console.log('Seed inventory created:', inventory);
  }
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });