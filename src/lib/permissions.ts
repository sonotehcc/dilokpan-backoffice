/**
 * Centralized Permission Management System
 *
 * ระบบจัดการสิทธิ์แบบรวมศูนย์สำหรับ Admin และ Partner
 */

import { Role } from '@prisma/client';

export type UserRole = Role | 'PARTNER';
export type UserType = 'ADMIN' | 'PARTNER';

export interface PermissionCheck {
  userType: UserType;
  role: UserRole;
}

// ระบุสิทธิ์ทั้งหมดในระบบ
export const PERMISSIONS = {
  // Admin permissions
  VIEW_DASHBOARD: 'view_dashboard',
  MANAGE_ADMINS: 'manage_admins',
  MANAGE_DEPARTMENTS: 'manage_departments',
  MANAGE_CATEGORIES: 'manage_categories',
  MANAGE_PRODUCTS: 'manage_products',
  MANAGE_JOBS: 'manage_jobs',
  MANAGE_INVENTORY: 'manage_inventory',

  // Partner permissions
  SUBMIT_PROPOSAL: 'submit_proposal',
  VIEW_OWN_PROPOSALS: 'view_own_proposals',
  EDIT_PROFILE: 'edit_profile',

  // Purchasing officer permissions
  REVIEW_PROPOSALS: 'review_proposals',
  CHANGE_PROPOSAL_STATUS: 'change_proposal_status',
  VIEW_PARTNERS: 'view_partners',

  // Warehouse issue reporting
  MANAGE_ISSUES: 'manage_issues',

  // Super Admin only
  MANAGE_SETTINGS: 'manage_settings',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

// กำหนดสิทธิ์ของแต่ละ Role
const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  // Super Admin มีสิทธิ์ทั้งหมด
  SUPER_ADMIN: Object.values(PERMISSIONS),

  // Admin มีสิทธิ์ส่วนใหญ่ ยกเว้นการจัดการ Admin
  ADMIN: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.MANAGE_DEPARTMENTS,
    PERMISSIONS.MANAGE_CATEGORIES,
    PERMISSIONS.MANAGE_PRODUCTS,
    PERMISSIONS.MANAGE_JOBS,
    PERMISSIONS.MANAGE_INVENTORY,
  ],

  // Purchasing Officer มีสิทธิ์เฉพาะการจัดการคู่ค้าและสินค้าจากคู่ค้า
  PURCHASING_OFFICER: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.MANAGE_INVENTORY, // Read-only จะจำกัดที่ UI
    PERMISSIONS.VIEW_PARTNERS,    // Read-only จะจำกัดที่ UI
    PERMISSIONS.REVIEW_PROPOSALS,
    PERMISSIONS.CHANGE_PROPOSAL_STATUS,
  ],

  // Warehouse user สำหรับแจ้งปัญหา
  WAREHOUSE: [
    PERMISSIONS.MANAGE_ISSUES,
  ],

  // Partner มีสิทธิ์เฉพาะของตัวเอง
  PARTNER: [
    PERMISSIONS.SUBMIT_PROPOSAL,
    PERMISSIONS.VIEW_OWN_PROPOSALS,
    PERMISSIONS.EDIT_PROFILE,
  ],
};

/**
 * ตรวจสอบว่าผู้ใช้มีสิทธิ์ที่กำหนดหรือไม่
 */
export function hasPermission(
  user: PermissionCheck | null,
  permission: Permission
): boolean {
  if (!user) return false;

  // Super Admin มีสิทธิ์ทุกอย่าง
  if (user.userType === 'ADMIN' && user.role === 'SUPER_ADMIN') {
    return true;
  }

  const permissions = ROLE_PERMISSIONS[user.role] || [];
  return permissions.includes(permission);
}

/**
 * ตรวจสอบว่าผู้ใช้มีสิทธิ์อย่างน้อยหนึ่งสิทธิ์จากที่กำหนด
 */
