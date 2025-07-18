import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import * as XLSX from "xlsx";

const JWT_SECRET = process.env.JWT_SECRET || "YOUR_SECRET_KEY";
const BATCH_SIZE = 1000; // ประมวลผลครั้งละ 1000 records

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

// Process batch with transaction
async function processBatch(batch: any[], batchNumber: number) {
  const results = {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: [] as string[],
  };

  try {
    // Use transaction for better performance
    await prisma.$transaction(
      async (tx) => {
        for (const row of batch) {
          try {
            const code = row["รหัสซื้อขาย"]?.toString().trim();
            const name = row["ชื่อ"]?.toString().trim();
            const unit = row["หน่วย"]?.toString().trim();

            if (!code || !name || !unit) {
              results.skipped++;
              results.errors.push(
                `Batch ${batchNumber}: ข้อมูลไม่ครบถ้วน - รหัส: ${
                  code || "ไม่มี"
                }`
              );
              continue;
            }

            // Use upsert for better performance
            const existingProduct = await tx.simpleProduct.findFirst({
              where: { code },
            });

            if (existingProduct) {
              await tx.simpleProduct.update({
                where: { id: existingProduct.id },
                data: {
                  name,
                  unit,
                  updatedAt: new Date(),
                },
              });
              results.updated++;
            } else {
              await tx.simpleProduct.create({
                data: {
                  code,
                  name,
                  unit,
                },
              });
              results.created++;
            }
          } catch (error) {
            console.error(`Error in batch ${batchNumber}:`, error);
            results.skipped++;
            results.errors.push(
              `Batch ${batchNumber}: ${
                error instanceof Error ? error.message : "Unknown error"
              }`
            );
          }
        }
      },
      {
        timeout: 60000, // 60 seconds timeout for each batch
      }
    );
  } catch (error) {
    console.error(`Batch ${batchNumber} transaction failed:`, error);
    results.errors.push(
      `Batch ${batchNumber} transaction failed: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
    results.skipped += batch.length;
  }

  return results;
}

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Check file size (limit to 100MB)
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 100MB" },
        { status: 400 }
      );
    }

    console.log(
      `Starting import process for file: ${file.name}, size: ${(
        file.size /
        1024 /
        1024
      ).toFixed(2)} MB`
    );

    // Read Excel file
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {
      type: "buffer",
      cellDates: false,
      cellNF: false,
      cellText: false,
    });

    const worksheet = workbook.Sheets[workbook.SheetNames[0]];

    // Read data in streaming fashion if possible
    const data = XLSX.utils.sheet_to_json(worksheet, {
      defval: "",
      blankrows: false,
    });

    console.log(`Total rows to process: ${data.length}`);

    if (data.length > 1000000) {
      return NextResponse.json(
        { error: "Too many rows. Maximum is 1,000,000 rows" },
        { status: 400 }
      );
    }

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    const allErrors: string[] = [];

    // Process in batches
    const totalBatches = Math.ceil(data.length / BATCH_SIZE);
    console.log(
      `Processing ${totalBatches} batches of ${BATCH_SIZE} records each`
    );

    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      const batch = data.slice(i, i + BATCH_SIZE);
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;

      console.log(
        `Processing batch ${batchNumber}/${totalBatches} (${batch.length} records)`
      );

      try {
        const batchResult = await processBatch(batch, batchNumber);

        totalCreated += batchResult.created;
        totalUpdated += batchResult.updated;
        totalSkipped += batchResult.skipped;
        allErrors.push(...batchResult.errors);

        // Add small delay between batches to prevent overwhelming the database
        if (batchNumber < totalBatches) {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      } catch (error) {
        console.error(`Batch ${batchNumber} failed:`, error);
        totalSkipped += batch.length;
        allErrors.push(
          `Batch ${batchNumber} completely failed: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }

    console.log(
      `Import completed. Created: ${totalCreated}, Updated: ${totalUpdated}, Skipped: ${totalSkipped}`
    );

    return NextResponse.json({
      success: true,
      message: "Import completed successfully",
      created: totalCreated,
      updated: totalUpdated,
      skipped: totalSkipped,
      totalProcessed: data.length,
      errors: allErrors.slice(0, 20), // แสดงแค่ 20 error แรก
      summary: {
        totalBatches,
        batchSize: BATCH_SIZE,
        fileSize: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
        processingTime: "Completed",
      },
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json(
      {
        error: "Import failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
