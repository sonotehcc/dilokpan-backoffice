/**
 * Application Constants
 *
 * ค่าคงที่ต่างๆ ที่ใช้ในระบบ
 */

import { ProposalStatus, PartnerStatus } from '@prisma/client';

// ========================================
// Product Units (หน่วยสินค้า)
// ========================================

export const PRODUCT_UNITS = [
  { value: 'piece', label: 'ชิ้น' },
  { value: 'dozen', label: 'โหล' },
  { value: 'gross', label: 'กุรุส' },
  { value: 'pack6', label: 'แพ็ค 6' },
  { value: 'pack10', label: 'แพ็ค 10' },
  { value: 'pack12', label: 'แพ็ค 12' },
  { value: 'pack24', label: 'แพ็ค 24' },
  { value: 'box', label: 'กล่อง' },
  { value: 'carton', label: 'ลัง' },
  { value: 'bundle', label: 'มัด' },
  { value: 'kg', label: 'กิโลกรัม' },
  { value: 'gram', label: 'กรัม' },
  { value: 'liter', label: 'ลิตร' },
  { value: 'ml', label: 'มิลลิลิตร' },
  { value: 'bottle', label: 'ขวด' },
  { value: 'can', label: 'กระป๋อง' },
  { value: 'bag', label: 'ถุง' },
  { value: 'set', label: 'ชุด' },
] as const;

// ========================================
// Proposal Status (สถานะการเสนอสินค้า)
// ========================================

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  UNDER_REVIEW: 'กำลังพิจารณา',
  INFO_REQUESTED: 'ขอข้อมูลเพิ่มเติม',
  APPROVED: 'ผ่านการพิจารณา',
  REJECTED: 'ไม่ผ่านการพิจารณา',
  PO_ISSUED: 'ออกใบ PO แล้ว',
  ON_TRIAL: 'ยังไม่ผ่านการทดลองขาย',
  TRIAL_PASSED: 'ผ่านการทดลองขาย',
};

export const PROPOSAL_STATUS_COLORS: Record<ProposalStatus, string> = {
  UNDER_REVIEW: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  INFO_REQUESTED: 'bg-blue-100 text-blue-800 border-blue-200',
  APPROVED: 'bg-green-100 text-green-800 border-green-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
  PO_ISSUED: 'bg-purple-100 text-purple-800 border-purple-200',
  ON_TRIAL: 'bg-orange-100 text-orange-800 border-orange-200',
  TRIAL_PASSED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export const PROPOSAL_STATUS_DESCRIPTIONS: Record<ProposalStatus, string> = {
  UNDER_REVIEW: 'สินค้าอยู่ระหว่างการพิจารณาจากเจ้าหน้าที่',
  INFO_REQUESTED: 'เจ้าหน้าที่ต้องการข้อมูลเพิ่มเติม กรุณาตรวจสอบและแก้ไข',
  APPROVED: 'สินค้าผ่านการพิจารณาแล้ว',
  REJECTED: 'สินค้าไม่ผ่านการพิจารณา',
  PO_ISSUED: 'ออกใบสั่งซื้อแล้ว กำลังดำเนินการจัดซื้อ',
  ON_TRIAL: 'สินค้าอยู่ระหว่างการทดลองขาย (3 เดือน)',
  TRIAL_PASSED: 'สินค้าผ่านการทดลองขายแล้ว พร้อมเข้าสู่ระบบปกติ',
};

// ========================================
// Partner Status (สถานะคู่ค้า)
// ========================================

export const PARTNER_STATUS_LABELS: Record<PartnerStatus, string> = {
  PENDING_REVIEW: 'รอการอนุมัติ',
  ACTIVE: 'ใช้งานได้',
  SUSPENDED: 'ถูกระงับ',
  DELETED: 'ถูกลบ',
};

export const PARTNER_STATUS_COLORS: Record<PartnerStatus, string> = {
  PENDING_REVIEW: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  ACTIVE: 'bg-green-100 text-green-800 border-green-200',
  SUSPENDED: 'bg-red-100 text-red-800 border-red-200',
  DELETED: 'bg-gray-100 text-gray-800 border-gray-200',
};

// ========================================
// File Upload Limits
// ========================================

export const FILE_LIMITS = {
  IMAGE_MAX_SIZE: 5, // MB
  VIDEO_MAX_SIZE: 500, // MB
  DOCUMENT_MAX_SIZE: 10, // MB
} as const;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/quicktime', // .mov
  'video/webm',
  'video/x-msvideo', // .avi
] as const;

// ========================================
// Pagination
// ========================================

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

// ========================================
// System Settings Keys
// ========================================

