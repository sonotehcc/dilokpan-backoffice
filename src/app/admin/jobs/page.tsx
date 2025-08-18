"use client";

import { useState, useEffect } from 'react';
import { PlusIcon, PencilIcon, TrashIcon, EyeIcon, PhotoIcon, DocumentArrowDownIcon, DocumentArrowUpIcon, CameraIcon } from '@heroicons/react/24/outline';
import Button from '@/components/Button';
import Table from '@/components/Table';
import Input from '@/components/Input';
import toast from 'react-hot-toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useFileUpload } from '@/hooks/useFileUpload';
import Image from 'next/image';
import CameraCapture from '@/components/CameraCapture';

interface JobOrder {
  id: number;
  code: string;
  name: string;
  quantity: number;
  unit: string;
  pricePerUnit: number;
  totalPrice: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  image1?: string;
  image2?: string;
  image3?: string;
  assignee?: {
    id: number;
    firstName: string;
    lastName: string;
    nickname: string;
    department: {
      name: string;
    };
  };
  adminAssignee?: {
    id: number;
    name: string;
    username: string;
    role: string;
  };
  documentNumber?: string;
  jobType?: string;
  createdAt: string;
  updatedAt: string;
}

interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  nickname: string;
  department: {
    name: string;
  };
}

interface Assignee {
  id: number;
  firstName?: string;
  lastName?: string;
  nickname: string;
  name?: string; // For admin
  username?: string; // For admin
  role?: string; // For admin
  department?: {
    name: string;
  };
  type: 'employee' | 'admin';
}