export function hasAnyPermission(
  user: PermissionCheck | null,
  permissions: Permission[]
): boolean {
  if (!user) return false;

  return permissions.some((permission) => hasPermission(user, permission));
}

/**
 * ตรวจสอบว่าผู้ใช้มีสิทธิ์ทุกสิทธิ์ที่กำหนด
 */
export function hasAllPermissions(
  user: PermissionCheck | null,
  permissions: Permission[]
): boolean {
  if (!user) return false;

  return permissions.every((permission) => hasPermission(user, permission));
}

/**
 * ตรวจสอบว่าผู้ใช้สามารถเข้าถึง route ที่กำหนดได้หรือไม่
 */
export function canAccessRoute(
  user: PermissionCheck | null,
  route: string
): boolean {
  if (!user) return false;

  // Admin routes
  if (route.startsWith('/admin')) {
    if (user.userType !== 'ADMIN') return false;

    if (route.startsWith('/admin/admins')) {
      return hasPermission(user, PERMISSIONS.MANAGE_ADMINS);
    }
    if (route.startsWith('/admin/departments')) {
      return hasPermission(user, PERMISSIONS.MANAGE_DEPARTMENTS);
    }
    if (route.startsWith('/admin/categories')) {
      return hasPermission(user, PERMISSIONS.MANAGE_CATEGORIES);
    }
    if (route.startsWith('/admin/products')) {
      return hasPermission(user, PERMISSIONS.MANAGE_PRODUCTS);
    }
    if (route.startsWith('/admin/jobs')) {
      return hasPermission(user, PERMISSIONS.MANAGE_JOBS);
    }
    if (route.startsWith('/admin/inventory')) {
      return hasPermission(user, PERMISSIONS.MANAGE_INVENTORY);
    }
    if (route.startsWith('/admin/partners')) {
      return hasPermission(user, PERMISSIONS.VIEW_PARTNERS);
    }
    if (route.startsWith('/admin/proposals')) {
      return hasPermission(user, PERMISSIONS.REVIEW_PROPOSALS);
    }
    if (route.startsWith('/admin/issues')) {
      return hasPermission(user, PERMISSIONS.MANAGE_ISSUES);
    }
    if (route.startsWith('/admin/settings')) {
      return hasPermission(user, PERMISSIONS.MANAGE_SETTINGS);
    }

    // Default: allow dashboard access
    return hasPermission(user, PERMISSIONS.VIEW_DASHBOARD);
  }

  // Partner routes
  if (route.startsWith('/partner')) {
    return user.userType === 'PARTNER';
  }

  return false;
}

/**
 * รับ label ของ Role เป็นภาษาไทย
 */
export function getRoleLabel(role: UserRole): string {
  const roleLabels: Record<string, string> = {
    SUPER_ADMIN: 'ผู้ดูแลระบบสูงสุด',
    ADMIN: 'ผู้ดูแลระบบ',
    PURCHASING_OFFICER: 'เจ้าหน้าที่จัดซื้อ',
    WAREHOUSE: 'พนักงานโกดัง',
    PARTNER: 'คู่ค้า',
  };

  return roleLabels[role] || role;
}

/**
 * ตรวจสอบว่า user เป็น Admin หรือไม่
 */
export function isAdmin(user: PermissionCheck | null): boolean {
  return user?.userType === 'ADMIN';
}

/**
 * ตรวจสอบว่า user เป็น Partner หรือไม่
 */
export function isPartner(user: PermissionCheck | null): boolean {
  return user?.userType === 'PARTNER';
}

/**
 * ตรวจสอบว่า user เป็น Super Admin หรือไม่
 */
export function isSuperAdmin(user: PermissionCheck | null): boolean {
  return user?.userType === 'ADMIN' && user?.role === 'SUPER_ADMIN';
}

/**
 * ตรวจสอบว่า user เป็น Purchasing Officer หรือไม่
 */
export function isPurchasingOfficer(user: PermissionCheck | null): boolean {
  return user?.userType === 'ADMIN' && user?.role === 'PURCHASING_OFFICER';
}
