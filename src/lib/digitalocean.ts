import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// DigitalOcean Spaces configuration
const s3Client = new S3Client({
  endpoint: process.env.DO_SPACES_ENDPOINT, // Should be https://sgp1.digitaloceanspaces.com
  region: process.env.DO_SPACES_REGION || 'sgp1',
  credentials: {
    accessKeyId: process.env.DO_SPACES_KEY!,
    secretAccessKey: process.env.DO_SPACES_SECRET!,
  },
  forcePathStyle: false, // Use virtual-hosted style URLs
});

const BUCKET_NAME = process.env.DO_SPACES_BUCKET!;
const CDN_ENDPOINT = process.env.DO_SPACES_CDN_ENDPOINT; // CDN URL (optional)

// Helper function to construct file URL
function constructFileUrl(key: string): string {
  if (CDN_ENDPOINT) {
    return `${CDN_ENDPOINT}/${key}`;
  }
  
  // Correct DigitalOcean Spaces URL format
  const region = process.env.DO_SPACES_REGION || 'sgp1';
  return `https://${BUCKET_NAME}.${region}.digitaloceanspaces.com/${key}`;
}

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  contentType: string;
}

export interface UploadOptions {
  folder?: string;
  generateUniqueName?: boolean;
  makePublic?: boolean;
  metadata?: Record<string, string>;
}

// Allowed file types for different folders
export const ALLOWED_FILE_TYPES = {
  'employee-profiles': ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  'documents': ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  'images': ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'],
  'videos': ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'],
  'partner-media': ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'],
  'partner-products': ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  'attachments': ['*'], // Allow all file types
} as const;

// Max file sizes (in bytes) for different folders
export const MAX_FILE_SIZES = {
  'employee-profiles': 5 * 1024 * 1024, // 5MB
  'documents': 10 * 1024 * 1024, // 10MB
  'images': 5 * 1024 * 1024, // 5MB
  'videos': 500 * 1024 * 1024, // 500MB
  'partner-media': 500 * 1024 * 1024, // 500MB (for videos)
  'partner-products': 5 * 1024 * 1024, // 5MB (images only)
  'attachments': 20 * 1024 * 1024, // 20MB
} as const;

// Generate unique filename
function generateUniqueFileName(originalName: string, prefix?: string): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 8);
  const extension = originalName.split('.').pop();
  const nameWithoutExt = originalName.replace(/\.[^/.]+$/, "");
  
  if (prefix) {
    return `${prefix}-${timestamp}-${randomString}.${extension}`;
  }
  
  return `${nameWithoutExt}-${timestamp}-${randomString}.${extension}`;
}

