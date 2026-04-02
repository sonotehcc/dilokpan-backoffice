"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Table from "@/components/Table";
import Button from "@/components/Button";
import Input from "@/components/Input";
import ProtectedRoute from "@/components/ProtectedRoute";
import CameraCapture from "@/components/CameraCapture";
import { useFileUpload } from "@/hooks/useFileUpload";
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

interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  nickname: string;
  profileImage?: string;
  phone?: string;
  position: string;
  startDate: string;
  departmentId: number;
  status: Status;
  createdAt: string;
  updatedAt: string;
  department: {
    id: number;
    name: string;
    description?: string;
  };
}

export default function DepartmentEmployees() {
  const router = useRouter();
  const params = useParams();
  const departmentId = parseInt(params.id as string);
  
  // Use upload hook
  const { uploading: uploadingImage, uploadEmployeeImage } = useFileUpload();

  const [department, setDepartment] = useState<Department | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [showCamera, setShowCamera] = useState(false);
  const itemsPerPage = 5;

  // Form state
  const [form, setForm] = useState<Omit<Employee, "id" | "departmentId" | "updatedAt" | "createdAt" | "department" | "status"> & { 
    id?: number;
    profileImageFile?: File | null;
  }>({
    firstName: "",
    lastName: "",
    nickname: "",
    profileImage: "",
    profileImageFile: null,
    phone: "",
    position: "",
    startDate: new Date().toISOString().split("T")[0],
  });

  // Get token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  // Fetch department from API
  const fetchDepartment = async () => {
    try {
      const token = getAuthToken();
      const response = await fetch('/api/departments', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const departments = await response.json();
        const dept = departments.find((d: Department) => d.id === departmentId);
        setDepartment(dept || null);
      } else {
        console.error('Failed to fetch departments');
        toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูลแผนก', {
          icon: '❌',
        });
      }
    } catch (error) {
      console.error('Error fetching department:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', {
        icon: '🔌',
      });
    }
  };

  // Fetch employees from API
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const response = await fetch(`/api/employees?departmentId=${departmentId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setEmployees(data);
      } else {
        console.error('Failed to fetch employees');
        toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูลพนักงาน', {
          icon: '❌',
        });
      }
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', {
        icon: '🔌',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (departmentId) {
      fetchDepartment();
      fetchEmployees();
    }
  }, [departmentId]);

  // Handle camera capture
  const handleCameraCapture = async (imageDataUrl: string) => {
    try {
      setImagePreview(imageDataUrl);
      setShowCamera(false);
      
      // Store the captured image for later upload
      setForm({ 
        ...form, 
        profileImage: imageDataUrl,
        profileImageFile: null 
      });
      
      toast.success('ถ่ายรูปสำเร็จ! รูปจะถูกอัปโหลดเมื่อบันทึกข้อมูล', {
        icon: '📸',
      });
    } catch (error) {
      console.error('Error handling camera capture:', error);
      toast.error('เกิดข้อผิดพลาดในการจัดการรูปภาพ', {
        icon: '❌',
      });
    }
  };

  // Handle image file upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file type
      if (!file.type.startsWith('image/')) {
        toast.error('กรุณาเลือกไฟล์รูปภาพเท่านั้น', {
          icon: '🖼️',
        });
        return;
      }
      
      // Check file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('ขนาดไฟล์ต้องไม่เกิน 5MB', {
          icon: '📏',
        });
        return;
      }

      setForm({ ...form, profileImageFile: file, profileImage: '' });
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      
      toast.success('เลือกไฟล์สำเร็จ!', {
        icon: '📁',
      });
    }
  };

  // Remove uploaded image
  const removeImage = () => {
    setForm({ ...form, profileImageFile: null, profileImage: '' });
    setImagePreview("");
    
    // Reset file input
    const fileInput = document.getElementById('profileImageInput') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
    
    toast.success('ลบรูปภาพแล้ว', {
      icon: '🗑️',
    });
  };

  const resetForm = () => {
    setForm({
      firstName: "",
      lastName: "",
      nickname: "",
      profileImage: "",
      profileImageFile: null,
      phone: "",
      position: "",
      startDate: new Date().toISOString().split("T")[0],
    });
    setEditMode(false);
    setShowForm(false);
    setImagePreview("");
    
    // Reset file input
    const fileInput = document.getElementById('profileImageInput') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const validateForm = () => {
    if (!form.firstName.trim()) {
      toast.error("กรุณากรอกชื่อจริง", {
        icon: '👤',
      });
      return false;
    }
    if (form.firstName.length < 2) {
      toast.error("ชื่อจริงต้องมีอย่างน้อย 2 ตัวอักษร", {
        icon: '📏',
      });
      return false;
    }
    if (!form.lastName.trim()) {
      toast.error("กรุณากรอกนามสกุล", {
        icon: '👤',
      });
      return false;
    }
    if (form.lastName.length < 2) {
      toast.error("นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร", {
        icon: '📏',
      });
      return false;
    }
    if (!form.nickname.trim()) {
      toast.error("กรุณากรอกชื่อเล่น", {
        icon: '😊',
      });
      return false;
    }
    
    return true;
  };

  const handleAddEmployee = async () => {
    if (!validateForm()) return;

    const loadingToast = toast.loading('กำลังเพิ่มพนักงาน...', {
      icon: '⏳',
    });

    try {
      setSubmitting(true);
      let profileImageUrl = null;

      // Upload image using the hook
      if (form.profileImageFile) {
        const uploadResult = await uploadEmployeeImage(form.profileImageFile);
        profileImageUrl = uploadResult.url;
      } else if (form.profileImage && form.profileImage.startsWith('data:')) {
        // Camera capture
        const uploadResult = await uploadEmployeeImage(form.profileImage);
        profileImageUrl = uploadResult.url;
      }

      const token = getAuthToken();
      const response = await fetch('/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          nickname: form.nickname.trim(),
          profileImage: profileImageUrl,
          phone: form.phone?.trim() || null,
          position: form.position.trim(),
          startDate: form.startDate,
          departmentId: departmentId,
        }),
      });

      if (response.ok) {
        const newEmployee = await response.json();
        setEmployees([newEmployee, ...employees]);
        resetForm();
        toast.success(`เพิ่มพนักงาน "${newEmployee.firstName} ${newEmployee.lastName}" สำเร็จ!`, {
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
      console.error('Error adding employee:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateEmployee = async () => {
    if (!form.id || !validateForm()) return;

    const loadingToast = toast.loading('กำลังอัปเดตพนักงาน...', {
      icon: '🔄',
    });

    try {
      setSubmitting(true);
      let profileImageUrl = form.profileImage;

      // Upload new image if selected
      if (form.profileImageFile) {
        const uploadResult = await uploadEmployeeImage(form.profileImageFile, form.id.toString());
        profileImageUrl = uploadResult.url;
      } else if (form.profileImage && form.profileImage.startsWith('data:')) {
        // Camera capture
        const uploadResult = await uploadEmployeeImage(form.profileImage, form.id.toString());
        profileImageUrl = uploadResult.url;
      }

      const token = getAuthToken();
      const response = await fetch(`/api/employees/${form.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          nickname: form.nickname.trim(),
          profileImage: profileImageUrl,
          phone: form.phone?.trim() || null,
          position: form.position.trim(),
          startDate: form.startDate,
          departmentId: departmentId,
        }),
      });

      if (response.ok) {
        const updatedEmployee = await response.json();
        setEmployees(employees.map(emp => emp.id === form.id ? updatedEmployee : emp));
        resetForm();
        toast.success(`อัปเดตพนักงาน "${updatedEmployee.firstName} ${updatedEmployee.lastName}" สำเร็จ!`, {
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
      console.error('Error updating employee:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditEmployee = (employee: Employee) => {
    setForm({
      id: employee.id,
      firstName: employee.firstName,
      lastName: employee.lastName,
      nickname: employee.nickname,
      profileImage: employee.profileImage || "",
      profileImageFile: null,
      phone: employee.phone || "",
      position: employee.position,
      startDate: employee.startDate.split('T')[0], // Convert to YYYY-MM-DD format
    });
    setEditMode(true);
    setShowForm(true);
    setImagePreview(employee.profileImage || "");
    toast.success(`กำลังแก้ไขพนักงาน "${employee.firstName} ${employee.lastName}"`, {
      icon: '✏️',
      duration: 2000,
    });
  };

  const handleDeleteEmployee = async (employeeId: number) => {
    const employeeToDelete = employees.find(emp => emp.id === employeeId);

    // Custom confirm toast
    toast((t) => (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">⚠️</span>
          <span className="font-semibold">ยืนยันการลบ</span>
        </div>
        <p className="text-sm text-gray-600">
          ต้องการลบพนักงาน "{employeeToDelete?.firstName} {employeeToDelete?.lastName}" หรือไม่?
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
              confirmDelete(employeeId, `${employeeToDelete?.firstName} ${employeeToDelete?.lastName}`);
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

  const confirmDelete = async (employeeId: number, employeeName: string) => {
    const loadingToast = toast.loading('กำลังลบพนักงาน...', {
      icon: '🗑️',
    });

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/employees/${employeeId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setEmployees(employees.filter(emp => emp.id !== employeeId));
        toast.success(`ลบพนักงาน "${employeeName}" สำเร็จ`, {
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
      console.error('Error deleting employee:', error);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ", {
        icon: '🔌',
        id: loadingToast,
      });
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleBack = () => {
    router.push("/admin/departments");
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
        return "ทำงาน";
      case Status.INACTIVE:
        return "ลาพัก";
      case Status.DELETED:
        return "ถูกลบ";
      default:
        return status;
    }
  };

  // Transform employees data for table
  const tableData = employees.map((employee) => ({
    id: employee.id,
    profileImage: (
      <div className="flex items-center justify-center">
        <img
          src={employee.profileImage || "/images/mockup/employee.png"}
          alt={`${employee.firstName} ${employee.lastName}`}
          className="w-12 h-12 rounded-full object-cover border-2 border-gray-200 shadow-sm"
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/images/mockup/employee.png";
          }}
        />
      </div>
    ),
    name: (
      <div className="flex flex-col">
        <span className="font-semibold text-gray-900">
          {employee.firstName} {employee.lastName}
        </span>
        <span className="text-sm text-gray-500">
          ({employee.nickname})
        </span>
      </div>
    ),
    position: (
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center text-purple-600 text-xs font-semibold">
          💼
        </div>
        <span className="text-gray-700 font-medium">{employee.position}</span>
      </div>
    ),
    phone: (
      <span className="text-sm text-gray-600">{employee.phone || '-'}</span>
    ),
    status: (
      <span
        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(
          employee.status
        )}`}
      >
        {getStatusDisplay(employee.status)}
      </span>
    ),
    startDate: (
      <span className="text-sm text-gray-500">
        {new Date(employee.startDate).toLocaleDateString("th-TH")}
      </span>
    ),
    originalData: employee,
  }));

  const renderActions = (item: any) => {
    const employee = item.originalData;

    return (
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          className="bg-blue-100 text-blue-600 hover:bg-blue-200 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={() => handleEditEmployee(employee)}
        >
          <span>✏️</span>
          <span className="hidden sm:inline">แก้ไข</span>
        </button>
        <button
          className="bg-red-100 text-red-600 hover:bg-red-200 px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={() => handleDeleteEmployee(employee.id)}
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
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500 mx-auto mb-4"></div>
            <div className="text-gray-600 text-lg font-medium">กำลังโหลดข้อมูล...</div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!department) {
    return (
      <ProtectedRoute permission="manage_departments">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="text-lg font-semibold text-gray-900 mb-2">ไม่พบข้อมูลแผนก</div>
            <Button onClick={handleBack} className="bg-gray-500 hover:bg-gray-600">
              กลับ
            </Button>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_departments">
      <div className="space-y-4 sm:space-y-6 p-4 sm:p-0">
        {/* Camera Modal */}
        {showCamera && (
          <CameraCapture
            onCapture={handleCameraCapture}
            onClose={() => setShowCamera(false)}
          />
        )}

        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-4 sm:p-6 rounded-lg shadow-lg">
          <div className="flex items-center gap-3 mb-2">
            <button
              onClick={handleBack}
              className="text-white hover:text-gray-200 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-2xl sm:text-3xl font-bold">พนักงานในแผนก</h1>
          </div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">🏢</span>
            <span className="text-lg font-semibold">{department.name}</span>
          </div>
          {department.description && (
            <p className="opacity-90 text-sm sm:text-base">
              {department.description}
            </p>
          )}
          <div className="mt-3 flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1">
              <span>👥</span>
              <span>จำนวนพนักงาน: <strong>{employees.length} คน</strong></span>
            </div>
          </div>
        </div>

        {/* Form Section */}
        {showForm && (
          <div className="bg-white p-4 sm:p-6 rounded-lg shadow-lg border border-gray-100">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <div className="flex items-center">
                <div className={`w-4 h-4 rounded-full mr-3 ${editMode ? "bg-orange-500" : "bg-green-500"}`}></div>
                <h2 className="text-lg sm:text-xl font-semibold text-gray-800">
                  {editMode ? "แก้ไขพนักงาน" : "เพิ่มพนักงานใหม่"}
                </h2>
              </div>
              <button
                onClick={resetForm}
                disabled={submitting || uploadingImage}
                className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {/* Profile Image Upload */}
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  รูปโปรไฟล์
                </label>
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {/* Image Preview */}
                  <div className="flex-shrink-0">
                    {imagePreview || form.profileImage ? (
                      <div className="relative">
                        <img
                          src={imagePreview || form.profileImage}
                          alt="Preview"
                          className="w-24 h-24 rounded-full object-cover border-2 border-gray-200 shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={removeImage}
                          disabled={uploadingImage}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600 transition-colors disabled:opacity-50"
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center">
                        <span className="text-gray-400 text-xs">ไม่มีรูป</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Upload Controls */}
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {/* Camera Button */}
                      <button
                        type="button"
                        onClick={() => setShowCamera(true)}
                        disabled={uploadingImage}
                        className="inline-flex items-center px-4 py-2 border border-blue-300 rounded-md shadow-sm text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        📷 ถ่ายรูป
                      </button>
                      
                      {/* File Upload Button */}
                      <div>
                        <input
                          id="profileImageInput"
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                        <label
                          htmlFor="profileImageInput"
                          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer transition-colors disabled:opacity-50"
                        >
                          📁 เลือกไฟล์
                        </label>
                      </div>
                    </div>
                    
                    <p className="text-xs text-gray-500">
                      รองรับไฟล์ JPG, PNG, WebP ขนาดไม่เกิน 5MB | อัปโหลดไปยัง employee-profiles folder
                    </p>
                    
                    {form.profileImageFile && (
                      <p className="text-xs text-green-600">
                        ไฟล์ที่เลือก: {form.profileImageFile.name}
                      </p>
                    )}
                    
                    {uploadingImage && (
                      <div className="flex items-center gap-2 text-xs text-blue-600">
                        <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                        กำลังอัปโหลดไปยัง employee-profiles folder...
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ชื่อจริง <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="กรอกชื่อจริง"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  นามสกุล <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="กรอกนามสกุล"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ชื่อเล่น <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="กรอกชื่อเล่น"
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  เบอร์โทรศัพท์
                </label>
                <Input
                  placeholder="08x-xxx-xxxx"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ตำแหน่ง
                </label>
                <Input
                  placeholder="กรอกตำแหน่งงาน"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  วันที่เริ่มงาน
                </label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  disabled={submitting || uploadingImage}
                  className="transition-all duration-200 hover:border-blue-400"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {!editMode ? (
                <Button
                  onClick={handleAddEmployee}
                  disabled={submitting || uploadingImage}
                  className="bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 w-full sm:w-auto"
                >
                  <span className="flex items-center gap-2">
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        กำลังบันทึก...
                      </>
                    ) : (
                      <>
                        <span>👤</span>
                        เพิ่มพนักงาน
                      </>
                    )}
                  </span>
                </Button>
              ) : (
                <>
                  <Button
                    onClick={handleUpdateEmployee}
                    disabled={submitting || uploadingImage}
                    className="bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 w-full sm:w-auto"
                  >
                    <span className="flex items-center gap-2">
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          กำลังบันทึก...
                        </>
                      ) : (
                        <>
                          <span>✏️</span>
                          บันทึกการแก้ไข
                        </>
                      )}
                    </span>
                  </Button>
                  <Button
                    onClick={resetForm}
                    disabled={submitting || uploadingImage}
                    className="bg-gray-500 text-white hover:bg-gray-600 disabled:opacity-50 w-full sm:w-auto"
                  >
                    ยกเลิก
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Action Section */}
        <div className="flex flex-col sm:flex-row gap-3 sm:justify-between sm:items-center">
          <div className="flex items-center gap-2">
            <span className="text-lg">📋</span>
            <h2 className="text-lg font-semibold text-gray-800">
              รายชื่อพนักงาน
            </h2>
          </div>
          {!showForm && (
            <Button
              onClick={() => setShowForm(true)}
              className="bg-green-600 text-white hover:bg-green-700 w-full sm:w-auto"
            >
              <span className="flex items-center gap-2">
                <span>➕</span>
                เพิ่มพนักงานใหม่
              </span>
            </Button>
          )}
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-100 overflow-hidden">
          <div className="bg-gray-50 px-4 sm:px-6 py-4 border-b border-gray-200">
            <h3 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>👨‍💼</span>
              รายชื่อพนักงาน ({employees.length} คน)
            </h3>
          </div>

          <Table
            headers={[
              { key: "profileImage", label: "รูป" },
              { key: "name", label: "ชื่อ-นามสกุล" },
              { key: "position", label: "ตำแหน่ง" },
              { key: "phone", label: "เบอร์โทร", hideOnMobile: true },
              { key: "status", label: "สถานะ", hideOnMobile: true },
              { key: "startDate", label: "วันที่เริ่มงาน", hideOnMobile: true },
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