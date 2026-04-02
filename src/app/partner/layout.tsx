"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  Bars3Icon,
  XMarkIcon,
  HomeIcon,
  PlusCircleIcon,
  CubeIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAuthPage = pathname === '/partner/login' || pathname === '/partner/register';

  useEffect(() => {
    if (!loading && !isAuthPage && (!user || user.userType !== 'PARTNER')) {
      router.push("/partner/login");
    }
  }, [user, loading, router, isAuthPage]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-teal-50 via-white to-emerald-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-teal-500 mx-auto mb-4"></div>
          <div className="text-gray-600 text-lg font-medium">กำลังโหลด...</div>
        </div>
      </div>
    );
  }

  if (!user || user.userType !== 'PARTNER') {
    return null;
  }

  const menuItems = [
    {
      href: "/partner/dashboard",
      label: "Dashboard",
      icon: HomeIcon,
      emoji: "🏠",
      exact: true,
    },
    {
      href: "/partner/proposals/new",
      label: "เสนอสินค้าใหม่",
      icon: PlusCircleIcon,
      emoji: "➕",
      exact: true,
    },
    {
      href: "/partner/proposals",
      label: "สินค้าของฉัน",
      icon: CubeIcon,
      emoji: "📦",
      exact: false,
    },
    {
      href: "/partner/profile",
      label: "ข้อมูลส่วนตัว",
      icon: UserCircleIcon,
      emoji: "👤",
      exact: false,
    },
  ];

  const handleLogout = () => {
    logout();
    router.push("/partner/login");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-emerald-100 flex flex-col">
      {/* Top Navigation Bar */}
      <nav className="bg-white shadow-md border-b border-teal-100 sticky top-0 z-40 flex-shrink-0">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-md text-teal-600 hover:bg-teal-50 transition-colors"
            >
              {sidebarOpen ? (
                <XMarkIcon className="h-6 w-6" />
              ) : (
                <Bars3Icon className="h-6 w-6" />
              )}
            </button>

            {/* Brand */}
            <div className="flex items-center">
              <span className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                DILOKPUN Partner
              </span>
            </div>

            {/* User Info */}
            <div className="flex items-center gap-4">
              <div className="hidden sm:block text-right">
                <div className="text-sm font-medium text-gray-800">{user.name}</div>
                <div className="text-xs text-gray-500">คู่ค้า</div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside
          className={`
            fixed lg:relative top-16 lg:top-0 left-0
            h-[calc(100vh-4rem)] lg:h-auto lg:min-h-full
            w-64 flex-shrink-0 bg-white shadow-xl border-r border-teal-100
            transform transition-transform duration-300 ease-in-out z-30
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
            overflow-y-auto flex flex-col
          `}
        >
          <nav className="p-4 space-y-2 flex-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (!item.exact && pathname?.startsWith(item.href + "/") && !menuItems.some(m => m.exact && pathname === m.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center gap-3 px-4 py-3 rounded-lg
                    transition-all duration-200
                    ${
                      isActive
                        ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-lg"
                        : "text-gray-700 hover:bg-teal-50 hover:text-teal-700"
                    }
                  `}
                >
                  <span className="text-xl">{item.emoji}</span>
                  {/* <Icon className="h-5 w-5" /> */}
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-teal-100 bg-teal-50 flex-shrink-0">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
            >
              <ArrowRightOnRectangleIcon className="h-5 w-5" />
              <span className="font-medium">ออกจากระบบ</span>
            </button>
          </div>
        </aside>

        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-auto">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