// Validate file type and size
export function validateFile(
  file: { size: number; type: string; name: string },
  folder: string = 'attachments'
): { valid: boolean; error?: string } {
  // Check file size
  const maxSize = MAX_FILE_SIZES[folder as keyof typeof MAX_FILE_SIZES] || MAX_FILE_SIZES.attachments;
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size exceeds ${(maxSize / (1024 * 1024)).toFixed(1)}MB limit`
    };
  }

  // Check file type
  const allowedTypes = ALLOWED_FILE_TYPES[folder as keyof typeof ALLOWED_FILE_TYPES] || ALLOWED_FILE_TYPES.attachments;
  if (allowedTypes[0] !== '*' && !(allowedTypes as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: `File type ${file.type} is not allowed in ${folder} folder`
    };
  }

  return { valid: true };
}

// Upload file to DigitalOcean Spaces
export async function uploadToSpaces(
  file: Buffer | Uint8Array,
  fileName: string,
  contentType: string,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const {
    folder = 'attachments',
    generateUniqueName = true,
    makePublic = true,
    metadata = {}
  } = options;

  const finalFileName = generateUniqueName ? generateUniqueFileName(fileName) : fileName;
  const key = `${folder}/${finalFileName}`;

  try {
    console.log('Uploading to DigitalOcean Spaces:', {
      bucket: BUCKET_NAME,
      key,
      endpoint: process.env.DO_SPACES_ENDPOINT,
      region: process.env.DO_SPACES_REGION
    });

    // Sanitize metadata keys and values to comply with AWS S3 requirements
    const sanitizeMetadataKey = (key: string): string => {
      return key.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    };

    // Sanitize metadata value to ensure it only contains valid ASCII characters
    const sanitizeMetadataValue = (value: string): string => {
      // Convert to base64 if it contains non-ASCII characters
      if (/[^\x00-\x7F]/.test(value)) {
        return Buffer.from(value, 'utf-8').toString('base64');
      }
      // Replace invalid characters with underscores for ASCII strings
      return value.replace(/[^\x20-\x7E]/g, '_');
    };

    const sanitizedMetadata: Record<string, string> = {};

    // Add default metadata with proper keys and sanitized values
    sanitizedMetadata['original-name'] = sanitizeMetadataValue(fileName);
    sanitizedMetadata['uploaded-at'] = new Date().toISOString();

    // Add custom metadata with sanitized keys and values
    for (const [key, value] of Object.entries(metadata)) {
      const sanitizedKey = sanitizeMetadataKey(key);
      sanitizedMetadata[sanitizedKey] = sanitizeMetadataValue(String(value));
    }

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: file,
      ContentType: contentType,
      ACL: makePublic ? 'public-read' : 'private',
      Metadata: sanitizedMetadata,
    });

    await s3Client.send(command);

    // Use helper function to construct URL
    const url = constructFileUrl(key);

    console.log('Upload successful:', { url, key });

    return { 
      url, 
      key, 
      size: file.length,
      contentType 
    };
  } catch (error) {
    console.error('Error uploading to DigitalOcean Spaces:', error);
    throw new Error('Failed to upload file');
  }
}

// Delete file from DigitalOcean Spaces
export async function deleteFromSpaces(key: string): Promise<void> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    await s3Client.send(command);
  } catch (error) {
    console.error('Error deleting from DigitalOcean Spaces:', error);
    throw new Error('Failed to delete file');
  }
}

// List files in a folder
export async function listFiles(folder: string, maxKeys: number = 100): Promise<{
  files: Array<{
    key: string;
    url: string;
    size: number;
    lastModified: Date;
    contentType?: string;
  }>;
  hasMore: boolean;
}> {
  try {
    const command = new ListObjectsV2Command({
      Bucket: BUCKET_NAME,
      Prefix: `${folder}/`,
      MaxKeys: maxKeys,
    });

    const response = await s3Client.send(command);

    const files = (response.Contents || []).map(item => ({
      key: item.Key!,
      url: constructFileUrl(item.Key!),
      size: item.Size || 0,
      lastModified: item.LastModified || new Date(),
      contentType: undefined // Would need separate call to get this
    }));

    return {
      files,
      hasMore: response.IsTruncated || false
    };
  } catch (error) {
    console.error('Error listing files:', error);
    throw new Error('Failed to list files');
  }
}

// Get presigned URL for secure upload
export async function getPresignedUploadUrl(
  fileName: string,
  contentType: string,
  options: UploadOptions = {}
): Promise<{ url: string; key: string }> {
  const {
    folder = 'attachments',
    generateUniqueName = true,
    makePublic = true,
    metadata = {}
  } = options;

  const finalFileName = generateUniqueName ? generateUniqueFileName(fileName) : fileName;
  const key = `${folder}/${finalFileName}`;

  try {
    // Sanitize metadata keys and values to comply with AWS S3 requirements
    const sanitizeMetadataKey = (key: string): string => {
      return key.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    };

    // Sanitize metadata value to ensure it only contains valid ASCII characters
    const sanitizeMetadataValue = (value: string): string => {
      // Convert to base64 if it contains non-ASCII characters
      if (/[^\x00-\x7F]/.test(value)) {
        return Buffer.from(value, 'utf-8').toString('base64');
      }
      // Replace invalid characters with underscores for ASCII strings
      return value.replace(/[^\x20-\x7E]/g, '_');
    };

    const sanitizedMetadata: Record<string, string> = {};

    // Add default metadata with proper keys and sanitized values
    sanitizedMetadata['original-name'] = sanitizeMetadataValue(fileName);
    sanitizedMetadata['uploaded-at'] = new Date().toISOString();

    // Add custom metadata with sanitized keys and values
    for (const [key, value] of Object.entries(metadata)) {
      const sanitizedKey = sanitizeMetadataKey(key);
      sanitizedMetadata[sanitizedKey] = sanitizeMetadataValue(String(value));
    }

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: contentType,
      ACL: makePublic ? 'public-read' : 'private',
      Metadata: sanitizedMetadata,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 }); // 1 hour

    return { url, key };
  } catch (error) {
    console.error('Error generating presigned URL:', error);
    throw new Error('Failed to generate upload URL');
  }
}

// Delete multiple files
export async function deleteMultipleFiles(keys: string[]): Promise<void> {
  try {
    const deletePromises = keys.map(key => deleteFromSpaces(key));
    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error deleting multiple files:', error);
    throw new Error('Failed to delete files');
  }
}

// Get file info from key
export function getFileInfoFromKey(key: string): {
  folder: string;
  fileName: string;
  url: string;
} {
  const parts = key.split('/');
  const folder = parts[0];
  const fileName = parts.slice(1).join('/');
  
  return {
    folder,
    fileName,
    url: constructFileUrl(key)
  };
}