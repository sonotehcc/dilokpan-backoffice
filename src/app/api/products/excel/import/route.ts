import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import * as XLSX from "xlsx";
import jwt from "jsonwebtoken";
import { setProgress } from "@/lib/progress-store";

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";
const BATCH_SIZE = 200; // Batch size for processing large datasets

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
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

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get file from form data
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const sessionId = formData.get("sessionId") as string || `import-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // ตรวจสอบขนาดไฟล์ (จำกัดที่ 50MB)
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ 
        error: "ไฟล์ใหญ่เกินไป กรุณาใช้ไฟล์ที่มีขนาดไม่เกิน 50MB" 
      }, { status: 400 });
    }

    // Initialize progress
    setProgress(sessionId, 0, "กำลังอ่านไฟล์ Excel...");

    // Read file
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer);
    const worksheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[worksheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);

    setProgress(sessionId, 5, `พบข้อมูล ${data.length} รายการ กำลังเตรียมประมวลผล...`);

    if (data.length === 0) {
      setProgress(sessionId, 100, "ไฟล์ว่างเปล่า", true, { error: "ไฟล์ว่างเปล่า" });
      return NextResponse.json({ error: "ไฟล์ว่างเปล่า" }, { status: 400 });
    }

    let updated = 0;
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];
    let linkedTypes = 0;
    let linkedCategories = 0;
    let processedCount = 0;

    // Helper function to generate slug
    const generateSlug = (name: string, code: string) => {
      const slug = name
        .toLowerCase()
        .replace(/\s+/g, "-") // แปลง space เป็น -
        .replace(/[^\u0E00-\u0E7Fa-z0-9\-]/g, "") // เก็บเฉพาะตัวอักษรไทย อังกฤษ ตัวเลข และ -
        .replace(/-+/g, "-") // ลด - ที่ซ้ำกัน
        .replace(/^-+|-+$/g, "");
      return `${slug}-${Date.now()}` || code.toLowerCase();
    };

    // Process data in batches to avoid memory overflow and provide progress updates
    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      const batch = data.slice(i, i + BATCH_SIZE);
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(data.length / BATCH_SIZE);
      const progressPercent = Math.round(10 + (i / data.length) * 85); // 10-95% for processing
      
      setProgress(sessionId, progressPercent, `กำลังประมวลผล batch ${batchNumber}/${totalBatches} (${progressPercent}%)`);

      for (const row of batch) {
        try {
          processedCount++;
          const rowData = row as any;

          // ตรวจสอบว่ามีรหัสสินค้า
          const productCode = rowData["รหัสสินค้า"]?.toString().trim();
          if (!productCode) {
            skipped++;
            continue;
          }

          // หาสินค้าที่มีอยู่แล้ว
          const existingProduct = await prisma.product.findUnique({
            where: { code: productCode },
          });

          // เตรียมข้อมูลสำหรับอัปเดตหรือสร้างใหม่
          const productData: any = {};

          // ประมวลผลข้อมูลจาก Excel
          if ("ชื่อสินค้า" in rowData) {
            const name = rowData["ชื่อสินค้า"];
            if (name === "" || name === null || name === undefined) {
              productData.name = null;
            } else {
              productData.name = name.toString().trim();
            }
          }

          if ("คำอธิบาย" in rowData) {
            const description = rowData["คำอธิบาย"];
            if (description === "" || description === null || description === undefined) {
              productData.description = null;
            } else {
              productData.description = description.toString().trim();
            }
          }

          if ("ราคาปกติ" in rowData) {
            const regularPrice = rowData["ราคาปกติ"];
            if (regularPrice === "" || regularPrice === null || regularPrice === undefined) {
              productData.price = null;
            } else {
              const price = parseFloat(regularPrice.toString());
              if (!isNaN(price) && price >= 0) {
                productData.price = price;
              }
            }
          }

          if ("ราคาสมาชิก" in rowData) {
            const memberPrice = rowData["ราคาสมาชิก"];
            if (memberPrice === "" || memberPrice === null || memberPrice === undefined) {
              productData.memberPrice = null;
            } else {
              const price = parseFloat(memberPrice.toString());
              if (!isNaN(price) && price >= 0) {
                productData.memberPrice = price;
              } else {
                productData.memberPrice = null;
              }
            }
          }

          if ("ราคาโปรโมชั่น" in rowData) {
            const promo = rowData["ราคาโปรโมชั่น"];
            if (promo === "" || promo === null || promo === undefined) {
              productData.promotionPrice = null;
            } else {
              const promotionPrice = parseFloat(promo.toString());
              productData.promotionPrice = !isNaN(promotionPrice)
                ? promotionPrice
                : null;
            }
          }

          if ("หน่วย" in rowData) {
            const unit = rowData["หน่วย"];
            if (unit === "" || unit === null || unit === undefined) {
              productData.unit = null;
            } else {
              productData.unit = unit.toString().trim();
            }
          }

          if ("เงื่อนไขโปรโมชั่น" in rowData) {
            const condition = rowData["เงื่อนไขโปรโมชั่น"];
            if (condition === "" || condition === null || condition === undefined) {
              productData.conditionPromotion = null;
            } else {
              productData.conditionPromotion = condition.toString().trim() !== ""
                ? condition.toString().trim()
                : null;
            }
          }

          if ("รูปสินค้าหลัก" in rowData) {
            const productImage = rowData["รูปสินค้าหลัก"];
            if (productImage === "" || productImage === null || productImage === undefined) {
              productData.productImage = null;
            } else {
              productData.productImage = productImage.toString().trim();
            }
          }

          if ("รูปป้ายราคา" in rowData) {
            const labelImage = rowData["รูปป้ายราคา"];
            if (labelImage === "" || labelImage === null || labelImage === undefined) {
              productData.labelImage = null;
            } else {
              productData.labelImage = labelImage.toString().trim();
            }
          }

          if ("รูปโปรโมชั่น" in rowData) {
            const promotionImage = rowData["รูปโปรโมชั่น"];
            if (promotionImage === "" || promotionImage === null || promotionImage === undefined) {
              productData.promotionImage = null;
            } else {
              productData.promotionImage = promotionImage.toString().trim();
            }
          }

          if ("แท็ก" in rowData) {
            const tag = rowData["แท็ก"];
            if (tag === "" || tag === null || tag === undefined) {
              productData.isPopular = false;
            } else {
              const tagValue = tag.toString().trim();
              productData.isPopular = tagValue === "ถูกชัวร์ ขายก็รวย ใช้ก็ดี";
            }
          }

          if ("สถานะ" in rowData) {
            const status = rowData["สถานะ"];
            if (status === "" || status === null || status === undefined) {
              // ไม่ต้องกำหนดค่า isActive ถ้าไม่มีข้อมูล
            } else {
              const statusValue = status.toString().trim();
              productData.isActive = statusValue === "ใช้งาน";
            }
          }

          // ประมวลผลประเภทสินค้าและหมวดหมู่สินค้า
          const productTypeIds: number[] = [];
          const categoryIds: number[] = [];

          // ประมวลผลประเภทสินค้า
          if (rowData["ประเภทสินค้า"]) {
            const productTypeNames = rowData["ประเภทสินค้า"]
              .toString()
              .split(",")
              .map((name: string) => name.trim())
              .filter((name: string) => name.length > 0);

            for (const typeName of productTypeNames) {
              const existingType = await prisma.productType.findFirst({
                where: {
                  name: {
                    equals: typeName,
                    mode: "insensitive",
                  },
                  isActive: true,
                },
              });

              if (existingType) {
                productTypeIds.push(existingType.id);
                linkedTypes++;
              }
            }
          }

          // ประมวลผลหมวดหมู่สินค้า
          if (rowData["หมวดหมู่สินค้า"]) {
            const categoryNames = rowData["หมวดหมู่สินค้า"]
              .toString()
              .split(",")
              .map((name: string) => name.trim())
              .filter((name: string) => name.length > 0);

            for (const categoryName of categoryNames) {
              const existingCategory = await prisma.category.findFirst({
                where: {
                  name: {
                    equals: categoryName,
                    mode: "insensitive",
                  },
                  isActive: true,
                },
              });

              if (existingCategory) {
                categoryIds.push(existingCategory.id);
                linkedCategories++;
              }
            }
          }

          if (existingProduct) {
            // อัปเดตสินค้าที่มีอยู่แล้ว
            if (
              Object.keys(productData).length > 0 ||
              productTypeIds.length > 0 ||
              categoryIds.length > 0
            ) {
              // อัปเดตข้อมูลสินค้า
              await prisma.product.update({
                where: { code: productCode },
                data: {
                  ...productData,
                  updatedAt: new Date(),
                },
              });

              // จัดการการเชื่อมโยงประเภทสินค้า
              if (productTypeIds.length > 0) {
                // ลบการเชื่อมโยงเดิม
                await prisma.productTypeRelation.deleteMany({
                  where: { productId: existingProduct.id },
                });
                // เพิ่มการเชื่อมโยงใหม่
                await prisma.productTypeRelation.createMany({
                  data: productTypeIds.map((typeId) => ({
                    productId: existingProduct.id,
                    typeId: typeId,
                  })),
                });
              }

              // จัดการการเชื่อมโยงหมวดหมู่สินค้า
              if (categoryIds.length > 0) {
                // ลบการเชื่อมโยงเดิม
                await prisma.productCategoryRelation.deleteMany({
                  where: { productId: existingProduct.id },
                });
                // เพิ่มการเชื่อมโยงใหม่
                await prisma.productCategoryRelation.createMany({
                  data: categoryIds.map((categoryId) => ({
                    productId: existingProduct.id,
                    categoryId: categoryId,
                  })),
                });
              }

              updated++;
            } else {
              skipped++;
            }
          } else {
            // สร้างสินค้าใหม่
            const productName = productData.name || `สินค้า ${productCode}`;
            const productPrice = productData.price || 0;

            // ตรวจสอบข้อมูลที่จำเป็นสำหรับการสร้างสินค้าใหม่
            if (!productName || productPrice < 0) {
              skipped++;
              if (errors.length < 50) {
                errors.push(
                  `รหัสสินค้า ${productCode}: ข้อมูลไม่ครบถ้วนสำหรับการสร้างสินค้าใหม่`
                );
              }
              continue;
            }

            // สร้าง slug ที่ไม่ซ้ำ
            let baseSlug = generateSlug(productName, productCode);
            let slug = baseSlug;
            let counter = 1;

            // ตรวจสอบว่า slug ซ้ำหรือไม่
            while (await prisma.product.findUnique({ where: { slug } })) {
              slug = `${baseSlug}-${counter}`;
              counter++;
            }

            const newProduct = await prisma.product.create({
              data: {
                code: productCode,
                name: productName,
                slug,
                price: productPrice,
                description: productData.description || null,
                memberPrice: productData.memberPrice || null,
                promotionPrice: productData.promotionPrice || null,
                unit: productData.unit || null,
                conditionPromotion: productData.conditionPromotion || null,
                productImage: productData.productImage || null,
                labelImage: productData.labelImage || null,
                promotionImage: productData.promotionImage || null,
                isActive:
                  productData.isActive !== undefined
                    ? productData.isActive
                    : true,
                isPopular:
                  productData.isPopular !== undefined
                    ? productData.isPopular
                    : false,
                sortOrder: 0,
              },
            });

            // เชื่อมโยงกับประเภทสินค้า
            if (productTypeIds.length > 0) {
              await prisma.productTypeRelation.createMany({
                data: productTypeIds.map((typeId) => ({
                  productId: newProduct.id,
                  typeId: typeId,
                })),
              });
            }

            // เชื่อมโยงกับหมวดหมู่สินค้า
            if (categoryIds.length > 0) {
              await prisma.productCategoryRelation.createMany({
                data: categoryIds.map((categoryId) => ({
                  productId: newProduct.id,
                  categoryId: categoryId,
                })),
              });
            }
            created++;
          }
        } catch (error) {
          console.error("Error processing row:", error);
          skipped++;
          if (errors.length < 50) {
            errors.push(`เกิดข้อผิดพลาดในแถว ${processedCount}: ${(error as Error).message}`);
          }
        }
      }

      // Update progress after each batch
      const currentPercent = Math.round(10 + ((i + batch.length) / data.length) * 85);
      setProgress(sessionId, currentPercent, `เสร็จสิ้น batch ${batchNumber}/${totalBatches} (+${batch.length} รายการ)`);
    }

    const result = {
      success: true,
      message: "Import completed successfully",
      created,
      updated,
      skipped,
      linkedTypes,
      linkedCategories,
      totalProcessed: data.length,
      errors: errors.slice(0, 20), // แสดง 20 error แรก
      sessionId
    };

    setProgress(sessionId, 100, "เสร็จสิ้นการ Import", true, result);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Import error:", error);
    
    // Set error progress if sessionId exists
    try {
      const formData = await request.formData();
      const sessionId = formData.get("sessionId") as string;
      if (sessionId) {
        setProgress(sessionId, 100, "เกิดข้อผิดพลาดในการ Import", true, { error: "เกิดข้อผิดพลาดในการ Import ข้อมูล" });
      }
    } catch {}
    
    return NextResponse.json({ 
      error: "เกิดข้อผิดพลาดในการ Import ข้อมูล" 
    }, { status: 500 });
  }
}
