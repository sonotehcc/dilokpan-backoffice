"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Button from "@/components/Button";
import ProtectedRoute from "@/components/ProtectedRoute";
import toast from 'react-hot-toast';

interface TransactionDetail {
  id: number;
  barcode: string;
  name: string;
  quantity: number;
  unit: string;
  shelfLocation: string | null;
  imageUrl: string | null;
  action: string;
  fromLocation: string | null;
  toLocation: string | null;
  notes: string | null;
  transactionDateTime: string | null;
  createdAt: string;
  updatedAt: string;
  admin: {
    name: string;
    username: string;
  } | null;
}

interface DetailSummary {
  totalIn: number;
  totalOut: number;
  currentBalance: number;
  transactionCount: number;
}

interface DetailData {
  barcode: string;
  name: string;
  unit: string;
  shelfLocation: string | null;
  summary: DetailSummary;
  transactions: TransactionDetail[];
}

export default function InventoryDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const barcode = params.barcode as string;
  const shelfLocation = searchParams.get('location');

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DetailData | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const getAuthToken = () => {
    return localStorage.getItem('admin_token');
  };

  const fetchDetails = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();
      const queryParams = new URLSearchParams({
        barcode: decodeURIComponent(barcode),
        shelfLocation: shelfLocation || "",
      });

      const response = await fetch(`/api/inventory/details?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        setData(result.data);
      } else {
        toast.error('ไม่สามารถโหลดรายละเอียดได้');
        router.push('/admin/inventory');
      }
    } catch (error) {
      console.error('Error fetching details:', error);
      toast.error('เกิดข้อผิดพลาดในการโหลดรายละเอียด');
      router.push('/admin/inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [barcode, shelfLocation]);

  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      IN: 'รับเข้า',
      OUT: 'เบิกออก',
      MOVE: 'ย้าย',
    };
    return labels[action] || action;
  };

  const getActionPrefix = (action: string) => {
    const prefix: Record<string, string> = {
      IN: 'IN',
      OUT: 'OUT',
      MOVE: 'MOVE',
    };
    return prefix[action] || action;
  };

  if (loading) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-8">กำลังโหลด...</div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!data) {
    return (
      <ProtectedRoute permission="manage_products">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-8 text-gray-500">ไม่พบข้อมูล</div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute permission="manage_products">
      <div className="container mx-auto px-4 py-4 md:py-8">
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

        <div className="mb-4 md:mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">รายละเอียดสินค้า</h1>
          <p className="text-gray-600 mt-2 text-base md:text-lg break-words">
            {data.name} ({data.barcode})
          </p>
          <p className="text-sm md:text-base text-gray-500">
            ตำแหน่ง: {data.shelfLocation || 'ไม่ระบุ'}
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
          <div className="bg-green-50 p-4 md:p-6 rounded-lg border border-green-200">
            <p className="text-xs md:text-sm text-gray-600 mb-1">รับเข้าทั้งหมด</p>
            <p className="text-xl md:text-3xl font-bold text-green-600">
              {data.summary.totalIn.toLocaleString()}
            </p>
            <p className="text-xs md:text-sm text-gray-600">{data.unit}</p>
          </div>
          <div className="bg-red-50 p-4 md:p-6 rounded-lg border border-red-200">
            <p className="text-xs md:text-sm text-gray-600 mb-1">เบิกออกทั้งหมด</p>
            <p className="text-xl md:text-3xl font-bold text-red-600">
              {data.summary.totalOut.toLocaleString()}
            </p>
            <p className="text-xs md:text-sm text-gray-600">{data.unit}</p>
          </div>
          <div className="bg-blue-50 p-4 md:p-6 rounded-lg border border-blue-200">
            <p className="text-xs md:text-sm text-gray-600 mb-1">คงเหลือ</p>
            <p className="text-xl md:text-3xl font-bold text-blue-600">
              {data.summary.currentBalance.toLocaleString()}
            </p>
            <p className="text-xs md:text-sm text-gray-600">{data.unit}</p>
          </div>
          <div className="bg-gray-50 p-4 md:p-6 rounded-lg border border-gray-200">
            <p className="text-xs md:text-sm text-gray-600 mb-1">จำนวนรายการ</p>
            <p className="text-xl md:text-3xl font-bold text-gray-600">
              {data.summary.transactionCount}
            </p>
          </div>
        </div>

        {/* Transaction History */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-4 md:px-6 py-3 md:py-4 border-b border-gray-200">
            <h2 className="text-lg md:text-xl font-bold">ประวัติการทำรายการ</h2>
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block">
            <table className="w-full table-fixed divide-y divide-gray-200">
              <colgroup>
                <col className="w-[10%]" />
                <col className="w-[12%]" />
                <col className="w-[8%]" />
                <col className="w-[6%]" />
                <col className="w-[18%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">บาร์โค้ด</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">รายการ</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">จำนวน</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">หน่วย</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ชื่อสินค้า</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ตำแหน่งชั้น</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">หมายเหตุ</th>
                  <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">รูปภาพ</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50">
                    <td className="px-3 py-3 text-sm text-gray-900 break-words">
                      {tx.barcode}
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-900 break-words">
                      {tx.transactionDateTime || '-'}
                    </td>
                    <td className="px-3 py-3 text-sm font-medium">
                      <span className={parseFloat(tx.quantity.toString()) < 0 ? 'text-red-600' : 'text-green-600'}>
                        {parseFloat(tx.quantity.toString()) < 0 ? '' : '+'}{parseFloat(tx.quantity.toString()).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-900">
                      {tx.unit}
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-900 break-words">
                      {tx.name}
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-900 break-words">
                      {tx.action === 'MOVE'
                        ? `${tx.fromLocation || '-'} → ${tx.toLocation || '-'}`
                        : tx.shelfLocation || '-'}
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 break-words">
                      {tx.notes || '-'}
                    </td>
                    <td className="px-3 py-3 text-sm">
                      {tx.imageUrl ? (
                        <img
                          src={tx.imageUrl}
                          alt="รูปภาพ"
                          className="w-12 h-12 object-cover rounded cursor-pointer border border-gray-200 hover:opacity-80 transition-opacity"
                          onClick={() => setSelectedImage(tx.imageUrl)}
                        />
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-gray-200">
            {data.transactions.map((tx) => (
              <div key={tx.id} className="p-4 hover:bg-gray-50">
                {/* Barcode and Transaction ID */}
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      {tx.barcode}
                    </p>
                    <p className="text-xs font-mono text-gray-600 mb-1">
                      {getActionPrefix(tx.action)}{tx.id}
                    </p>
                    <p className="text-xs text-gray-500">
                      {tx.transactionDateTime || '-'}
                    </p>
                  </div>
                  <div className="text-right ml-2">
                    <span className={`text-2xl font-bold ${parseFloat(tx.quantity.toString()) < 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {parseFloat(tx.quantity.toString()) < 0 ? '' : '+'}{parseFloat(tx.quantity.toString()).toLocaleString()}
                    </span>
                    <p className="text-xs text-gray-600">{tx.unit}</p>
                  </div>
                </div>

                {/* Product Name */}
                <div className="mb-2">
                  <p className="text-sm text-gray-900 break-words">
                    {tx.name}
                  </p>
                </div>

                {/* Location */}
                <div className="mb-2">
                  <span className="text-xs text-gray-500">ตำแหน่ง: </span>
                  <span className="text-sm text-gray-900">
                    {tx.action === 'MOVE'
                      ? `${tx.fromLocation || '-'} → ${tx.toLocation || '-'}`
                      : tx.shelfLocation || '-'}
                  </span>
                </div>

                {/* Notes */}
                {tx.notes && (
                  <div className="mb-2">
                    <span className="text-xs text-gray-500">หมายเหตุ: </span>
                    <span className="text-sm text-gray-700">{tx.notes}</span>
                  </div>
                )}

                {/* Image */}
                {tx.imageUrl && (
                  <div className="mt-3">
                    <img
                      src={tx.imageUrl}
                      alt="รูปภาพ"
                      className="w-full max-w-xs h-48 object-cover rounded border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => setSelectedImage(tx.imageUrl)}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Empty State */}
          {data.transactions.length === 0 && (
            <div className="p-8 text-center text-gray-500">
              ไม่มีรายการ
            </div>
          )}
        </div>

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
