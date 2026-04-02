"use client";

import { useState, useEffect } from "react";
import Table from "@/components/Table";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Role } from "@prisma/client";
import toast from 'react-hot-toast';

interface Admin {
  id: number;
  name: string;
  username: string;
  role: Role; // ใช้ Role enum จาก Prisma
  createdAt?: string;
  updatedAt?: string;
}

// สร้าง roles array จาก Prisma enum
const roles = [
  { value: Role.SUPER_ADMIN, label: "Super Admin" },
  { value: Role.ADMIN, label: "Admin" },
  { value: Role.PURCHASING_OFFICER, label: "Purchasing Officer" },
  { value: Role.JOB_MANAGER, label: "Job Manager" },
];

// Helper function สำหรับแปลง enum values เป็น display strings
const getRoleDisplayMap = () => ({
  [Role.SUPER_ADMIN]: "Super Admin",
  [Role.ADMIN]: "Admin",
  [Role.PURCHASING_OFFICER]: "Purchasing Officer",
  [Role.JOB_MANAGER]: "Job Manager",
});

export default function Admins() {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [form, setForm] = useState<Omit<Admin, "id"> & { id?: number; password?: string }>({
    name: "",
    username: "",
    password: "",
    role: Role.ADMIN, // ใช้ enum value
  });

  const [editMode, setEditMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Get token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  // Fetch admins from API
  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const response = await fetch('/api/admins', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setAdmins(data);
      } else {
        console.error('Failed to fetch admins');
        toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูล', {
          icon: '❌',
        });
      }
    } catch (error) {
      console.error('Error fetching admins:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', {
        icon: '🔌',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const resetForm = () => {
    setForm({ name: "", username: "", password: "", role: Role.ADMIN });
    setEditMode(false);
    setShowPassword(false);
  };

  const validateForm = () => {
    if (!form.name?.trim()) {
      toast.error("กรุณากรอกชื่อ-นามสกุล", {
        icon: '👤',
      });
      return false;
    }
    if (!form.username?.trim()) {
      toast.error("กรุณากรอกชื่อผู้ใช้", {
        icon: '🏷️',
      });
      return false;
    }
    if (!editMode && !form.password?.trim()) {
      toast.error("กรุณากรอกรหัสผ่าน", {
        icon: '🔐',
      });
      return false;
    }
    if (form.username && form.username.length < 3) {
      toast.error("ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร", {
        icon: '📏',
      });
      return false;
    }
    if (!editMode && form.password && form.password.length < 6) {
      toast.error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร", {
        icon: '🔒',
      });
      return false;
    }
    return true;
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const addAdmin = async () => {
    if (!validateForm()) return;

    const loadingToast = toast.loading('กำลังเพิ่มผู้ดูแลระบบ...', {
      icon: '⏳',
    });

    try {
      setSubmitting(true);
      const token = getAuthToken();
      const response = await fetch('/api/admins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name,
          username: form.username,
          password: form.password,
          role: form.role,
        }),
      });

      if (response.ok) {
        const newAdmin = await response.json();
        setAdmins([newAdmin, ...admins]);
        resetForm();
        toast.success(`เพิ่มผู้ดูแลระบบ "${newAdmin.name}" สำเร็จ!`, {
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
      console.error('Error adding admin:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateAdmin = async () => {
    if (!form.id || !validateForm()) return;

    const loadingToast = toast.loading('กำลังอัปเดตข้อมูล...', {
      icon: '🔄',
    });

    try {
      setSubmitting(true);
      const token = getAuthToken();
      const updateData: any = {
        name: form.name,
        username: form.username,
        role: form.role,
      };

      // Only include password if it's provided
      if (form.password?.trim()) {
        updateData.password = form.password;
      }

      const response = await fetch(`/api/admins/${form.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      });

      if (response.ok) {
        const updatedAdmin = await response.json();
        setAdmins(admins.map(a => a.id === form.id ? updatedAdmin : a));
        resetForm();
        toast.success(`อัปเดตข้อมูล "${updatedAdmin.name}" สำเร็จ!`, {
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
      console.error('Error updating admin:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const deleteAdmin = async (id: number) => {
    const adminToDelete = admins.find((a) => a.id === id);
    
    if (
      adminToDelete?.role === Role.SUPER_ADMIN &&
      admins.filter((a) => a.role === Role.SUPER_ADMIN).length === 1
    ) {
      toast.error("ไม่สามารถลบ Super Admin คนสุดท้ายได้", {
        icon: '🚫',
      });
      return;
    }

    // Custom confirm toast
    toast((t) => (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">⚠️</span>
          <span className="font-semibold">ยืนยันการลบ</span>
        </div>
        <p className="text-sm text-gray-600">
          ต้องการลบผู้ดูแลระบบ "{adminToDelete?.name}" หรือไม่?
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
              confirmDelete(id, adminToDelete?.name || '');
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

  const confirmDelete = async (id: number, adminName: string) => {
    const loadingToast = toast.loading('กำลังลบผู้ดูแลระบบ...', {
      icon: '🗑️',
    });

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/admins/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setAdmins(admins.filter((a) => a.id !== id));
        toast.success(`ลบผู้ดูแลระบบ "${adminName}" สำเร็จ`, {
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
      console.error('Error deleting admin:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    }
  };

  const editAdmin = (a: Admin) => {
    setForm({ ...a, password: "" }); // Don't show actual password
    setEditMode(true);
    toast.success(`กำลังแก้ไขข้อมูล "${a.name}"`, {
      icon: '✏️',
      duration: 2000,
    });
  };

  const getRoleDisplay = (role: Role) => {
    const roleDisplayMap = getRoleDisplayMap();
    return roleDisplayMap[role] || role;
  };

  const getRoleBadgeColor = (role: Role) => {
    switch (role) {
      case Role.SUPER_ADMIN:
        return "bg-purple-100 text-purple-800";
      case Role.ADMIN:
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Transform admins data for table
  const tableData = admins.map((admin) => ({
    id: admin.id,
    name: (
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center text-purple-600 font-semibold text-sm">
          {admin.name.charAt(0).toUpperCase()}
        </div>
        <span className="font-medium text-gray-800">{admin.name}</span>
      </div>
    ),
    username: (
      <code className="bg-gray-100 px-2 py-1 rounded text-sm font-mono">
        {admin.username}
      </code>
    ),
    role: (
      <span
        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getRoleBadgeColor(
          admin.role
        )}`}
      >
        {getRoleDisplay(admin.role)}
      </span>
    ),
    originalData: admin, // Keep original data for actions
  }));

  const renderActions = (item: any) => {
    const admin = item.originalData;
    const isLastSuperAdmin =
      admin.role === Role.SUPER_ADMIN &&
      admins.filter((a) => a.role === Role.SUPER_ADMIN).length === 1;

    return (
      <div className="flex gap-2">
        <button
          className="bg-blue-100 text-blue-600 hover:bg-blue-200 px-3 py-1 rounded-md text-sm font-medium transition-colors duration-200 flex items-center gap-1"
          onClick={() => editAdmin(admin)}
        >
          <span>✏️</span>
          แก้ไข
        </button>
        <button
          className={`px-3 py-1 rounded-md text-sm font-medium transition-colors duration-200 flex items-center gap-1 ${
            isLastSuperAdmin
              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
              : "bg-red-100 text-red-600 hover:bg-red-200"
          }`}
          onClick={() => deleteAdmin(admin.id)}
          disabled={isLastSuperAdmin}
        >
          <span>🗑️</span>
          ลบ
        </button>
      </div>
    );
  };

  if (loading) {
    return (
      <ProtectedRoute permission="manage_admins">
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
    <ProtectedRoute permission="manage_admins">
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white p-6 rounded-lg shadow-lg">
          <h1 className="text-3xl font-bold">จัดการผู้ดูแลระบบ</h1>
          <p className="mt-2 opacity-90">
            จัดการบัญชีผู้ดูแลระบบและสิทธิ์การเข้าถึง
          </p>
        </div>

        {/* Form Section */}
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-100">
          <div className="flex items-center mb-6">
            <div
              className={`w-4 h-4 rounded-full mr-3 ${
                editMode ? "bg-orange-500" : "bg-green-500"
              }`}
            ></div>
            <h2 className="text-xl font-semibold text-gray-800">
              {editMode ? "แก้ไขผู้ดูแลระบบ" : "เพิ่มผู้ดูแลระบบใหม่"}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ชื่อ-นามสกุล
              </label>
              <Input
                placeholder="กรอกชื่อ-นามสกุล"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="transition-all duration-200 hover:border-blue-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ชื่อผู้ใช้
              </label>
              <Input
                placeholder="กรอกชื่อผู้ใช้"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="transition-all duration-200 hover:border-blue-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                รหัสผ่าน{" "}
                {editMode && (
                  <span className="text-gray-500 text-xs">
                    (เว้นว่างหากไม่ต้องการเปลี่ยน)
                  </span>
                )}
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    editMode
                      ? "รหัสผ่านใหม่ (ถ้าต้องการเปลี่ยน)"
                      : "กรอกรหัสผ่าน"
                  }
                  value={form.password || ""}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  className="transition-all duration-200 hover:border-blue-400 pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                สิทธิ์
              </label>
              <select
                className="w-full border border-gray-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white text-gray-800 shadow-sm transition-all duration-200 hover:border-blue-400"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              >
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-3">
            {!editMode ? (
              <Button
                onClick={addAdmin}
                disabled={submitting}
                className="bg-purple-700 text-white items-center gap-2 hover:bg-purple-800 disabled:opacity-50"
              >
                {submitting ? "กำลังบันทึก..." : "เพิ่มผู้ดูแลระบบ"}
              </Button>
            ) : (
              <>
                <Button
                  onClick={updateAdmin}
                  disabled={submitting}
                  className="bg-purple-700 text-white items-center gap-2 hover:bg-purple-800 disabled:opacity-50"
                >
                  {submitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
                </Button>
                <Button
                  onClick={resetForm}
                  disabled={submitting}
                  className="bg-gray-400 items-center gap-2 hover:bg-gray-500 disabled:opacity-50"
                >
                  ยกเลิก
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>👥</span>
              รายชื่อผู้ดูแลระบบ ({admins.length} คน)
            </h3>
          </div>

          <Table
            headers={[
              { key: "name", label: "ชื่อ-นามสกุล" },
              { key: "username", label: "ชื่อผู้ใช้" },
              { key: "role", label: "สิทธิ์" },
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