export default function JobsPage() {
  const { admin } = useAuth();
  const { uploadImage, uploading } = useFileUpload();
  const [jobs, setJobs] = useState<JobOrder[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobOrder | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    quantity: '',
    unit: '',
    pricePerUnit: '',
    assigneeId: '',
    documentNumber: '',
    jobType: '',
    status: 'PENDING' as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  });

  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [viewingJob, setViewingJob] = useState<JobOrder | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importFormData, setImportFormData] = useState({
    jobType: '',
    assigneeId: ''
  });

  // Camera states
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraForModal, setCameraForModal] = useState<'add' | 'view' | null>(null);

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    assigneeId: '',
    dateFrom: '',
    dateTo: '',
    priceFrom: '',
    priceTo: ''
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });

  useEffect(() => {
    fetchJobs();
    fetchAssignees();
  }, [filters, pagination.page]);

  const fetchJobs = async () => {
    try {
      if (typeof window === 'undefined') return;
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...(filters.search && { search: filters.search }),
        ...(filters.status && { status: filters.status }),
        ...(filters.assigneeId && { assigneeId: filters.assigneeId }),
        ...(filters.dateFrom && { dateFrom: filters.dateFrom }),
        ...(filters.dateTo && { dateTo: filters.dateTo }),
        ...(filters.priceFrom && { priceFrom: filters.priceFrom }),
        ...(filters.priceTo && { priceTo: filters.priceTo })
      });

      const response = await fetch(`/api/jobs?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setJobs(data.jobs);
        setPagination(prev => ({ ...prev, ...data.pagination }));
      } else {
        toast.error('ไม่สามารถโหลดข้อมูลงานได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssignees = async () => {
    try {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      
      // Fetch employees and admins in parallel
      const [employeesResponse, adminsResponse] = await Promise.all([
        fetch('/api/employees', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('/api/admins', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const assigneeList: Assignee[] = [];

      // Add employees
      if (employeesResponse.ok) {
        const employeesData = await employeesResponse.json();
        const employees = employeesData.employees || [];
        assigneeList.push(...employees.map((emp: Employee) => ({
          ...emp,
          type: 'employee' as const
        })));
      }

      // Add admins
      if (adminsResponse.ok) {
        const admins = await adminsResponse.json();
        assigneeList.push(...admins.map((admin: any) => ({
          id: admin.id,
          nickname: admin.name,
          name: admin.name,
          username: admin.username,
          role: admin.role,
          type: 'admin' as const,
          department: { name: 'ผู้ดูแลระบบ' }
        })));
      }

      setAssignees(assigneeList);
    } catch (error) {
      console.error('Error fetching assignees:', error);
    }
  };


  const resetFilters = () => {
    setFilters({
      search: '',
      status: '',
      assigneeId: '',
      dateFrom: '',
      dateTo: '',
      priceFrom: '',
      priceTo: ''
    });
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.code || !formData.name || !formData.quantity || !formData.unit || 
        !formData.pricePerUnit) {
      toast.error('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    if (formData.status === 'COMPLETED' && uploadedImages.length < 3 && editingJob && !canCompleteJob(editingJob)) {
      toast.error('ต้องอัปโหลดรูปภาพครบ 3 รูปก่อนปิดงาน');
      return;
    }

    try {
      if (typeof window === 'undefined') return;
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const url = editingJob ? `/api/jobs/${editingJob.id}` : '/api/jobs';
      const method = editingJob ? 'PUT' : 'POST';

      const submitData = {
        ...formData,
        ...(uploadedImages.length > 0 && {
          image1: uploadedImages[0] || null,
          image2: uploadedImages[1] || null,
          image3: uploadedImages[2] || null
        })
      };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(submitData)
      });

      if (response.ok) {
        toast.success(editingJob ? 'แก้ไขงานสำเร็จ' : 'เพิ่มงานใหม่สำเร็จ');
        setIsModalOpen(false);
        resetForm();
        fetchJobs();
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'เกิดข้อผิดพลาด');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการบันทึก');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('คุณแน่ใจหรือไม่ที่จะลบงานนี้?')) {
      return;
    }

    try {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/jobs/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        toast.success('ลบงานสำเร็จ');
        fetchJobs();
      } else {
        toast.error('ไม่สามารถลบงานได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการลบ');
    }
  };

  const handleEdit = (job: JobOrder, originalData?: any) => {
    setEditingJob(job);
    const jobToEdit = originalData || job;
    setFormData({
      code: jobToEdit.code || '',
      name: jobToEdit.name || '',
      quantity: jobToEdit.quantity?.toString() || '',
      unit: jobToEdit.unit || '',
      pricePerUnit: jobToEdit.pricePerUnit?.toString() || '',
      assigneeId: jobToEdit.assignee?.id?.toString() || jobToEdit.adminAssignee?.id?.toString() || '',
      documentNumber: jobToEdit.documentNumber || '',
      jobType: jobToEdit.jobType || '',
      status: jobToEdit.status
    });
    // Reset uploaded images when editing
    setUploadedImages([]);
    setIsModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      quantity: '',
      unit: '',
      pricePerUnit: '',
      assigneeId: '',
      documentNumber: '',
      jobType: '',
      status: 'PENDING'
    });
    setUploadedImages([]);
    setEditingJob(null);
  };

  const handleExport = async () => {
    try {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const response = await fetch('/api/jobs/excel/export', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `jobs-export-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('ส่งออกข้อมูลสำเร็จ');
      } else {
        toast.error('ไม่สามารถส่งออกข้อมูลได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการส่งออก');
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      toast.error('กรุณาเลือกไฟล์');
      return;
    }

    setIsImporting(true);
    try {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const formData = new FormData();
      formData.append('file', importFile);
      formData.append('jobType', importFormData.jobType);
      formData.append('assigneeId', importFormData.assigneeId);

      const response = await fetch('/api/jobs/excel/import', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (response.ok) {
        const result = await response.json();
        toast.success(`นำเข้าสำเร็จ ${result.results.success} รายการ${result.results.failed > 0 ? `, ล้มเหลว ${result.results.failed} รายการ` : ''}`);
        
        // แสดง warning หากมี
        if (result.warning) {
          toast.error(result.warning, { duration: 6000 });
        }
        
        setIsImportModalOpen(false);
        setImportFile(null);
        setImportFormData({ jobType: '', assigneeId: '' });
        fetchJobs();
        
        if (result.results.errors.length > 0) {
          // Handle import errors silently or show to user if needed
        }
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'ไม่สามารถนำเข้าข้อมูลได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการนำเข้า');
    } finally {
      setIsImporting(false);
    }
  };

  const handleView = (job: JobOrder) => {
    setViewingJob(job);
    setUploadedImages([]); // เคลียร์รูปที่อัปโหลดก่อนหน้า
    setIsViewModalOpen(true);
  };

  const handleStatusUpdate = async (job: JobOrder, newStatus: JobOrder['status']) => {
    if (newStatus === 'COMPLETED' && !canCompleteJob(job)) {
      toast.error('ต้องอัปโหลดรูปภาพครบ 3 รูปก่อนปิดงาน');
      return;
    }

    try {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/jobs/${job.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        toast.success('อัปเดตสถานะสำเร็จ');
        fetchJobs();
      } else {
        toast.error('ไม่สามารถอัปเดตสถานะได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาดในการอัปเดตสถานะ');
    }
  };

  const statusColors = {
    PENDING: 'bg-orange-50 text-orange-700 border-orange-200',
    IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200'
  };

  const statusLabels = {
    PENDING: 'รอดำเนินการ',
    IN_PROGRESS: 'กำลังดำเนินการ',
    COMPLETED: 'เสร็จสิ้น',
    CANCELLED: 'ยกเลิก'
  };

  const canCompleteJob = (job: JobOrder) => {
    return job.image1 && job.image2 && job.image3;
  };

  const handleFileUpload = async (files: FileList) => {
    if (uploadedImages.length + files.length > 3) {
      toast.error('สามารถอัปโหลดได้สูงสุด 3 รูป');
      return;
    }

    const newImages: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file && file.type.startsWith('image/')) {
        try {
          const result = await uploadImage(file);
          newImages.push(result.url);
        } catch (error) {
          console.error(`เกิดข้อผิดพลาดในการอัปโหลดรูป ${file.name}:`, error);
        }
      }
    }

    setUploadedImages(prev => [...prev, ...newImages]);
  };

  // Handle camera capture
  const handleCameraCapture = async (imageDataUrl: string) => {
    if (uploadedImages.length >= 3) {
      toast.error('สามารถอัปโหลดได้สูงสุด 3 รูป');
      setIsCameraOpen(false);
      setCameraForModal(null);
      return;
    }

    try {
      // Convert data URL to blob
      const response = await fetch(imageDataUrl);
      const blob = await response.blob();
      
      // Create file from blob
      const file = new File([blob], `camera-capture-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });

      // Upload using existing upload function
      const result = await uploadImage(file);
      setUploadedImages(prev => [...prev, result.url]);
      
      toast.success('ถ่ายรูปและอัปโหลดสำเร็จ!');
    } catch (error) {
      console.error('Error uploading camera capture:', error);
      toast.error('เกิดข้อผิดพลาดในการอัปโหลดรูป');
    } finally {
      setIsCameraOpen(false);
      setCameraForModal(null);
    }
  };

  // Handle camera close
  const handleCameraClose = () => {
    setIsCameraOpen(false);
    setCameraForModal(null);
  };

  // Open camera for different modals
  const openCamera = (modalType: 'add' | 'view') => {
    setCameraForModal(modalType);
    setIsCameraOpen(true);
  };

  const columns = [
    { key: 'code', label: 'รหัสงาน' },
    { key: 'name', label: 'ชื่องาน' },
    { key: 'quantity', label: 'จำนวน' },
    { key: 'unit', label: 'หน่วย' },
    ...(admin?.role === 'SUPER_ADMIN' ? [
      { key: 'pricePerUnit', label: 'ราคาต่อหน่วย' },
      { key: 'totalPrice', label: 'ราคารวม' }
    ] : []),
    { key: 'assignee', label: 'ผู้ที่ได้รับมอบหมาย' },
    { key: 'createdAt', label: 'วันที่ลงข้อมูล' },
    { key: 'status', label: 'สถานะ' }
  ];

  const data = jobs.map((job) => ({
    ...job,
    originalData: job, // เก็บข้อมูลดั้งเดิมไว้ใน property นี้
    ...(admin?.role === 'SUPER_ADMIN' ? {
      pricePerUnit: `฿${parseFloat(job.pricePerUnit.toString()).toLocaleString()}`,
      totalPrice: `฿${parseFloat(job.totalPrice.toString()).toLocaleString()}`
    } : {}),
    assignee: job.assignee 
      ? `${job.assignee.nickname} (${job.assignee.department?.name || 'ไม่ระบุแผนก'})`
      : job.adminAssignee 
        ? `${job.adminAssignee.name} (ผู้ดูแลระบบ) - Role: ${job.adminAssignee.role}`
        : 'ไม่ระบุ',
    createdAt: new Date(job.createdAt).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }),
    status: (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusColors[job.status]}`}>
        {statusLabels[job.status]}
      </span>
    )
  }));

  if (loading) {
    return (
      <ProtectedRoute permission="manage_jobs">
        <div className="flex justify-center py-8">กำลังโหลด...</div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_jobs">
      <div className="space-y-6 w-full overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 w-full min-w-0">
          <div className="min-w-0 flex-shrink">
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent truncate">
              จัดการงาน
            </h1>
            <p className="mt-2 text-sm text-gray-600">จัดการและติดตามงานทั้งหมด</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 min-w-0">
            {/* <Button 
              variant="outline"
              onClick={handleExport}
              className="flex text-green-600 border-green-200 hover:bg-green-50 w-full sm:w-auto min-w-0 flex-shrink-0"
            >
              <DocumentArrowDownIcon className="h-5 w-5 flex-shrink-0" />
              <span className="hidden sm:inline ml-2 truncate">ส่งออก Excel</span>
              <span className="sm:hidden ml-2 truncate">ส่งออก</span>
            </Button> */}
            <Button 
              variant="outline"
              onClick={() => setIsImportModalOpen(true)}
              className="flex text-blue-600 border-blue-200 hover:bg-blue-50 w-full sm:w-auto min-w-0 flex-shrink-0"
            >
              <DocumentArrowUpIcon className="h-5 w-5 flex-shrink-0" />
              <span className="hidden sm:inline ml-2 truncate">นำเข้า Excel</span>
              <span className="sm:hidden ml-2 truncate">นำเข้า</span>
            </Button>
            <Button 
              onClick={() => setIsModalOpen(true)}
              className="flex bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-xl transition-all duration-200 w-full sm:w-auto min-w-0 flex-shrink-0"
            >
              <PlusIcon className="h-5 w-5 flex-shrink-0" />
              <span className="hidden sm:inline ml-2 truncate">เพิ่มงานใหม่</span>
              <span className="sm:hidden ml-2 truncate">เพิ่ม</span>
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-6 w-full overflow-hidden">
          <div className="space-y-4">
            {/* แถวแรก: ค้นหา, สถานะ, ผู้รับผิดชอบ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full">
              <div className="relative w-full min-w-0">
                <Input
                  placeholder="ค้นหาตามรหัสหรือชื่องาน"
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  className="pl-10 w-full"
                />
                <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              
              <select
                className="border border-gray-300 rounded-xl px-3 py-2 bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 w-full min-w-0 text-sm sm:text-base"
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              >
                <option value="">ทุกสถานะ</option>
                <option value="PENDING">รอดำเนินการ</option>
                <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                <option value="COMPLETED">เสร็จสิ้น</option>
                <option value="CANCELLED">ยกเลิก</option>
              </select>

              <select
                className="border border-gray-300 rounded-xl px-3 py-2 bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 w-full min-w-0 text-sm sm:text-base sm:col-span-2 lg:col-span-1"
                value={filters.assigneeId}
                onChange={(e) => setFilters(prev => ({ ...prev, assigneeId: e.target.value }))}
              >
                <option value="">ทุกคนที่รับผิดชอบ</option>
                
                {/* Group Admins */}
                {assignees.filter(a => a.type === 'admin').length > 0 && (
                  <optgroup label="ผู้ดูแลระบบ">
                    {assignees
                      .filter(assignee => assignee.type === 'admin')
                      .map(assignee => (
                        <option key={`admin-${assignee.id}`} value={assignee.id}>
                          {assignee.nickname} ({assignee.role})
                        </option>
                      ))
                    }
                  </optgroup>
                )}
                
                {/* Group Employees */}
                {assignees.filter(a => a.type === 'employee').length > 0 && (
                  <optgroup label="พนักงาน">
                    {assignees
                      .filter(assignee => assignee.type === 'employee')
                      .map(assignee => (
                        <option key={`employee-${assignee.id}`} value={assignee.id}>
                          {assignee.nickname} ({assignee.department?.name || 'ไม่ระบุแผนก'})
                        </option>
                      ))
                    }
                  </optgroup>
                )}
              </select>
            </div>

            {/* แถวที่สอง: ช่วงวันที่ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 w-full">
              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1 sm:mb-2">
                  วันที่เริ่ม
                </label>
                <Input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                  className="w-full text-sm sm:text-base"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1 sm:mb-2">
                  วันที่สิ้นสุด
                </label>
                <Input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                  className="w-full text-sm sm:text-base"
                />
              </div>
            </div>

            {/* แถวที่สาม: ช่วงราคา (เฉพาะ role ระบบ), ปุ่มรีเซ็ต */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full">
              {admin?.role === 'SUPER_ADMIN' && (
                <>
                  <Input
                    type="number"
                    placeholder="ราคาต่ำสุด (฿)"
                    value={filters.priceFrom}
                    onChange={(e) => setFilters(prev => ({ ...prev, priceFrom: e.target.value }))}
                    className="w-full text-sm sm:text-base"
                  />

                  <Input
                    type="number"
                    placeholder="ราคาสูงสุด (฿)"
                    value={filters.priceTo}
                    onChange={(e) => setFilters(prev => ({ ...prev, priceTo: e.target.value }))}
                    className="w-full text-sm sm:text-base"
                  />
                </>
              )}

              <Button
                variant="outline"
                onClick={resetFilters}
                className={`flex justify-center items-center text-gray-600 border-gray-300 hover:bg-gray-50 text-sm sm:text-base ${
                  admin?.role === 'SUPER_ADMIN' 
                    ? 'w-full sm:col-span-2 lg:col-span-1' 
                    : 'w-full'
                }`}
              >
                <svg className="h-4 w-4 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="truncate">รีเซ็ตตัวกรอง</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden w-full">
          <Table
            headers={columns}
            data={data}
            actions={(item: any) => (
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleView(item.originalData)}
                  className="text-purple-600 border-purple-200 hover:bg-purple-50"
                  title="ดูรายละเอียด"
                >
                  <EyeIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEdit(item.originalData)}
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  title="แก้ไข"
                >
                  <PencilIcon className="h-4 w-4" />
                </Button>
                {admin?.role === 'SUPER_ADMIN' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(item.originalData.id)}
                    title="ลบ"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 w-full">
          <span className="text-sm text-gray-700 truncate">
            แสดง {((pagination.page - 1) * pagination.limit) + 1} ถึง{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} จาก {pagination.total} รายการ
          </span>
          <div className="flex space-x-2 flex-shrink-0">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
              className="min-w-0 flex-shrink-0"
            >
              ก่อนหน้า
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.pages}
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
              className="min-w-0 flex-shrink-0"
            >
              ถัดไป
            </Button>
          </div>
        </div>

        {/* View Job Modal */}
        {isViewModalOpen && viewingJob && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
            <div className="bg-white rounded-2xl p-4 sm:p-6 w-full max-w-2xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                  รายละเอียดงาน
                </h2>
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    setViewingJob(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <h3 className="font-semibold text-gray-700 mb-2">ข้อมูลงาน</h3>
                    <div className="space-y-2 text-sm">
                      <p><span className="font-medium">รหัสงาน:</span> {viewingJob.code}</p>
                      <p><span className="font-medium">ชื่องาน:</span> {viewingJob.name}</p>
                      <p><span className="font-medium">จำนวน:</span> {viewingJob.quantity} {viewingJob.unit}</p>
                      {admin?.role === 'SUPER_ADMIN' && (
                        <>
                          <p><span className="font-medium">ราคาต่อหน่วย:</span> ฿{parseFloat(viewingJob.pricePerUnit.toString()).toLocaleString()}</p>
                          <p><span className="font-medium">ราคารวม:</span> ฿{parseFloat(viewingJob.totalPrice.toString()).toLocaleString()}</p>
                        </>
                      )}
                      {(viewingJob.assignee || viewingJob.adminAssignee) && (
                        <p><span className="font-medium">ผู้ที่ได้รับมอบหมาย:</span> 
                          {viewingJob.assignee 
                            ? `${viewingJob.assignee.nickname} (${viewingJob.assignee.department?.name || 'ไม่ระบุแผนก'})`
                            : viewingJob.adminAssignee 
                              ? `${viewingJob.adminAssignee.name} (ผู้ดูแลระบบ) - Role: ${viewingJob.adminAssignee.role}`
                              : 'ไม่ระบุ'
                          }
                        </p>
                      )}
                      {viewingJob.documentNumber && (
                        <p><span className="font-medium">เลขที่เอกสาร:</span> {viewingJob.documentNumber}</p>
                      )}
                      {viewingJob.jobType && (
                        <p><span className="font-medium">ประเภทงาน:</span> {viewingJob.jobType}</p>
                      )}
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <h3 className="font-semibold text-gray-700 mb-2">สถานะงาน</h3>
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${statusColors[viewingJob.status]}`}>
                        {statusLabels[viewingJob.status]}
                      </span>
                      {viewingJob.status !== 'COMPLETED' && viewingJob.status !== 'CANCELLED' && (
                        <div className="flex space-x-2">
                          {viewingJob.status === 'PENDING' && (
                            <Button
                              size="sm"
                              onClick={() => handleStatusUpdate(viewingJob, 'IN_PROGRESS')}
                              className="bg-blue-600 hover:bg-blue-700"
                            >
                              เริ่มงาน
                            </Button>
                          )}
                          {viewingJob.status === 'IN_PROGRESS' && (
                            <Button
                              size="sm"
                              onClick={() => handleStatusUpdate(viewingJob, 'COMPLETED')}
                              disabled={!canCompleteJob(viewingJob)}
                              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300"
                            >
                              ปิดงาน
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-xl">
                    <h3 className="font-semibold text-gray-700 mb-2">รูปภาพงาน</h3>
                    {(!viewingJob.image1 && !viewingJob.image2 && !viewingJob.image3) ? (
                      <p className="text-sm text-gray-500 text-center py-8">ยังไม่มีรูปภาพ</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3">
                        {viewingJob.image1 && (
                          <div className="relative">
                            <Image src={viewingJob.image1} alt="รูปที่ 1" width={200} height={150} className="w-full h-32 object-cover rounded-lg" />
                            <span className="absolute top-2 left-2 bg-white px-2 py-1 text-xs rounded">รูปที่ 1</span>
                          </div>
                        )}
                        {viewingJob.image2 && (
                          <div className="relative">
                            <Image src={viewingJob.image2} alt="รูปที่ 2" width={200} height={150} className="w-full h-32 object-cover rounded-lg" />
                            <span className="absolute top-2 left-2 bg-white px-2 py-1 text-xs rounded">รูปที่ 2</span>
                          </div>
                        )}
                        {viewingJob.image3 && (
                          <div className="relative">
                            <Image src={viewingJob.image3} alt="รูปที่ 3" width={200} height={150} className="w-full h-32 object-cover rounded-lg" />
                            <span className="absolute top-2 left-2 bg-white px-2 py-1 text-xs rounded">รูปที่ 3</span>
                          </div>
                        )}
                        
                        {viewingJob.status === 'IN_PROGRESS' && (!viewingJob.image1 || !viewingJob.image2 || !viewingJob.image3) && (
                          <div className="py-4">
                            <p className="text-sm text-orange-600 mb-3 text-center">ต้องอัปโหลดรูปให้ครบ 3 รูปก่อนปิดงาน</p>
                            
                            {/* อัปโหลดรูปตรงใน modal */}
                            <div className="border-2 border-dashed border-orange-300 rounded-xl p-4">
                              {uploadedImages.length < 3 && (
                                <div className="text-center space-y-3">
                                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                    <div className="flex-1">
                                      <input
                                        type="file"
                                        id="viewModalImageUpload"
                                        multiple
                                        accept="image/*"
                                        onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                                        className="hidden"
                                        disabled={uploading}
                                      />
                                      <label htmlFor="viewModalImageUpload" className={`cursor-pointer inline-flex flex-col items-center space-y-2 w-full p-3 border border-orange-300 rounded-lg transition-colors ${uploading ? 'opacity-50' : 'hover:bg-orange-50 hover:text-orange-600'}`}>
                                        <PhotoIcon className="h-6 w-6 text-orange-400" />
                                        <span className="text-sm font-medium text-orange-700">
                                          {uploading ? 'กำลังอัปโหลด...' : 'เลือกรูป'}
                                        </span>
                                      </label>
                                    </div>
                                    
                                    <div className="flex-1">
                                      <button
                                        type="button"
                                        onClick={() => openCamera('view')}
                                        disabled={uploading}
                                        className={`w-full inline-flex flex-col items-center space-y-2 p-3 border border-orange-300 rounded-lg transition-colors ${uploading ? 'opacity-50' : 'hover:bg-orange-50 hover:text-orange-600'}`}
                                      >
                                        <CameraIcon className="h-6 w-6 text-orange-400" />
                                        <span className="text-sm font-medium text-orange-700">ถ่ายรูป</span>
                                      </button>
                                    </div>
                                  </div>
                                  <span className="text-xs text-orange-600">เลือกรูปจากเครื่อง หรือถ่ายรูปด้วยกล้อง</span>
                                </div>
                              )}
                              
                              {uploadedImages.length > 0 && (
                                <div className="grid grid-cols-3 gap-2 mt-3">
                                  {uploadedImages.map((image, index) => (
                                    <div key={index} className="relative">
                                      <Image src={image} alt={`รูปที่ ${index + 1}`} width={80} height={60} className="w-full h-16 object-cover rounded-lg" />
                                      <button
                                        type="button"
                                        onClick={() => setUploadedImages(prev => prev.filter((_, i) => i !== index))}
                                        className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600"
                                      >
                                        ×
                                      </button>
                                      <span className="absolute bottom-0 left-0 bg-black bg-opacity-60 text-white text-xs px-1 rounded-br">
                                        {index + 1}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            
                            {uploadedImages.length > 0 && (
                              <div className="mt-3 text-center">
                                <Button
                                  size="sm"
                                  onClick={async () => {
                                    try {
                                      if (typeof window === 'undefined') return;
                                      const token = localStorage.getItem('admin_token');
                                      const response = await fetch(`/api/jobs/${viewingJob.id}`, {
                                        method: 'PUT',
                                        headers: {
                                          'Content-Type': 'application/json',
                                          'Authorization': `Bearer ${token}`
                                        },
                                        body: JSON.stringify({
                                          image1: uploadedImages[0] || viewingJob.image1 || null,
                                          image2: uploadedImages[1] || viewingJob.image2 || null,
                                          image3: uploadedImages[2] || viewingJob.image3 || null
                                        })
                                      });

                                      if (response.ok) {
                                        toast.success('บันทึกรูปภาพสำเร็จ');
                                        setUploadedImages([]);
                                        fetchJobs();
                                        setIsViewModalOpen(false);
                                      } else {
                                        toast.error('ไม่สามารถบันทึกรูปภาพได้');
                                      }
                                    } catch (error) {
                                      toast.error('เกิดข้อผิดพลาดในการบันทึก');
                                    }
                                  }}
                                  disabled={uploading || uploadedImages.length === 0}
                                  className="bg-green-600 hover:bg-green-700"
                                >
                                  บันทึกรูปภาพ ({uploadedImages.length})
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Import Excel Modal */}
        {isImportModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
            <div className="bg-white rounded-2xl p-4 sm:p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                  นำเข้าข้อมูลจาก Excel
                </h2>
                <button
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setImportFile(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                  disabled={isImporting}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    เลือกไฟล์ Excel
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center">
                    {importFile ? (
                      <div>
                        <div className="flex items-center justify-center mb-2">
                          <DocumentArrowUpIcon className="h-8 w-8 text-green-600" />
                        </div>
                        <p className="text-sm font-medium text-gray-900">{importFile.name}</p>
                        <p className="text-xs text-gray-500">{(importFile.size / 1024).toFixed(1)} KB</p>
                        <button
                          onClick={() => setImportFile(null)}
                          className="mt-2 text-red-600 hover:text-red-700 text-sm"
                          disabled={isImporting}
                        >
                          ลบไฟล์
                        </button>
                      </div>
                    ) : (
                      <div>
                        <input
                          type="file"
                          id="excelImport"
                          accept=".xlsx,.xls"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) setImportFile(file);
                          }}
                          className="hidden"
                          disabled={isImporting}
                        />
                        <label htmlFor="excelImport" className="cursor-pointer">
                          <DocumentArrowUpIcon className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                          <p className="text-sm font-medium text-gray-700">คลิกเพื่อเลือกไฟล์</p>
                          <p className="text-xs text-gray-500">รองรับ .xlsx, .xls</p>
                        </label>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* เพิ่ม inputs สำหรับ import */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      ประเภทงาน (ไม่บังคับ)
                    </label>
                    <Input
                      type="text"
                      placeholder="ระบุประเภทงาน"
                      value={importFormData.jobType}
                      onChange={(e) => setImportFormData(prev => ({ ...prev, jobType: e.target.value }))}
                      className="w-full"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      ผู้ที่ได้รับมอบหมาย (ไม่บังคับ)
                    </label>
                    <select
                      className="w-full border border-gray-300 rounded-xl px-4 py-2 bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
                      value={importFormData.assigneeId}
                      onChange={(e) => setImportFormData(prev => ({ ...prev, assigneeId: e.target.value }))}
                    >
                      <option value="">ไม่ระบุผู้ที่ได้รับมอบหมาย</option>
                      
                      {/* Group Admins */}
                      {assignees.filter(a => a.type === 'admin').length > 0 && (
                        <optgroup label="ผู้ดูแลระบบ">
                          {assignees
                            .filter(assignee => assignee.type === 'admin')
                            .map(assignee => (
                              <option key={`admin-${assignee.id}`} value={assignee.id}>
                                {assignee.nickname} ({assignee.role})
                              </option>
                            ))
                          }
                        </optgroup>
                      )}
                      
                      {/* Group Employees */}
                      {assignees.filter(a => a.type === 'employee').length > 0 && (
                        <optgroup label="พนักงาน">
                          {assignees
                            .filter(assignee => assignee.type === 'employee')
                            .map(assignee => (
                              <option key={`employee-${assignee.id}`} value={assignee.id}>
                                {assignee.nickname} ({assignee.department?.name || 'ไม่ระบุแผนก'})
                              </option>
                            ))
                          }
                        </optgroup>
                      )}
                    </select>
                  </div>
                </div>
                
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-6">
                <Button 
                  onClick={handleImport}
                  disabled={!importFile || isImporting}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 order-2 sm:order-1"
                >
                  {isImporting ? 'กำลังนำเข้า...' : 'นำเข้าข้อมูล'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsImportModalOpen(false);
                    setImportFile(null);
                    setImportFormData({ jobType: '', assigneeId: '' });
                  }}
                  disabled={isImporting}
                  className="flex-1 order-1 sm:order-2"
                >
                  ยกเลิก
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Add/Edit Job Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
            <div className="bg-white rounded-2xl p-4 sm:p-6 w-full max-w-2xl max-h-[95vh] sm:max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                {editingJob ? 'แก้ไขงาน' : 'เพิ่มงานใหม่'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                <Input
                  label="รหัสงาน"
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                  required
                />
                
                <Input
                  label="ชื่องาน"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  required
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="จำนวน"
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                    required
                  />
                  
                  <Input
                    label="หน่วย"
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                    required
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="ราคาต่อหน่วย (฿)"
                    type="number"
                    step="0.01"
                    value={formData.pricePerUnit}
                    onChange={(e) => setFormData(prev => ({ ...prev, pricePerUnit: e.target.value }))}
                    required
                  />
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      ราคารวม (฿)
                    </label>
                    <div className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-gray-50 text-gray-600">
                      {formData.quantity && formData.pricePerUnit 
                        ? `฿${(parseFloat(formData.quantity) * parseFloat(formData.pricePerUnit)).toLocaleString()}` 
                        : 'ราคารวมจะคำนวณอัตโนมัติ'
                      }
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="เลขที่เอกสาร (ไม่บังคับ)"
                    type="text"
                    value={formData.documentNumber}
                    onChange={(e) => setFormData(prev => ({ ...prev, documentNumber: e.target.value }))}
                    placeholder="เช่น DOC-2024-001"
                  />
                  
                  <Input
                    label="ประเภทงาน (ไม่บังคับ)"
                    type="text"
                    value={formData.jobType}
                    onChange={(e) => setFormData(prev => ({ ...prev, jobType: e.target.value }))}
                    placeholder="เช่น ติดตั้ง, ซ่อมแซม, บำรุงรักษา"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ผู้ที่ได้รับมอบหมาย (ไม่บังคับ)
                  </label>
                  <select
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
                    value={formData.assigneeId}
                    onChange={(e) => setFormData(prev => ({ ...prev, assigneeId: e.target.value }))}
                  >
                    <option value="">ไม่ระบุผู้ที่ได้รับมอบหมาย</option>
                    
                    {/* Group Admins */}
                    {assignees.filter(a => a.type === 'admin').length > 0 && (
                      <optgroup label="ผู้ดูแลระบบ">
                        {assignees
                          .filter(assignee => assignee.type === 'admin')
                          .map(assignee => (
                            <option key={`admin-${assignee.id}`} value={assignee.id}>
                              {assignee.nickname} ({assignee.role})
                            </option>
                          ))
                        }
                      </optgroup>
                    )}
                    
                    {/* Group Employees */}
                    {assignees.filter(a => a.type === 'employee').length > 0 && (
                      <optgroup label="พนักงาน">
                        {assignees
                          .filter(assignee => assignee.type === 'employee')
                          .map(assignee => (
                            <option key={`employee-${assignee.id}`} value={assignee.id}>
                              {assignee.nickname} ({assignee.department?.name || 'ไม่ระบุแผนก'})
                            </option>
                          ))
                        }
                      </optgroup>
                    )}
                  </select>
                </div>

                {editingJob && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        สถานะ
                      </label>
                      <select
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
                        value={formData.status}
                        onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
                      >
                        <option value="PENDING">รอดำเนินการ</option>
                        <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                        <option value="COMPLETED" disabled={uploadedImages.length < 3 && !canCompleteJob(editingJob)}>เสร็จสิ้น</option>
                        <option value="CANCELLED">ยกเลิก</option>
                      </select>
                    </div>

                    {(formData.status === 'IN_PROGRESS' || formData.status === 'COMPLETED') && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-3">
                          รูปภาพงาน ({uploadedImages.length}/3)
                          {formData.status === 'COMPLETED' && uploadedImages.length < 3 && !canCompleteJob(editingJob) && (
                            <span className="text-red-500 ml-2">*จำเป็นต้องมี 3 รูป</span>
                          )}
                        </label>
                        
                        <div className="border-2 border-dashed border-gray-300 rounded-xl p-6">
                          {uploadedImages.length < 3 && (
                            <div className="text-center space-y-4">
                              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                                <div className="flex-1">
                                  <input
                                    type="file"
                                    id="imageUpload"
                                    multiple
                                    accept="image/*"
                                    onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                                    className="hidden"
                                    disabled={uploading}
                                  />
                                  <label htmlFor="imageUpload" className={`cursor-pointer w-full inline-flex flex-col items-center space-y-2 p-4 border border-gray-300 rounded-lg transition-colors ${uploading ? 'opacity-50' : 'hover:bg-gray-50 hover:text-purple-600'}`}>
                                    <PhotoIcon className="h-8 w-8 text-gray-400" />
                                    <span className="text-sm font-medium text-gray-700">
                                      {uploading ? 'กำลังอัปโหลด...' : 'เลือกรูป'}
                                    </span>
                                  </label>
                                </div>
                                
                                <div className="flex-1">
                                  <button
                                    type="button"
                                    onClick={() => openCamera('add')}
                                    disabled={uploading}
                                    className={`w-full inline-flex flex-col items-center space-y-2 p-4 border border-gray-300 rounded-lg transition-colors ${uploading ? 'opacity-50' : 'hover:bg-gray-50 hover:text-purple-600'}`}
                                  >
                                    <CameraIcon className="h-8 w-8 text-gray-400" />
                                    <span className="text-sm font-medium text-gray-700">ถ่ายรูป</span>
                                  </button>
                                </div>
                              </div>
                              <span className="text-xs text-gray-500">เลือกรูปจากเครื่อง หรือถ่ายรูปด้วยกล้อง</span>
                            </div>
                          )}
                          
                          {uploadedImages.length > 0 && (
                            <div className="grid grid-cols-3 gap-4 mt-4">
                              {uploadedImages.map((image, index) => (
                                <div key={index} className="relative">
                                  <Image src={image} alt={`รูปที่ ${index + 1}`} width={100} height={80} className="w-full h-20 object-cover rounded-lg" />
                                  <button
                                    type="button"
                                    onClick={() => setUploadedImages(prev => prev.filter((_, i) => i !== index))}
                                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                                  >
                                    ×
                                  </button>
                                  <span className="absolute bottom-1 left-1 bg-black bg-opacity-60 text-white text-xs px-1 rounded">
                                    {index + 1}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          
                          {/* Show existing images from editingJob if no new uploads */}
                          {uploadedImages.length === 0 && editingJob && (editingJob.image1 || editingJob.image2 || editingJob.image3) && (
                            <div className="grid grid-cols-3 gap-4 mt-4">
                              {editingJob.image1 && (
                                <div className="relative">
                                  <Image src={editingJob.image1} alt="รูปที่ 1" width={100} height={80} className="w-full h-20 object-cover rounded-lg" />
                                  <span className="absolute bottom-1 left-1 bg-black bg-opacity-60 text-white text-xs px-1 rounded">1</span>
                                </div>
                              )}
                              {editingJob.image2 && (
                                <div className="relative">
                                  <Image src={editingJob.image2} alt="รูปที่ 2" width={100} height={80} className="w-full h-20 object-cover rounded-lg" />
                                  <span className="absolute bottom-1 left-1 bg-black bg-opacity-60 text-white text-xs px-1 rounded">2</span>
                                </div>
                              )}
                              {editingJob.image3 && (
                                <div className="relative">
                                  <Image src={editingJob.image3} alt="รูปที่ 3" width={100} height={80} className="w-full h-20 object-cover rounded-lg" />
                                  <span className="absolute bottom-1 left-1 bg-black bg-opacity-60 text-white text-xs px-1 rounded">3</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-4">
                  <Button 
                    type="submit" 
                    className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 order-2 sm:order-1"
                    disabled={uploading}
                  >
                    {uploading ? 'กำลังบันทึก...' : editingJob ? 'บันทึกการแก้ไข' : 'เพิ่มงานใหม่'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsModalOpen(false);
                      resetForm();
                    }}
                    className="flex-1 order-1 sm:order-2"
                    disabled={uploading}
                  >
                    ยกเลิก
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Camera Capture Modal */}
        {isCameraOpen && (
          <CameraCapture
            onCapture={handleCameraCapture}
            onClose={handleCameraClose}
            aspectRatio="4:3"
            imageType="product"
          />
        )}
      </div>
    </ProtectedRoute>
  );
}