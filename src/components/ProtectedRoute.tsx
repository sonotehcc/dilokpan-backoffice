"use client";

import { useAuth } from '@/contexts/AuthContext';
import { Role } from '@prisma/client';
import { ReactNode } from 'react';

interface ProtectedRouteProps {
  children: ReactNode;
  permission?: string;
}

export default function ProtectedRoute({ children, permission }: ProtectedRouteProps) {
  const { admin } = useAuth();

  if (!admin) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="text-red-600 text-lg font-medium">Access Denied</div>
          <div className="text-gray-600">You need to be logged in to access this page.</div>
        </div>
      </div>
    );
  }

  // ตรวจสอบ permission ถ้ามีการระบุ
  if (permission) {
    const hasPermission = (permissionToCheck: string) => {
      if (!admin) return false;
      
      // Super Admin มีสิทธิ์ทุกอย่าง
      if (admin.role === Role.SUPER_ADMIN) return true;
      
      // กำหนดสิทธิ์ตาม role
      const permissions: Record<string, string[]> = {
        ADMIN: [
          "view_dashboard",
          "manage_admins",
          "manage_departments", 
          "manage_categories",
          "manage_products",
          "manage_jobs"
        ],
        JOB_MANAGER: [
          "view_dashboard",
        ],
      };
      
      return permissions[admin.role]?.includes(permissionToCheck) || false;
    };

    if (!hasPermission(permission)) {
      return (
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-center">
            <div className="text-red-600 text-lg font-medium">Access Denied</div>
            <div className="text-gray-600">You don't have permission to access this page.</div>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}