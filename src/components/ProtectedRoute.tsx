"use client";

import { useAuth } from '@/contexts/AuthContext';
import { hasPermission, Permission } from '@/lib/permissions';
import { ReactNode } from 'react';

interface ProtectedRouteProps {
  children: ReactNode;
  permission?: Permission;
  requiredUserType?: 'ADMIN' | 'PARTNER';
}

export default function ProtectedRoute({
  children,
  permission,
  requiredUserType,
}: ProtectedRouteProps) {
  const { user } = useAuth();

  // Check if user is logged in
  if (!user) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="text-red-600 text-lg font-medium">กรุณาเข้าสู่ระบบ</div>
          <div className="text-gray-600">คุณต้องเข้าสู่ระบบเพื่อเข้าถึงหน้านี้</div>
        </div>
      </div>
    );
  }

  // Check user type if specified
  if (requiredUserType && user.userType !== requiredUserType) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="text-red-600 text-lg font-medium">ไม่มีสิทธิ์เข้าถึง</div>
          <div className="text-gray-600">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</div>
        </div>
      </div>
    );
  }

  // Check permission if specified
  if (permission) {
    const userHasPermission = hasPermission(
      {
        userType: user.userType,
        role: user.role as any,
      },
      permission
    );

    if (!userHasPermission) {
      return (
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-center">
            <div className="text-red-600 text-lg font-medium">ไม่มีสิทธิ์เข้าถึง</div>
            <div className="text-gray-600">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</div>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}