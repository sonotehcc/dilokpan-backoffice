import { NextRequest, NextResponse } from 'next/server';
import { uploadToSpaces, validateFile, ALLOWED_FILE_TYPES, MAX_FILE_SIZES } from '@/lib/digitalocean';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_SECRET_KEY';

// Helper function to verify JWT token
function verifyToken(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
}

// POST /api/upload - Universal file upload
export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check permission
    if (![Role.SUPER_ADMIN, Role.ADMIN].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const folder = (formData.get('folder') as string) || 'attachments';
    const makePublic = (formData.get('makePublic') as string) !== 'false'; // Default true
    const generateUniqueName = (formData.get('generateUniqueName') as string) !== 'false'; // Default true
    const prefix = formData.get('prefix') as string; // Optional prefix for filename

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate folder
    const validFolders = Object.keys(ALLOWED_FILE_TYPES);
    if (!validFolders.includes(folder)) {
      return NextResponse.json({ 
        error: `Invalid folder. Allowed folders: ${validFolders.join(', ')}` 
      }, { status: 400 });
    }

    // Validate file
    const validation = validateFile({
      size: file.size,
      type: file.type,
      name: file.name
    }, folder);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Upload to DigitalOcean Spaces
    const uploadResult = await uploadToSpaces(
      buffer,
      file.name,
      file.type,
      {
        folder,
        generateUniqueName,
        makePublic,
        metadata: {
          uploadedBy: user.username,
          userId: user.id.toString(),
          originalName: file.name,
          ...(prefix && { prefix })
        }
      }
    );

    return NextResponse.json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        ...uploadResult,
        originalName: file.name,
        folder,
        uploadedBy: user.username,
        uploadedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to upload file',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// GET /api/upload - Get upload configuration and limits
export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const user = verifyToken(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      data: {
        allowedFileTypes: ALLOWED_FILE_TYPES,
        maxFileSizes: Object.fromEntries(
          Object.entries(MAX_FILE_SIZES).map(([key, value]) => [
            key, 
            {
              bytes: value,
              mb: (value / (1024 * 1024)).toFixed(1)
            }
          ])
        ),
        folders: Object.keys(ALLOWED_FILE_TYPES)
      }
    });

  } catch (error) {
    console.error('Error getting upload config:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Failed to get upload configuration' 
    }, { status: 500 });
  }
}