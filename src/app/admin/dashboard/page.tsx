"use client";

import { 
  UsersIcon,
  UserGroupIcon,
  CubeIcon,
  BuildingOfficeIcon,
  ArrowTrendingUpIcon,
  ChartBarIcon
} from "@heroicons/react/24/outline";

export default function AdminDashboard() {
  const stats = [
    {
      name: "ผู้ดูแลระบบ",
      value: "4",
      icon: UsersIcon,
      change: "+12%",
      changeType: "increase",
      bgColor: "bg-gradient-to-r from-blue-500 to-blue-600",
      textColor: "text-blue-600"
    },
    {
      name: "พนักงาน",
      value: "20",
      icon: UserGroupIcon,
      change: "+5%",
      changeType: "increase",
      bgColor: "bg-gradient-to-r from-green-500 to-green-600",
      textColor: "text-green-600"
    },
    {
      name: "สินค้า",
      value: "150",
      icon: CubeIcon,
      change: "+8%",
      changeType: "increase",
      bgColor: "bg-gradient-to-r from-purple-500 to-purple-600",
      textColor: "text-purple-600"
    },
    {
      name: "แผนก",
      value: "5",
      icon: BuildingOfficeIcon,
      change: "0%",
      changeType: "neutral",
      bgColor: "bg-gradient-to-r from-orange-500 to-orange-600",
      textColor: "text-orange-600"
    }
  ];

  const productSales = [
    { month: "ม.ค.", sales: 65 },
    { month: "ก.พ.", sales: 75 },
    { month: "มี.ค.", sales: 85 },
    { month: "เม.ย.", sales: 90 },
    { month: "พ.ค.", sales: 95 },
    { month: "มิ.ย.", sales: 88 }
  ];

  const employeeData = [
    { department: "ขาย", count: 8, color: "bg-blue-500" },
    { department: "การตลาด", count: 5, color: "bg-green-500" },
    { department: "IT", count: 4, color: "bg-purple-500" },
    { department: "HR", count: 3, color: "bg-orange-500" }
  ];

  const maxSales = Math.max(...productSales.map(item => item.sales));
  const maxEmployees = Math.max(...employeeData.map(item => item.count));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Dashboard</h1>
        <p className="text-gray-600">ภาพรวมของระบบจัดการ</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.name}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6 hover:shadow-md transition-shadow duration-200"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm text-gray-600 font-medium">{stat.name}</p>
                  <p className="text-2xl md:text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                  <div className="flex items-center mt-2">
                    <ArrowTrendingUpIcon className="h-4 w-4 text-green-500 mr-1" />
                    <span className="text-sm text-green-600 font-medium">{stat.change}</span>
                  </div>
                </div>
                <div className={`${stat.bgColor} p-3 rounded-lg`}>
                  <Icon className="h-6 w-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
        {/* Product Sales Chart */}
        {/* <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">ยอดขายสินค้า (เดือน)</h3>
            <ChartBarIcon className="h-5 w-5 text-gray-400" />
          </div>
          <div className="space-y-4">
            {productSales.map((item) => (
              <div key={item.month} className="flex items-center space-x-3">
                <div className="w-8 text-sm text-gray-600 font-medium">{item.month}</div>
                <div className="flex-1 bg-gray-100 rounded-full h-3 relative overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-blue-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${(item.sales / maxSales) * 100}%` }}
                  />
                </div>
                <div className="w-12 text-sm text-gray-900 font-semibold text-right">{item.sales}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-gray-500">
            หน่วย: ล้านบาท
          </div>
        </div> */}

        {/* Employee by Department Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">พนักงานตามแผนก</h3>
            <UserGroupIcon className="h-5 w-5 text-gray-400" />
          </div>
          <div className="space-y-4">
            {employeeData.map((item) => (
              <div key={item.department} className="flex items-center space-x-3">
                <div className="w-16 text-sm text-gray-600 font-medium">{item.department}</div>
                <div className="flex-1 bg-gray-100 rounded-full h-3 relative overflow-hidden">
                  <div
                    className={`${item.color} h-full rounded-full transition-all duration-500`}
                    style={{ width: `${(item.count / maxEmployees) * 100}%` }}
                  />
                </div>
                <div className="w-8 text-sm text-gray-900 font-semibold text-right">{item.count}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-gray-500">
            รวม: {employeeData.reduce((sum, item) => sum + item.count, 0)} คน
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">การดำเนินการด่วน</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button className="flex flex-col items-center p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors duration-200">
            <UsersIcon className="h-8 w-8 text-blue-600 mb-2" />
            <span className="text-sm font-medium text-gray-700">เพิ่มผู้ดูแล</span>
          </button>
          <button className="flex flex-col items-center p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors duration-200">
            <UserGroupIcon className="h-8 w-8 text-green-600 mb-2" />
            <span className="text-sm font-medium text-gray-700">เพิ่มพนักงาน</span>
          </button>
          <button className="flex flex-col items-center p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors duration-200">
            <CubeIcon className="h-8 w-8 text-purple-600 mb-2" />
            <span className="text-sm font-medium text-gray-700">เพิ่มสินค้า</span>
          </button>
          <button className="flex flex-col items-center p-4 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors duration-200">
            <BuildingOfficeIcon className="h-8 w-8 text-orange-600 mb-2" />
            <span className="text-sm font-medium text-gray-700">จัดการแผนก</span>
          </button>
        </div>
      </div>
    </div>
  );
}