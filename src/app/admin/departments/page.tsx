"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Table from "@/components/Table";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Status } from "@prisma/client";
import toast from 'react-hot-toast';

interface Manager {
  id: number;
  name: string;
  username: string;
  role: string;
}

interface Department {
  id: number;
  name: string;
  description?: string;
  managerId?: number;
  manager?: Manager;
  status: Status;
  createdAt: string;
  updatedAt: string;
}

interface ManagerOption {
  id: number;
  name: string;
  username: string;
  role: string;
}

export default function Departments() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [managers, setManagers] = useState<ManagerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [form, setForm] = useState<Omit<Department, "id" | "createdAt" | "updatedAt" | "manager"> & { id?: number }>({
    name: "",
    description: "",
    managerId: undefined,
    status: Status.ACTIVE,
  });

  const [editMode, setEditMode] = useState(false);

  // Get token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  // Fetch departments from API
  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const response = await fetch('/api/departments', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setDepartments(data);
      } else {
        console.error('Failed to fetch departments');
        toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูลแผนก', {
          icon: '❌',
        });
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', {
        icon: '🔌',
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch available managers from API
  const fetchManagers = async () => {
    try {
      const token = getAuthToken();
      const response = await fetch('/api/admins/managers', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setManagers(data);
      } else {
        console.error('Failed to fetch managers');
        toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูลผู้จัดการ', {
          icon: '❌',
        });
      }
    } catch (error) {
      console.error('Error fetching managers:', error);
      toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูลผู้จัดการ', {
        icon: '🔌',
      });
    }
  };

  useEffect(() => {
    fetchDepartments();
    fetchManagers();
  }, []);

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      managerId: undefined,
      status: Status.ACTIVE,
    });
    setEditMode(false);
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      toast.error("กรุณากรอกชื่อแผนก", {
        icon: '🏢',
      });
      return false;
    }
    if (form.name.length < 2) {
      toast.error("ชื่อแผนกต้องมีอย่างน้อย 2 ตัวอักษร", {
        icon: '📏',
      });
      return false;
    }
    if (form.name.length > 100) {
      toast.error("ชื่อแผนกต้องไม่เกิน 100 ตัวอักษร", {
        icon: '📏',
      });
      return false;
    }
    return true;
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const addDepartment = async () => {
    if (!validateForm()) return;

    const loadingToast = toast.loading('กำลังเพิ่มแผนก...', {
      icon: '⏳',
    });

    try {
      setSubmitting(true);
      const token = getAuthToken();
      const response = await fetch('/api/departments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description?.trim() || null,
          managerId: form.managerId || null,
        }),
      });

      if (response.ok) {
        const newDepartment = await response.json();
        setDepartments([newDepartment, ...departments]);
        resetForm();
        toast.success(`เพิ่มแผนก "${newDepartment.name}" สำเร็จ!`, {
          icon: '🎉',
          id: loadingToast,
        });
      } else {
        const error = await response.json();
        toast.error(error.error || "เกิดข้อผิดพลาด", {
          icon: '❌',
          id: loadingToast,
        });
      }
    } catch (error) {
      console.error('Error adding department:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateDepartment = async () => {
    if (!form.id || !validateForm()) return;

    const loadingToast = toast.loading('กำลังอัปเดตแผนก...', {
      icon: '🔄',
    });

    try {
      setSubmitting(true);
      const token = getAuthToken();
      const response = await fetch(`/api/departments/${form.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description?.trim() || null,
          managerId: form.managerId || null,
          status: form.status,
        }),
      });

      if (response.ok) {
        const updatedDepartment = await response.json();
        setDepartments(departments.map(d => d.id === form.id ? updatedDepartment : d));
        resetForm();
        toast.success(`อัปเดตแผนก "${updatedDepartment.name}" สำเร็จ!`, {
          icon: '✅',
          id: loadingToast,
        });
      } else {
        const error = await response.json();
        toast.error(error.error || "เกิดข้อผิดพลาด", {
          icon: '❌',
          id: loadingToast,
        });
      }
    } catch (error) {
      console.error('Error updating department:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const deleteDepartment = async (id: number) => {
    const departmentToDelete = departments.find(d => d.id === id);

    // Custom confirm toast
    toast((t) => (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">⚠️</span>
          <span className="font-semibold">ยืนยันการลบ</span>
        </div>
        <p className="text-sm text-gray-600">
          ต้องการลบแผนก "{departmentToDelete?.name}" หรือไม่?
        </p>
        <div className="flex gap-2 justify-end">
          <button
            className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
            onClick={() => toast.dismiss(t.id)}
          >
            ยกเลิก
          </button>
          <button
            className="px-3 py-1.5 text-sm bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
            onClick={() => {
              toast.dismiss(t.id);
              confirmDelete(id, departmentToDelete?.name || '');
            }}
          >
            ลบ
          </button>
        </div>
      </div>
    ), {
      duration: Infinity,
      style: {
        maxWidth: '350px',
      }
    });
  };

  const confirmDelete = async (id: number, departmentName: string) => {
    const loadingToast = toast.loading('กำลังลบแผนก...', {
      icon: '🗑️',
    });

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/departments/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setDepartments(departments.filter(d => d.id !== id));
        toast.success(`ลบแผนก "${departmentName}" สำเร็จ`, {
          icon: '🗑️',
          id: loadingToast,
        });
      } else {
        const error = await response.json();
        toast.error(error.error || "เกิดข้อผิดพลาด", {
          icon: '❌',
          id: loadingToast,
        });
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    }
  };

  const editDepartment = (department: Department) => {
    setForm({
      id: department.id,
      name: department.name,
      description: department.description || "",
      managerId: department.managerId,
      status: department.status,
    });
    setEditMode(true);
    toast.success(`กำลังแก้ไขแผนก "${department.name}"`, {
      icon: '✏️',
      duration: 2000,
    });
  };

  // Handle manager selection
  const handleManagerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const managerId = parseInt(e.target.value) || undefined;
    setForm({
      ...form,
      managerId: managerId,
    });
  };

  // Get status badge color
  const getStatusBadgeColor = (status: Status) => {
    switch (status) {
      case Status.ACTIVE:
        return "bg-green-100 text-green-800";
      case Status.INACTIVE:
        return "bg-yellow-100 text-yellow-800";
      case Status.DELETED:
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Get status display text
  const getStatusDisplay = (status: Status) => {
    switch (status) {
      case Status.ACTIVE:
        return "ใช้งาน";
      case Status.INACTIVE:
        return "ไม่ใช้งาน";
      case Status.DELETED:
        return "ถูกลบ";
      default:
        return status;
    }
  };

  // Transform departments data for table
  const tableData = departments.map((department) => ({
    id: department.id,
    name: (
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center text-indigo-600 font-bold text-sm flex-shrink-0">
          {department.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-gray-900 truncate">
            {department.name}
          </div>
          {department.description && (
            <div className="text-sm text-gray-500 truncate">
              {department.description}
            </div>
          )}
        </div>
      </div>
    ),
    manager: department.manager ? (
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center text-green-600 text-xs font-semibold">
          👤
        </div>
        <div className="min-w-0">
          <div className="text-gray-700 font-medium truncate">
            {department.manager.name}
          </div>
          <div className="text-xs text-gray-500 truncate">
            @{department.manager.username}
          </div>
        </div>
      </div>
    ) : (
      <span className="text-gray-400 italic">ไม่ระบุ</span>
    ),
    status: (
      <span
        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(
          department.status
        )}`}
      >
        {getStatusDisplay(department.status)}
      </span>
    ),
    createdAt: (
      <span className="text-sm text-gray-500">
        {new Date(department.createdAt).toLocaleDateString("th-TH")}
      </span>
    ),
    originalData: department,
  }));

  const renderActions = (item: any) => {
    const department = item.originalData;

    return (
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          className="bg-green-100 text-green-600 hover:bg-green-200 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={() =>
            router.push(`/admin/departments/${department.id}/employees`)
          }
          title="จัดการพนักงานในแผนก"
        >
          <span>👥</span>
          <span className="hidden sm:inline">จัดการพนักงาน</span>
        </button>
        <button
          className="bg-blue-100 text-blue-600 hover:bg-blue-200 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={() => editDepartment(department)}
        >
          <span>✏️</span>
          <span className="hidden sm:inline">แก้ไข</span>
        </button>
        <button
          className="bg-red-100 text-red-600 hover:bg-red-200 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={() => deleteDepartment(department.id)}
        >
          <span>🗑️</span>
          <span className="hidden sm:inline">ลบ</span>
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <ProtectedRoute permission="manage_departments">
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-500 mx-auto mb-4"></div>
            <div className="text-gray-600 text-lg font-medium">กำลังโหลดข้อมูล...</div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_departments">
      <div className="space-y-4 sm:space-y-6 p-4 sm:p-0">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white p-4 sm:p-6 rounded-lg shadow-lg">
          <h1 className="text-2xl sm:text-3xl font-bold">จัดการแผนก</h1>
          <p className="mt-2 opacity-90 text-sm sm:text-base">
            บริหารจัดการรายชื่อและข้อมูลของแต่ละแผนกในองค์กร
          </p>
        </div>

        {/* Form Section */}
        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg border border-gray-100">
          <div className="flex items-center mb-4 sm:mb-6">
            <div
              className={`w-4 h-4 rounded-full mr-3 ${
                editMode ? "bg-orange-500" : "bg-green-500"
              }`}
            ></div>
            <h2 className="text-lg sm:text-xl font-semibold text-gray-800">
              {editMode ? "แก้ไขแผนก" : "เพิ่มแผนก"}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ชื่อแผนก <span className="text-red-500">*</span>
              </label>
              <Input
                placeholder="กรอกชื่อแผนก"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="transition-all duration-200 hover:border-blue-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ผู้จัดการแผนก
              </label>
              <select
                value={form.managerId || ""}
                onChange={handleManagerChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-blue-400 bg-white"
              >
                <option value="">เลือกผู้จัดการแผนก</option>
                {managers.map((manager) => (
                  <option key={manager.id} value={manager.id}>
                    {manager.name} (@{manager.username})
                  </option>
                ))}
              </select>
            </div>
            {editMode && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  สถานะ
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Status })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-blue-400 bg-white"
                >
                  <option value={Status.ACTIVE}>ใช้งาน</option>
                  <option value={Status.INACTIVE}>ไม่ใช้งาน</option>
                </select>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                รายละเอียดแผนก
              </label>
              <textarea
                placeholder="กรอกรายละเอียดของแผนก"
                value={form.description || ""}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-blue-400 resize-none"
                rows={3}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {!editMode ? (
              <Button
                onClick={addDepartment}
                disabled={submitting}
                className="bg-purple-700 text-white items-center gap-2 hover:bg-purple-800 disabled:opacity-50 w-full sm:w-auto"
              >
                {submitting ? "กำลังบันทึก..." : "เพิ่มแผนก"}
              </Button>
            ) : (
              <>
                <Button
                  onClick={updateDepartment}
                  disabled={submitting}
                  className="bg-purple-700 text-white items-center gap-2 hover:bg-purple-800 disabled:opacity-50 w-full sm:w-auto"
                >
                  {submitting ? "กำลังบันทึก..." : "บันทึกแผนก"}
                </Button>
                <Button
                  onClick={resetForm}
                  disabled={submitting}
                  className="bg-gray-400 items-center gap-2 hover:bg-gray-500 disabled:opacity-50 w-full sm:w-auto"
                >
                  ยกเลิก
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gray-50 px-4 sm:px-6 py-4 border-b border-gray-200">
            <h3 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>🏢</span>
              รายชื่อแผนก ({departments.length} แผนก)
            </h3>
          </div>

          <Table
            headers={[
              { key: "name", label: "ชื่อแผนก" },
              { key: "manager", label: "ผู้จัดการ" },
              { key: "status", label: "สถานะ" },
              { key: "createdAt", label: "วันที่สร้าง" },
            ]}
            data={tableData}
            itemsPerPage={itemsPerPage}
            actions={renderActions}
            mobileCard={true}
            currentPage={currentPage}
            onPageChange={handlePageChange}
          />
        </div>
      </div>
    </ProtectedRoute>
  );
}