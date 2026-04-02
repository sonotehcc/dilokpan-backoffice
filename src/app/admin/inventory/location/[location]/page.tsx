"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Table from "@/components/Table";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import toast from 'react-hot-toast';

interface LocationInventoryItem {
  barcode: string;
  name: string;
  unit: string;
  totalQuantity: number;
  transactionCount: number;
  lastUpdated: Date;
  lastTransactionDateTime: string | null;
  imageUrl: string | null;
}

export default function LocationInventoryPage() {
  const params = useParams();
  const router = useRouter();
  const location = decodeURIComponent(params.location as string);

  const [items, setItems] = useState<LocationInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  const fetchItems = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();

      const response = await fetch(`/api/inventory/location/${encodeURIComponent(location)}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setItems(result.data);
      } else {
        toast.error('ไม่สามารถโหลดข้อมูลได้');
      }
    } catch (error) {
      console.error('Error fetching items:', error);
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [location]);

  const handleViewDetails = (item: LocationInventoryItem) => {
    router.push(`/admin/inventory/${encodeURIComponent(item.barcode)}?location=${encodeURIComponent(location)}`);
  };

  const headers = [
    { key: 'barcode', label: 'บาร์โค้ด' },
    { key: 'lastTransactionDisplay', label: 'รายการ' },
    { key: 'quantityDisplay', label: 'จำนวน' },
    { key: 'unitDisplay', label: 'หน่วย' },
    { key: 'name', label: 'ชื่อสินค้า' },
    { key: 'shelfLocationDisplay', label: 'ตำแหน่งชั้น' },
    { key: 'notesDisplay', label: 'หมายเหตุ' },
    { key: 'imageDisplay', label: 'รูปภาพ' },
  ];

  const tableData = items.map(item => ({
    ...item,
    barcode: (
      <button
        onClick={() => handleViewDetails(item)}
        className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
      >
        {item.barcode}
      </button>
    ),
    lastTransactionDisplay: item.lastTransactionDateTime || '-',
    quantityDisplay: item.totalQuantity.toLocaleString(),
    unitDisplay: item.unit,
    shelfLocationDisplay: location,
    notesDisplay: '-',
    imageDisplay: item.imageUrl ? (
      <img
        src={item.imageUrl}
        alt="รูปภาพ"
        className="w-12 h-12 object-cover rounded cursor-pointer border border-gray-200 hover:opacity-80 transition-opacity"
        onClick={() => setSelectedImage(item.imageUrl)}
      />
    ) : (
      <span className="text-gray-400">-</span>
    ),
  }));

  return (
    <ProtectedRoute permission="manage_inventory">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => router.push('/admin/inventory')}
          >
            ← กลับ
          </Button>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold">สินค้าในตำแหน่งชั้น: {location}</h1>
          <p className="text-gray-600 mt-2">แสดงรายการสินค้าทั้งหมดในตำแหน่ง {location}</p>
        </div>

        {loading ? (
          <div className="text-center py-8">กำลังโหลด...</div>
        ) : items.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            ไม่พบสินค้าในตำแหน่งนี้
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow mb-4 p-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <p className="text-sm text-gray-600 mb-1">จำนวนรายการสินค้า</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {items.length.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500">รายการ</p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="text-sm text-gray-600 mb-1">จำนวนชิ้นทั้งหมด</p>
                  <p className="text-2xl font-bold text-green-600">
                    {items.reduce((sum, item) => sum + item.totalQuantity, 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500">ชิ้น</p>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                  <p className="text-sm text-gray-600 mb-1">รายการทั้งหมด</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {items.reduce((sum, item) => sum + item.transactionCount, 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500">รายการ</p>
                </div>
              </div>
            </div>

            <Table headers={headers} data={tableData} />
          </>
        )}

        {/* Image Modal */}
        {selectedImage && (
          <div
            className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedImage(null)}
          >
            <div className="relative max-w-2xl max-h-[80vh] flex items-center justify-center">
              <button
                onClick={() => setSelectedImage(null)}
                className="absolute -top-10 right-0 text-white bg-black bg-opacity-50 hover:bg-opacity-75 rounded-full p-2 transition-all z-10"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <img
                src={selectedImage}
                alt="รูปภาพขนาดใหญ่"
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