export const SYSTEM_SETTINGS_KEYS = {
  PARTNER_TERMS: 'partner_terms',
  PARTNER_TERMS_VERSION: 'partner_terms_version',
  PARTNER_VIDEO_URL: 'partner_video_url',
  PARTNER_VIDEO_THUMBNAIL: 'partner_video_thumbnail',
  CONSIGNMENT_AGREEMENT: 'consignment_agreement',
} as const;

// ========================================
// Default Values
// ========================================

export const DEFAULT_TERMS_VERSION = '1.0';

export const DEFAULT_CONSIGNMENT_AGREEMENT = `
สินค้าใหม่ที่นำเสนอและผ่านการพิจารณาแล้ว จะเป็นสัญญาฝากขายเท่านั้น
เมื่อทอดลองขายครบ 3 เดือน หากสินค้าสามารถขายได้ดี
จะนำเข้าระบบลูกหนี้เจ้าหนี้ปกติ
`.trim();

// ========================================
// Validation Messages (Thai)
// ========================================

export const VALIDATION_MESSAGES = {
  REQUIRED: 'กรุณากรอกข้อมูลนี้',
  INVALID_PHONE: 'รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง (ตัวอย่าง: 0812345678)',
  INVALID_EMAIL: 'รูปแบบอีเมลไม่ถูกต้อง',
  PASSWORD_TOO_SHORT: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร',
  PASSWORD_MISMATCH: 'รหัสผ่านไม่ตรงกัน',
  INVALID_NUMBER: 'กรุณากรอกตัวเลขเท่านั้น',
  INVALID_URL: 'รูปแบบ URL ไม่ถูกต้อง',
  FILE_TOO_LARGE: 'ไฟล์มีขนาดใหญ่เกินไป',
  INVALID_FILE_TYPE: 'ประเภทไฟล์ไม่ถูกต้อง',
  MIN_LENGTH: (min: number) => `ต้องมีอย่างน้อย ${min} ตัวอักษร`,
  MAX_LENGTH: (max: number) => `ต้องไม่เกิน ${max} ตัวอักษร`,
  MIN_VALUE: (min: number) => `ต้องมีค่าอย่างน้อย ${min}`,
  MAX_VALUE: (max: number) => `ต้องมีค่าไม่เกิน ${max}`,
  MIN_IMAGES: (min: number) => `ต้องมีรูปภาพอย่างน้อย ${min} รูป`,
} as const;

// ========================================
// Date & Time Formats
// ========================================

export const DATE_FORMATS = {
  SHORT: 'DD/MM/YYYY',
  LONG: 'DD MMM YYYY',
  FULL: 'DD MMMM YYYY',
  WITH_TIME: 'DD/MM/YYYY HH:mm',
  WITH_SECONDS: 'DD/MM/YYYY HH:mm:ss',
} as const;

// ========================================
// Thai Month Names
// ========================================

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const;

export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

// ========================================
// Color Schemes
// ========================================

// Admin panel colors (existing)
export const ADMIN_COLORS = {
  primary: 'indigo',
  secondary: 'purple',
  accent: 'cyan',
} as const;

// Partner panel colors (new)
export const PARTNER_COLORS = {
  primary: 'teal',
  secondary: 'green',
  accent: 'emerald',
} as const;

// ========================================
// API Response Messages
// ========================================

export const API_MESSAGES = {
  SUCCESS: 'สำเร็จ',
  ERROR: 'เกิดข้อผิดพลาด',
  UNAUTHORIZED: 'กรุณาเข้าสู่ระบบ',
  FORBIDDEN: 'คุณไม่มีสิทธิ์เข้าถึง',
  NOT_FOUND: 'ไม่พบข้อมูล',
  VALIDATION_ERROR: 'ข้อมูลไม่ถูกต้อง',
  SERVER_ERROR: 'เกิดข้อผิดพลาดจากระบบ',

  // Partner specific
  PARTNER_PENDING: 'บัญชีของคุณรออนุมัติจากผู้ดูแลระบบ',
  PARTNER_SUSPENDED: 'บัญชีของคุณถูกระงับการใช้งาน',
  PARTNER_DELETED: 'บัญชีของคุณถูกลบ',

  // Registration
  REGISTRATION_SUCCESS: 'สมัครสมาชิกสำเร็จ กรุณารอการอนุมัติจากผู้ดูแลระบบ',

  // Proposal
  PROPOSAL_SUBMITTED: 'ส่งข้อมูลสินค้าสำเร็จ กรุณารอการพิจารณา',
  PROPOSAL_UPDATED: 'แก้ไขข้อมูลสินค้าสำเร็จ',
  PROPOSAL_DELETED: 'ลบสินค้าสำเร็จ',
  PROPOSAL_STATUS_CHANGED: 'เปลี่ยนสถานะสินค้าสำเร็จ',

  // Profile
  PROFILE_UPDATED: 'บันทึกข้อมูลสำเร็จ',
} as const;
