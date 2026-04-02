import { NextRequest, NextResponse } from 'next/server';
import { uploadToSpaces, validateFile, ALLOWED_FILE_TYPES } from '@/lib/digitalocean';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

function verifyPartnerToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    if (decoded.userType !== 'PARTNER') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

// POST /api/partner/upload - File upload for partners
export async function POST(request: NextRequest) {
  try {
    const partner = verifyPartnerToken(request);
    if (!partner) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const folder = (formData.get('folder') as string) || 'partner-products';
    const makePublic = (formData.get('makePublic') as string) !== 'false';
    const generateUniqueName = (formData.get('generateUniqueName') as string) !== 'false';
    const prefix = formData.get('prefix') as string;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Only allow partner-safe folders
    const allowedFolders = ['partner-products'];
    if (!allowedFolders.includes(folder)) {
      return NextResponse.json({ error: 'Invalid folder' }, { status: 400 });
    }

    const validFolders = Object.keys(ALLOWED_FILE_TYPES);
    if (!validFolders.includes(folder)) {
      return NextResponse.json({
        error: `Invalid folder. Allowed folders: ${validFolders.join(', ')}`,
      }, { status: 400 });
    }

    const validation = validateFile({
      size: file.size,
      type: file.type,
      name: file.name,
    }, folder);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadResult = await uploadToSpaces(buffer, file.name, file.type, {
      folder,
      generateUniqueName,
      makePublic,
      metadata: {
        uploadedBy: partner.username,
        partnerId: partner.id.toString(),
        originalName: file.name,
        ...(prefix && { prefix }),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        ...uploadResult,
        originalName: file.name,
        folder,
        uploadedBy: partner.username,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Error uploading partner file:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to upload file',
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
