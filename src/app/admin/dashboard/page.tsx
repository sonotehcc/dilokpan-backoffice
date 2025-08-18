"use client";

import { useState, useEffect } from "react";
import {
  UsersIcon,
  UserGroupIcon,
  CubeIcon,
  BuildingOfficeIcon,
  ArrowTrendingUpIcon,
  PlusIcon,
  ChartBarIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

interface DashboardStats {
  name: string;
  value: string;
  icon: string;
  change: string;
  changeType: string;
  bgColor: string;
  textColor: string;
}

interface EmployeeData {
  department: string;
  count: number;
  color: string;
}

interface ProductTypeData {
  type: string;
  count: number;
  color: string;
}

interface DashboardData {
  stats: DashboardStats[];
  employeeData: EmployeeData[];
  productTypeData: ProductTypeData[];
  summary: {
    totalAdmins: number;
    totalEmployees: number;
    totalProducts: number;
    totalDepartments: number;
    totalJobsToday: number;
    pendingJobsToday: number;
    overduePendingJobs: number;
  };
}

export default function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Icon mapping
  const iconMap = {
    UsersIcon,
    UserGroupIcon,
    CubeIcon,
    BuildingOfficeIcon,
    ClipboardDocumentListIcon,
    ClockIcon,
    ExclamationTriangleIcon,
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/dashboard");
      const result = await response.json();

      if (result.success) {
        setDashboardData(result.data);
      } else {
        setError(result.error || "เกิดข้อผิดพลาดในการดึงข้อมูล");
      }
    } catch (err) {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ API");
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Dashboard
          </h1>
          <p className="text-gray-600">กำลังโหลดข้อมูล...</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6 animate-pulse"
            >
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-1/4"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Dashboard
          </h1>
          <p className="text-red-600">{error}</p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          ลองใหม่
        </button>
      </div>
    );
  }

  if (!dashboardData) return null;

  const maxEmployees = Math.max(
    ...dashboardData.employeeData.map((item) => item.count),
    1
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Dashboard
        </h1>
        <p className="text-gray-600">ภาพรวมของระบบจัดการ</p>
      </div>

      {/* Job Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-gray-600 font-medium">งานวันนี้</p>
              <p className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">
                {dashboardData.summary.totalJobsToday}
              </p>
              <p className="text-sm text-gray-500 mt-1">งาน</p>
            </div>
            <div className="bg-blue-500 p-3 rounded-lg">
              <ClipboardDocumentListIcon className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-gray-600 font-medium">งานที่ยังไม่ปิด (วันนี้)</p>
              <p className="text-2xl md:text-3xl font-bold text-orange-600 mt-1">
                {dashboardData.summary.pendingJobsToday}
              </p>
              <p className="text-sm text-gray-500 mt-1">งาน</p>
            </div>
            <div className="bg-orange-500 p-3 rounded-lg">
              <ClockIcon className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm text-gray-600 font-medium">งานค้างตั้งแต่เมื่อวานเป็นต้นไป</p>
              <p className="text-2xl md:text-3xl font-bold text-red-600 mt-1">
                {dashboardData.summary.overduePendingJobs}
              </p>
              <p className="text-sm text-gray-500 mt-1">งาน</p>
            </div>
            <div className="bg-red-500 p-3 rounded-lg">
              <ExclamationTriangleIcon className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {dashboardData.stats.map((stat) => {
          const IconComponent = iconMap[stat.icon as keyof typeof iconMap];

          const getChangeColor = () => {
            if (stat.change.includes("+") && !stat.change.includes("+0")) {
              return "text-green-600";
            }
            return "text-gray-500";
          };

          return (
            <div
              key={stat.name}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6 hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm text-gray-600 font-medium">
                    {stat.name}
                  </p>
                  <p className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">
                    {stat.value}
                  </p>
                  <div className="flex items-center mt-2">
                    <span className={`text-sm font-medium ${getChangeColor()}`}>
                      {stat.change}
                    </span>
                  </div>
                </div>
                <div className={`${stat.bgColor} p-3 rounded-lg`}>
                  {IconComponent && (
                    <IconComponent className="h-6 w-6 text-white" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Employee by Department Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">
              พนักงานตามแผนก
            </h3>
            <UserGroupIcon className="h-5 w-5 text-gray-400" />
          </div>
          {dashboardData.employeeData.length > 0 ? (
            <div className="space-y-4">
              {dashboardData.employeeData.map((item) => (
                <div
                  key={item.department}
                  className="flex items-center space-x-3"
                >
                  <div className="w-16 text-sm text-gray-600 font-medium">
                    {item.department}
                  </div>
                  <div className="flex-1 bg-gray-100 rounded-full h-3 relative overflow-hidden">
                    <div
                      className={`${item.color} h-full rounded-full transition-all duration-500`}
                      style={{ width: `${(item.count / maxEmployees) * 100}%` }}
                    />
                  </div>
                  <div className="w-8 text-sm text-gray-900 font-semibold text-right">
                    {item.count}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center">ไม่มีข้อมูลพนักงาน</p>
          )}
          <div className="mt-4 text-sm text-gray-500">
            รวม: {dashboardData.summary.totalEmployees} คน
          </div>
        </div>

        {/* Product Types Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">
              สินค้าตามประเภท
            </h3>
            <CubeIcon className="h-5 w-5 text-gray-400" />
          </div>
          {dashboardData.productTypeData.length > 0 ? (
            <div className="space-y-4">
              {dashboardData.productTypeData.map((item) => {
                const maxProducts = Math.max(
                  ...dashboardData.productTypeData.map((p) => p.count),
                  1
                );
                return (
                  <div key={item.type} className="flex items-center space-x-3">
                    <div className="w-16 text-sm text-gray-600 font-medium">
                      {item.type}
                    </div>
                    <div className="flex-1 bg-gray-100 rounded-full h-3 relative overflow-hidden">
                      <div
                        className={`${item.color} h-full rounded-full transition-all duration-500`}
                        style={{
                          width: `${(item.count / maxProducts) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="w-8 text-sm text-gray-900 font-semibold text-right">
                      {item.count}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-center">ไม่มีข้อมูลสินค้า</p>
          )}
          <div className="mt-4 text-sm text-gray-500">
            รวม: {dashboardData.summary.totalProducts} ชิ้น
          </div>
        </div>
      </div>
    </div>
  );
}
