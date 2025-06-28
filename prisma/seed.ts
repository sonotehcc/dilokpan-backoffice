import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // ล้างข้อมูลเก่า
  await prisma.admin.deleteMany();

  // สร้าง admin ตัวอย่าง
  const admins = [
    {
      name: "Super Admin",
      username: "superadmin",
      password: await bcrypt.hash('12345678', 10),
      role: Role.SUPER_ADMIN,
    },
    {
      name: "Admin User",
      username: "admin",
      password: await bcrypt.hash('12345678', 10),
      role: Role.ADMIN,
    }
  ];

  for (const adminData of admins) {
    const admin = await prisma.admin.create({ data: adminData });
    console.log('Seed admin created:', admin);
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