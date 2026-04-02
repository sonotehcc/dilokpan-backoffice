import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting partner system settings seed...');

  // Seed system settings
  const settings = [
    {
      key: 'partner_terms_text',
      value: `ข้อกำหนดและเงื่อนไขสำหรับคู่ค้า DILOKPUN

1. ข้อมูลทั่วไป
   1.1 คู่ค้าต้องให้ข้อมูลที่ถูกต้องและครบถ้วนในการลงทะเบียน
   1.2 คู่ค้าต้องรับผิดชอบในการอัพเดตข้อมูลให้เป็นปัจจุบัน

2. การเสนอสินค้า
   2.1 สินค้าที่เสนอต้องมีคุณภาพตามมาตรฐาน
   2.2 ข้อมูลสินค้าต้องถูกต้อง ครบถ้วน และตรงตามความเป็นจริง
   2.3 รูปภาพสินค้าต้องชัดเจนและเป็นภาพจริงของสินค้า

3. ราคาและการชำระเงิน
   3.1 ราคาที่แจ้งต้องเป็นราคาสุทธิ รวม VAT แล้ว
   3.2 ราคาที่เสนอต้องคงที่อย่างน้อย 3 เดือน

4. การส่งมอบสินค้า
   4.1 คู่ค้าต้องส่งมอบสินค้าตามเวลาที่ตกลง
   4.2 สินค้าต้องมีอายุใช้งานเหลืออย่างน้อย 6 เดือน

5. การรับประกันคุณภาพ
   5.1 คู่ค้ารับประกันคุณภาพสินค้าตามข้อตกลง
   5.2 สินค้าที่มีปัญหาจะต้องเปลี่ยนคืนภายใน 7 วัน

6. ความรับผิดชอบ
   6.1 คู่ค้าต้องรับผิดชอบในกรณีสินค้ามีปัญหาหรือไม่ตรงตามข้อกำหนด
   6.2 คู่ค้าต้องรับผิดชอบค่าใช้จ่ายที่เกิดจากสินค้ามีปัญหา

ข้าพเจ้ายอมรับและรับทราบเงื่อนไขข้างต้นทุกประการ`,
    },
    {
      key: 'partner_terms_version',
      value: '1.0',
    },
    {
      key: 'partner_video_url',
      value: '',
    },
    {
      key: 'partner_video_thumbnail_url',
      value: '',
    },
  ];

  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
    console.log(`✓ Created/Updated setting: ${setting.key}`);
  }

  console.log('✓ Partner system settings seed completed!');
}

main()
  .catch((e) => {
    console.error('Error seeding partner settings:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
