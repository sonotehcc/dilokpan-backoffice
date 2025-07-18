"use client";

import { useState, useEffect, useCallback } from "react";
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
  createdAt: string;
  updatedAt: string;
}

interface ImportProgress {
  isImporting: boolean;
  message: string;
  progress?: number;
}

export default function SimpleProducts() {
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [importProgress, setImportProgress] = useState<ImportProgress>({
    isImporting: false,
    message: '',
  });
  
  const itemsPerPage = 20;

  // Get token from localStorage
  const getAuthToken = useCallback(() => {
    return localStorage.getItem('admin_token');
  }, []);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      
      if (!token) {
        toast.error('กรุณาเข้าสู่ระบบใหม่');
        return;
      }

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
        if (result.success) {
          setProducts(result.data);
          setTotalItems(result.pagination.total);
        } else {
          throw new Error(result.error || 'Failed to fetch products');
        }
      } else {
        throw new Error('Failed to fetch products');
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchTerm, getAuthToken]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Handle import with enhanced progress tracking
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      toast.error("กรุณาเลือกไฟล์ Excel (.xlsx, .xls)");
      event.target.value = "";
      return;
    }

    // Check file size (100MB limit)
    if (file.size > 100 * 1024 * 1024) {
      toast.error("ไฟล์ใหญ่เกินไป (ไม่เกิน 100MB)");
      event.target.value = "";
      return;
    }

    try {
      setImportProgress({ 
        isImporting: true, 
        message: 'กำลังอ่านไฟล์...', 
        progress: 10 
      });

      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      const formData = new FormData();
      formData.append("file", file);

      setImportProgress({ 
        isImporting: true, 
        message: 'กำลังอัปโหลดและประมวลผลข้อมูล...', 
        progress: 30 
      });

      const response = await fetch("/api/simple-products/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setImportProgress({ 
          isImporting: true, 
          message: 'เสร็จสิ้น! กำลังโหลดข้อมูลใหม่...', 
          progress: 90 
        });

        toast.success(
          `🎉 Import สำเร็จ!\n` +
          `✅ เพิ่มใหม่: ${result.created.toLocaleString()} รายการ\n` +
          `🔄 อัปเดต: ${result.updated.toLocaleString()} รายการ\n` +
          `⚠️ ข้าม: ${result.skipped.toLocaleString()} รายการ\n` +
          `📊 รวม: ${result.totalProcessed.toLocaleString()} รายการ`,
          { 
            duration: 8000,
            style: {
              minWidth: '400px',
            }
          }
        );

        // Show summary if there are errors
        if (result.errors && result.errors.length > 0) {
          console.warn('Import errors:', result.errors);
          toast.error(
            `มีข้อผิดพลาดบางส่วน: ${result.errors.length} รายการ\nดูรายละเอียดใน Console`,
            { duration: 5000 }
          );
        }

        // Refresh products list
        setCurrentPage(1);
        await fetchProducts();
      } else {
        throw new Error(result.error || result.details || "Import failed");
      }
    } catch (error) {
      console.error("Import error:", error);
      toast.error(
        "ไม่สามารถ Import ข้อมูลได้: " + 
        (error instanceof Error ? error.message : 'Unknown error'),
        { duration: 5000 }
      );
    } finally {
      setImportProgress({ isImporting: false, message: '' });
      event.target.value = "";
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  // Prepare table data
  const tableData = products.map((product) => ({
    code: product.code,
    name: product.name,
    unit: product.unit,
    createdAt: new Date(product.createdAt).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    updatedAt: new Date(product.updatedAt).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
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

  return (
    <ProtectedRoute permission="manage_products">
      <div className="space-y-6">
        {/* Import Progress Modal */}
        {importProgress.isImporting && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
              <div className="text-center">
                <div className="relative mb-6">
                  <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-purple-500 mx-auto"></div>
                  {importProgress.progress && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-sm font-semibold text-purple-600">
                        {importProgress.progress}%
                      </span>
                    </div>
                  )}
                </div>
                
                <h3 className="text-xl font-bold text-gray-800 mb-3">
                  🚀 กำลัง Import ข้อมูล
                </h3>
                
                <p className="text-gray-600 mb-6">{importProgress.message}</p>
                
                {importProgress.progress && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                    <div 
                      className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${importProgress.progress}%` }}
                    ></div>
                  </div>
                )}
                
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-blue-800 text-sm font-medium">
                    💡 กรุณารอสักครู่ อย่าปิดหน้าต่างนี้
                  </p>
                  <p className="text-blue-600 text-xs mt-1">
                    ระบบกำลังประมวลผลข้อมูลทีละ 1,000 รายการ
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-6 rounded-lg shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-3xl font-bold">📦 จัดการข้อมูลสินค้า</h1>
              <p className="mt-2 opacity-90 text-lg">
                ระบบค้นหาสินค้าแบบง่าย ({totalItems.toLocaleString()} รายการ)
              </p>
            </div>
            <div className="flex gap-3">
              {/* Import Button */}
              <div className="relative">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImport}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  disabled={loading || importProgress.isImporting}
                />
                <Button
                  className={`font-semibold px-6 py-3 rounded-lg shadow-md transition-colors duration-200 flex items-center gap-2 ${
                    importProgress.isImporting 
                      ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                  disabled={loading || importProgress.isImporting}
                >
                  <span className="text-lg">📤</span>
                  {importProgress.isImporting ? 'กำลัง Import...' : 'Import Excel'}
                </Button>
              </div>
            </div>
          </div>
          
          {/* Import Instructions */}
          <div className="mt-6  bg-opacity-20 rounded-lg p-4">
            <h4 className="font-semibold mb-3 flex items-center gap-2">
              <span>📋</span>
              คำแนะนำการ Import:
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm opacity-90">
              <div className="space-y-1">
                <p>• ไฟล์ Excel ต้องมี 3 คอลัมน์: รหัสซื้อขาย, ชื่อ, หน่วย</p>
                <p>• รองรับไฟล์ขนาดไม่เกิน 100MB</p>
              </div>
              <div className="space-y-1">
                <p>• รองรับข้อมูลไม่เกิน 1,000,000 รายการ</p>
                <p>• ระบบจะประมวลผลทีละ 1,000 รายการ</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-400">🔍</span>
              </div>
              <Input
                placeholder="ค้นหาด้วยรหัสซื้อขายหรือชื่อสินค้า..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full pl-10"
              />
            </div>
            {searchTerm && (
              <Button
                onClick={() => handleSearch("")}
                className="bg-gray-100 text-gray-600 hover:bg-gray-200 px-4 py-2 rounded-lg"
              >
                ล้างการค้นหา
              </Button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <span>📊</span>
              รายการสินค้า ({totalItems.toLocaleString()} รายการ)
              {searchTerm && (
                <span className="text-sm font-normal text-gray-600 ml-2">
                  - ผลการค้นหา: "{searchTerm}"
                </span>
              )}
            </h3>
          </div>

          <Table
            headers={[
              { key: "code", label: "รหัสซื้อขาย" },
              { key: "name", label: "ชื่อสินค้า" },
              { key: "unit", label: "หน่วย" },
              { key: "updatedAt", label: "อัปเดตล่าสุด", hideOnMobile: true },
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