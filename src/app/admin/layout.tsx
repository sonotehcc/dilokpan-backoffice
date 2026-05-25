"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  Bars3Icon,
  XMarkIcon,
  HomeIcon,
  UsersIcon,
  BuildingOfficeIcon,
  UserGroupIcon,
  TagIcon,
  CubeIcon,
  BellIcon,
  ArchiveBoxIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";
import { Role } from "@prisma/client";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { admin, logout, loading } = useAuth(); // เปลี่ยนจาก user เป็น admin
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !admin) {
      router.push("/login");
    }
  }, [admin, loading, router]); // เปลี่ยนจาก user เป็น admin

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-indigo-50 via-white to-cyan-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-500 mx-auto mb-4"></div>
          <div className="text-gray-600 text-lg font-medium">กำลังโหลด...</div>
        </div>
      </div>
    );
  }

  if (!admin) {
    return null;
  }

  // Helper function สำหรับตรวจสอบ permission
  const hasPermission = (permission: string) => {
    if (!admin) return false;

    // Super Admin มีสิทธิ์ทุกอย่าง
    if (admin.role === Role.SUPER_ADMIN) return true;

    // กำหนดสิทธิ์ตาม role
    const permissions: Record<string, string[]> = {
      ADMIN: [
        "view_dashboard",
        "manage_departments",
        "manage_categories",
        "manage_products",
        "manage_jobs",
        "manage_inventory",
      ],
      PURCHASING_OFFICER: [
        "view_dashboard",
        "manage_inventory",
        "view_partners",
        "review_proposals",
      ],
      WAREHOUSE: [
        "manage_issues",
      ],
      JOB_MANAGER: [
        "view_dashboard",
      ],
    };

    return permissions[admin.role]?.includes(permission) || false;
  };

  const menuGroups = [
    {
      label: "ภาพรวม",
      items: [
        { href: "/admin/dashboard", label: "Dashboard", icon: HomeIcon, permission: "view_dashboard", emoji: "🏠" },
      ],
    },
    {
      label: "สินค้าและคลัง",
      items: [
        { href: "/admin/inventory", label: "คลังสินค้า", icon: ArchiveBoxIcon, permission: "manage_inventory", emoji: "🏪" },
        { href: "/admin/products", label: "สินค้า", icon: CubeIcon, permission: "manage_products", emoji: "📦" },
        { href: "/admin/simple-products", label: "สินค้าภายใน", icon: CubeIcon, permission: "manage_products", emoji: "📦" },
        { href: "/admin/categories", label: "ประเภทสินค้า", icon: TagIcon, permission: "manage_categories", emoji: "🏷️" },
      ],
    },
    {
      label: "คู่ค้า",
      items: [
        { href: "/admin/partners", label: "บริษัทคู่ค้า", icon: BuildingOfficeIcon, permission: "view_partners", emoji: "🤝" },
        { href: "/admin/proposals", label: "สินค้าจากคู่ค้า", icon: CubeIcon, permission: "review_proposals", emoji: "📋" },
        { href: "/admin/settings", label: "ตั้งค่าคู่ค้า", icon: Cog6ToothIcon, permission: "manage_settings", emoji: "⚙️" },
      ],
    },
    {
      label: "องค์กร",
      items: [
        { href: "/admin/jobs", label: "จัดการงาน", icon: UserGroupIcon, permission: "manage_jobs", emoji: "💼" },
        { href: "/admin/departments", label: "แผนก", icon: BuildingOfficeIcon, permission: "manage_departments", emoji: "🏢" },
        { href: "/admin/admins", label: "ผู้ดูแลระบบ", icon: UsersIcon, permission: "manage_admins", emoji: "👥" },
        { href: "/admin/issues", label: "แจ้งปัญหา", icon: BellIcon, permission: "manage_issues", emoji: "🛠️" },
      ],
    },
  ];

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const isActivePath = (href: string) => {
    if (href === "/admin/products" || href === "/admin/departments" || href === "/admin/inventory") {
      return pathname.startsWith(href);
    }
    return pathname === href;
  };

  // Helper function สำหรับแสดง role display
  const getRoleDisplay = (role: string) => {
    const roleMap: Record<string, string> = {
      SUPER_ADMIN: "Super Admin",
      ADMIN: "Admin",
      WAREHOUSE: "Warehouse",
      JOB_MANAGER: "Job Manager",
    };
    return roleMap[role] || role;
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Mobile menu overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
        fixed inset-y-0 left-0 z-50 w-80 bg-white/95 backdrop-blur-xl border-r border-white/20
        shadow-2xl transform transition-all duration-300 ease-out overflow-y-auto
        lg:translate-x-0 lg:static lg:inset-0
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}
      >
        {/* Header */}
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600"></div>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/10"></div>

          <div className="relative p-6 text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm">
                  <span className="text-2xl">🚀</span>
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight">DILOKPUN</h2>
                  <p className="text-xs text-white/80">Admin Panel</p>
                </div>
              </div>

              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {/* User Info */}
            <div className="flex items-center space-x-3 p-3 bg-white/10 rounded-2xl backdrop-blur-sm">
              <div className="w-10 h-10 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center text-white font-bold text-sm">
                {admin.name?.charAt(0).toUpperCase() || "A"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  สวัสดี, {admin.name}
                </p>
                <p className="text-xs text-white/70">
                  {getRoleDisplay(admin.role)}
                </p>
              </div>
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-4">
          {menuGroups.map((group) => {
            const visibleItems = group.items.filter((item) => hasPermission(item.permission));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="px-4 mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">{group.label}</p>
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const isActive = isActivePath(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`
                          group relative flex items-center gap-4 px-4 py-3.5 rounded-2xl
                          font-medium transition-all duration-200 overflow-hidden
                          ${
                            isActive
                              ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25"
                              : "text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 hover:text-indigo-700"
                          }
                        `}
                        onClick={() => setSidebarOpen(false)}
                      >
                        {isActive && (
                          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-purple-700 opacity-90"></div>
                        )}
                        <div
                          className={`
                            relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200
                            ${
                              isActive
                                ? "bg-white/20 backdrop-blur-sm text-white"
                                : "bg-gray-100 group-hover:bg-indigo-100 text-gray-600 group-hover:text-indigo-600"
                            }
                          `}
                        >
                          <span className="text-lg">{item.emoji}</span>
                        </div>
                        <span className="relative text-sm font-semibold">{item.label}</span>
                        {isActive && (
                          <div className="absolute right-4 w-2 h-2 bg-white rounded-full animate-pulse"></div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Logout Button */}
          <div className="pt-6 mt-6 border-t border-gray-200">
            <button
              onClick={handleLogout}
              className="group w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl
                       text-red-600 hover:bg-red-50 hover:text-red-700 
                       transition-all duration-200 font-medium"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-red-100 group-hover:bg-red-200 transition-colors">
                <span className="text-lg">🚪</span>
              </div>
              <span className="text-sm font-semibold">ออกจากระบบ</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:ml-0 min-w-0 overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-gray-200/50 shadow-sm">
          <div className="px-4 py-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl transition-all duration-200"
              >
                <Bars3Icon className="h-5 w-5" />
              </button>

              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                  <span className="text-white text-lg">🚀</span>
                </div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  DILOKPUN
                </h1>
              </div>

              <div className="flex items-center space-x-2">
                <button className="p-3 rounded-2xl bg-gray-100 hover:bg-gray-200 transition-colors">
                  <BellIcon className="h-5 w-5 text-gray-600" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-8 overflow-auto min-w-0">
          <div className="max-w-7xl mx-auto min-w-0">
            <div className="min-h-full min-w-0">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
