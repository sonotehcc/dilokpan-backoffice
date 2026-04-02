/**
 * Validation Utilities
 *
 * ฟังก์ชันสำหรับตรวจสอบความถูกต้องของข้อมูล
 */

/**
 * ตรวจสอบรูปแบบเบอร์โทรศัพท์ไทย
 * รูปแบบ: 0XXXXXXXXX (10 หลัก ขึ้นต้นด้วย 0)
 */
export function isValidThaiPhone(phone: string): boolean {
  // ลบช่องว่างและขีดออกก่อน
  const cleanPhone = phone.replace(/[\s-]/g, '');

  // ตรวจสอบว่าเป็นตัวเลข 10 หลัก และขึ้นต้นด้วย 0
  const phoneRegex = /^0\d{9}$/;
  return phoneRegex.test(cleanPhone);
}

/**
 * ทำความสะอาดเบอร์โทรศัพท์ (ลบช่องว่างและขีด)
 */
export function cleanPhoneNumber(phone: string): string {
  return phone.replace(/[\s-]/g, '');
}

/**
 * จัดรูปแบบเบอร์โทรศัพท์ให้อ่านง่าย
 * เช่น 0812345678 -> 081-234-5678
 */
export function formatThaiPhone(phone: string): string {
  const cleanPhone = cleanPhoneNumber(phone);

  if (cleanPhone.length !== 10) {
    return phone;
  }

  return `${cleanPhone.slice(0, 3)}-${cleanPhone.slice(3, 6)}-${cleanPhone.slice(6)}`;
}

/**
 * ตรวจสอบว่า URL เป็น video URL ที่ถูกต้องหรือไม่
 * รองรับ: YouTube, Vimeo, ไฟล์วิดีโอโดยตรง
 */
export function isValidVideoUrl(url: string): boolean {
  if (!url) return false;

  try {
    const urlObj = new URL(url);

    // ตรวจสอบ domain ที่รองรับ
    const validDomains = [
      'youtube.com',
      'youtu.be',
      'vimeo.com',
      'www.youtube.com',
      'www.vimeo.com',
    ];

    const isValidDomain = validDomains.some((domain) =>
      urlObj.hostname.includes(domain)
    );

    // ตรวจสอบนามสกุลไฟล์วิดีโอ
    const videoExtensions = /\.(mp4|mov|webm|avi|mkv|flv)$/i;
    const isVideoFile = videoExtensions.test(urlObj.pathname);

    return isValidDomain || isVideoFile;
  } catch {
    return false;
  }
}

/**
 * แปลง YouTube URL เป็น embed URL
 */
export function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const urlObj = new URL(url);

    // youtube.com/watch?v=VIDEO_ID
    if (urlObj.hostname.includes('youtube.com')) {
      const videoId = urlObj.searchParams.get('v');
      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
    }

    // youtu.be/VIDEO_ID
    if (urlObj.hostname.includes('youtu.be')) {
      const videoId = urlObj.pathname.slice(1);
      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * แปลง Vimeo URL เป็น embed URL
 */
export function getVimeoEmbedUrl(url: string): string | null {
  try {
    const urlObj = new URL(url);

    if (urlObj.hostname.includes('vimeo.com')) {
      const videoId = urlObj.pathname.split('/')[1];
      if (videoId) {
        return `https://player.vimeo.com/video/${videoId}`;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * รับ embed URL จาก video URL
 */
export function getVideoEmbedUrl(url: string): string | null {
  const youtubeEmbed = getYouTubeEmbedUrl(url);
  if (youtubeEmbed) return youtubeEmbed;

  const vimeoEmbed = getVimeoEmbedUrl(url);
  if (vimeoEmbed) return vimeoEmbed;

  // ถ้าเป็นไฟล์วิดีโอโดยตรง ให้ return URL เดิม
  if (/\.(mp4|mov|webm|avi)$/i.test(url)) {
    return url;
  }

  return null;
}

/**
 * ตรวจสอบความแข็งแรงของรหัสผ่าน
 */
export function validatePassword(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 6) {
    errors.push('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  }

  if (password.length > 100) {
    errors.push('รหัสผ่านยาวเกินไป');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * ตรวจสอบว่า email ถูกต้องหรือไม่
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * ตรวจสอบว่าเป็นตัวเลขหรือไม่
 */
export function isNumeric(value: string): boolean {
  return /^\d+$/.test(value);
}

/**
 * ตรวจสอบว่าเป็นทศนิยมหรือไม่
 */
export function isDecimal(value: string): boolean {
  return /^\d+(\.\d+)?$/.test(value);
}

/**
 * จำกัดจำนวนทศนิยม
 */
export function limitDecimalPlaces(value: number, places: number = 2): number {
  return Math.round(value * Math.pow(10, places)) / Math.pow(10, places);
}

/**
 * ตรวจสอบว่า URL เป็น image URL ที่ถูกต้องหรือไม่
 */
export function isValidImageUrl(url: string): boolean {
  if (!url) return false;

  try {
    const urlObj = new URL(url);
    const imageExtensions = /\.(jpg|jpeg|png|gif|webp|svg)$/i;
    return imageExtensions.test(urlObj.pathname);
  } catch {
    return false;
  }
}

/**
 * ตรวจสอบขนาดไฟล์
 */
export function isFileSizeValid(
  sizeInBytes: number,
  maxSizeInMB: number
): boolean {
  const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
  return sizeInBytes <= maxSizeInBytes;
}

/**
 * จัดรูปแบบขนาดไฟล์ให้อ่านง่าย
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * ตรวจสอบว่าข้อความมีแต่ตัวเลขไทยหรือไม่
 */
export function isThaiText(text: string): boolean {
  const thaiRegex = /^[\u0E00-\u0E7F\s]+$/;
  return thaiRegex.test(text);
}

/**
 * ตรวจสอบว่าข้อความว่างหรือไม่ (รวมถึงช่องว่าง)
 */
export function isEmpty(text: string | null | undefined): boolean {
  return !text || text.trim().length === 0;
}

/**
 * ตัดช่องว่างส่วนเกินออก
 */
export function trimExtraSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
