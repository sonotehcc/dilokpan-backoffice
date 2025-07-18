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
  createdAt: string;
  updatedAt: string;
}

export default function SimpleProducts() {
  const [products, setProducts] = useState<SimpleProduct[]>([]);
  const [loading, setLoading] = useState(true);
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
        setTotalItems(result.total);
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

  // Handle import
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      const token = getAuthToken();

      if (!token) {
        toast.error("กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/simple-products/import", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await response.json();

      if (response.ok) {
        toast.success(
          `Import สำเร็จ: เพิ่มใหม่ ${result.created} รายการ, อัปเดต ${result.updated} รายการ, ข้าม ${result.skipped} รายการ`
        );
        fetchProducts();
      } else {
        throw new Error(result.error || "Import failed");
      }
    } catch (error) {
      console.error("Import error:", error);
      toast.error("ไม่สามารถ Import ข้อมูลได้");
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // Prepare table data
  const tableData = products.map((product) => ({
    code: product.code,
    name: product.name,
    unit: product.unit,
    createdAt: new Date(product.createdAt).toLocaleDateString('th-TH'),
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
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-6 rounded-lg shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-3xl font-bold">จัดการข้อมูลสินค้า</h1>
              <p className="mt-2 opacity-90">
                ระบบค้นหาสินค้าแบบง่าย ({totalItems} รายการ)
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
                  disabled={loading}
                />
                <Button
                  className="bg-green-100 text-green-700 hover:bg-green-200 font-semibold px-4 py-2 rounded-lg shadow-md transition-colors duration-200 flex items-center gap-2"
                  disabled={loading}
                >
                  <span>📤</span>
                  Import Excel
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <Input
                placeholder="ค้นหาด้วยรหัสซื้อขายหรือชื่อสินค้า..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full"
              />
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
              { key: "code", label: "รหัสซื้อขาย" },
              { key: "name", label: "ชื่อสินค้า" },
              { key: "unit", label: "หน่วย" },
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