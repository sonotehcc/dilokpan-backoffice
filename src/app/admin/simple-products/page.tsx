"use client";

import { useState, useEffect } from "react";
import Table from "@/components/Table";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import toast from 'react-hot-toast';

interface SimpleProduct {
  id: number;
  code: string;
  name: string;
  unit: string;
  price: number | null;
  memberPrice: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function SimpleProducts() {
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string>("");
  const [importPercent, setImportPercent] = useState(0);
  const [sessionId, setSessionId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 20;

  // Get token from localStorage
  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const queryParams = new URLSearchParams({
        search: searchTerm,
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });

      const response = await fetch(`/api/simple-products?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setProducts(result.data);
        setTotalItems(result.pagination.total);
      } else {
        toast.error('ไม่สามารถโหลดข้อมูลได้');
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [currentPage, searchTerm]);

  // Progress tracking with Server-Sent Events
  const trackProgress = (sessionId: string) => {
    const token = getAuthToken();
    console.log('Starting progress tracking for session:', sessionId);
    
    const eventSource = new EventSource(
      `/api/simple-products/import-progress?sessionId=${sessionId}&token=${encodeURIComponent(token || '')}`
    );

    eventSource.onopen = () => {
      console.log('SSE connection opened');
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('Progress update:', data);
        setImportPercent(data.progress);
        setImportProgress(data.message);
        
        if (data.completed) {
          console.log('Import completed:', data);
          eventSource.close();
          setImporting(false);
          
          if (data.result?.error) {
            toast.error(data.result.error);
          } else if (data.result?.success) {
            const result = data.result;
            const message = `Import สำเร็จ! ประมวลผลทั้งหมด ${result.totalProcessed} รายการ\n` +
                           `• เพิ่มใหม่: ${result.created} รายการ\n` +
                           `• อัปเดต: ${result.updated} รายการ\n` +
                           `• ข้าม: ${result.skipped} รายการ`;
            
            toast.success(message, { duration: 6000 });
            
            if (result.errors && result.errors.length > 0) {
              console.warn("Import errors:", result.errors);
              toast.error(`พบข้อผิดพลาด ${result.errors.length} รายการ ตรวจสอบ Console สำหรับรายละเอียด`);
            }
            
            fetchProducts(); // รีเฟรชข้อมูล
          }
        }
      } catch (error) {
        console.error('Error parsing SSE data:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE error:', error);
      eventSource.close();
      setImporting(false);
      toast.error('เกิดข้อผิดพลาดในการติดตามความคืบหน้า');
    };
  };

  // Handle import
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // ตรวจสอบขนาดไฟล์
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > 50) {
      toast.error("ไฟล์ใหญ่เกินไป กรุณาใช้ไฟล์ที่มีขนาดไม่เกิน 50MB");
      event.target.value = "";
      return;
    }

    // แสดงคำเตือนสำหรับไฟล์ใหญ่
    if (fileSizeMB > 10) {
      const confirmed = window.confirm(
        `ไฟล์มีขนาด ${fileSizeMB.toFixed(1)} MB อาจใช้เวลาในการประมวลผลนานกว่าปกติ\nต้องการดำเนินการต่อหรือไม่?`
      );
      if (!confirmed) {
        event.target.value = "";
        return;
      }
    }

    try {
      setImporting(true);
      setImportProgress("กำลังเตรียมข้อมูล...");
      setImportPercent(0);
      
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      // Generate session ID
      const newSessionId = `import-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
      setSessionId(newSessionId);

      // Start tracking progress
      trackProgress(newSessionId);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("sessionId", newSessionId);

      const response = await fetch("/api/simple-products/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Import failed");
      }
    } catch (error) {
      console.error("Import error:", error);
      toast.error("ไม่สามารถ Import ข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      setImporting(false);
      setImportProgress("");
      setImportPercent(0);
    } finally {
      event.target.value = "";
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Format price helper
  const formatPrice = (price: number | null) => {
    if (price === null || price === undefined) return '-';
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(price);
  };

  // Prepare table data
  const tableData = products.map((product) => ({
    code: product.code,
    name: product.name,
    unit: product.unit,
    price: formatPrice(product.price),
    memberPrice: formatPrice(product.memberPrice),
    status: product.isActive ? '✅ ใช้งาน' : '❌ ปิดใช้งาน',
    createdAt: new Date(product.createdAt).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }),
    originalData: product,
  }));

  if (loading && products.length === 0) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="flex justify-center items-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto mb-4"></div>
            <div className="text-gray-600 text-lg font-medium">กำลังโหลดข้อมูล...</div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  // Import Progress Modal
  if (importing) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 max-w-md w-mx-4">
            <div className="text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-green-500 mx-auto mb-4"></div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">กำลัง Import ข้อมูล</h3>
              <p className="text-gray-600 mb-4">{importProgress}</p>
              
              {/* Real-time Progress Bar */}
              <div className="bg-gray-200 rounded-full h-3 mb-2">
                <div 
                  className="bg-gradient-to-r from-green-500 to-green-600 h-3 rounded-full transition-all duration-500 ease-out"
                  style={{width: `${importPercent}%`}}
                ></div>
              </div>
              <p className="text-sm font-medium text-gray-700 mb-4">{importPercent}% เสร็จสิ้น</p>
              
              <p className="text-sm text-gray-500">
                กรุณารอสักครู่... อย่าปิดหน้าต่างนี้
              </p>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_products">
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-6 rounded-lg shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-3xl font-bold">จัดการข้อมูลสินค้า</h1>
              <p className="mt-2 opacity-90">
                ระบบค้นหาสินค้าแบบง่าย ({totalItems} รายการ)
              </p>
              <div className="mt-2 text-sm opacity-80">
                💡 รองรับการ Import ไฟล์ Excel ขนาดใหญ่ สูงสุด 200,000+ รายการ
              </div>
            </div>
            <div className="flex gap-3">
              {/* Import Button */}
              <div className="relative">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImport}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={loading || importing}
                  title="รองรับไฟล์ .xlsx, .xls ขนาดสูงสุด 50MB"
                />
                <Button
                  className={`font-semibold px-4 py-2 rounded-lg shadow-md transition-colors duration-200 flex items-center gap-2 ${
                    importing 
                      ? 'bg-gray-100 text-gray-500 cursor-not-allowed' 
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                  disabled={loading || importing}
                >
                  <span>{importing ? '⏳' : '📤'}</span>
                  {importing ? 'กำลัง Import...' : 'Import Excel'}
                </Button>
              </div>
            </div>
          </div>
          
          {/* Import Instructions */}
          <div className="mt-4 p-4 bg-opacity-10 rounded-lg">
            <h4 className="font-semibold mb-2">📋 รูปแบบไฟล์ Excel ที่ต้องมี:</h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-sm">
              <div>
                <strong>บาร์โค้ด</strong>
                <br />
                <span className="opacity-80">รหัสประจำสินค้า (ห้ามว่าง)</span>
              </div>
              <div>
                <strong>ชื่อ</strong>
                <br />
                <span className="opacity-80">ชื่อสินค้า (ห้ามว่าง)</span>
              </div>
              <div>
                <strong>หน่วย</strong>
                <br />
                <span className="opacity-80">หน่วยนับ เช่น ชิ้น, กิโลกรัม (ห้ามว่าง)</span>
              </div>
              <div>
                <strong>ราคาปกติ</strong>
                <br />
                <span className="opacity-80">ราคาปกติ (ทศนิยม 2 ตำแหน่ง)</span>
              </div>
              <div>
                <strong>ราคาสมาชิก</strong>
                <br />
                <span className="opacity-80">ราคาสำหรับสมาชิก (ทศนิยม 2 ตำแหน่ง)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <div className="relative">
                <Input
                  placeholder="ค้นหาด้วยบาร์โค้ด, ชื่อสินค้า, หรือหน่วย..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-10"
                />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>📦</span>
              รายการสินค้า ({totalItems} รายการ)
            </h3>
          </div>

          <Table
            headers={[
              { key: "code", label: "บาร์โค้ด" },
              { key: "name", label: "ชื่อสินค้า" },
              { key: "unit", label: "หน่วย" },
              { key: "price", label: "ราคาปกติ", hideOnMobile: true },
              { key: "memberPrice", label: "ราคาสมาชิก", hideOnMobile: true },
              { key: "status", label: "สถานะ", hideOnMobile: true },
              { key: "createdAt", label: "วันที่เพิ่ม", hideOnMobile: true },
            ]}
            data={tableData}
            itemsPerPage={itemsPerPage}
            totalItems={totalItems}
            currentPage={currentPage}
            onPageChange={handlePageChange}
            mobileCard={true}
          />
        </div>
      </div>
    </ProtectedRoute>
  );
}