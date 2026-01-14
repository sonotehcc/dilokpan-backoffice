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
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => router.push('/admin/inventory')}
          >
            ← กลับ
          </Button>
        </div>

        <div className="mb-6">
          <h1 className="text-3xl font-bold">รายละเอียดสินค้า</h1>
          <p className="text-gray-600 mt-2 text-lg">
            {data.name} ({data.barcode})
          </p>
          <p className="text-gray-500">
            ตำแหน่ง: {data.shelfLocation || 'ไม่ระบุ'}
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-green-50 p-6 rounded-lg border border-green-200">
            <p className="text-sm text-gray-600 mb-1">รับเข้าทั้งหมด</p>
            <p className="text-3xl font-bold text-green-600">
              {data.summary.totalIn.toLocaleString()} {data.unit}
            </p>
          </div>
          <div className="bg-red-50 p-6 rounded-lg border border-red-200">
            <p className="text-sm text-gray-600 mb-1">เบิกออกทั้งหมด</p>
            <p className="text-3xl font-bold text-red-600">
              {data.summary.totalOut.toLocaleString()} {data.unit}
            </p>
          </div>
          <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
            <p className="text-sm text-gray-600 mb-1">คงเหลือ</p>
            <p className="text-3xl font-bold text-blue-600">
              {data.summary.currentBalance.toLocaleString()} {data.unit}
            </p>
          </div>
          <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
            <p className="text-sm text-gray-600 mb-1">จำนวนรายการ</p>
            <p className="text-3xl font-bold text-gray-600">
              {data.summary.transactionCount}
            </p>
          </div>
        </div>

        {/* Transaction History */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold">ประวัติการทำรายการ</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">บาร์โค้ด</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Transaction DateTime</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">จำนวน</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">หน่วย</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ชื่อสินค้า</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ตำแหน่งชั้น</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">หมายเหตุ</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">รูปภาพ</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {tx.barcode}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {tx.transactionDateTime || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <span className={parseFloat(tx.quantity.toString()) < 0 ? 'text-red-600' : 'text-green-600'}>
                        {parseFloat(tx.quantity.toString()).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {tx.unit}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {tx.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {tx.action === 'MOVE'
                        ? `${tx.fromLocation || '-'} → ${tx.toLocation || '-'}`
                        : tx.shelfLocation || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {tx.notes || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {tx.imageUrl ? (
                        <div className="group relative inline-block">
                          <img
                            src={tx.imageUrl}
                            alt="รูปภาพ"
                            className="w-16 h-16 object-cover rounded cursor-pointer border border-gray-200"
                          />
                          <div className="pointer-events-none absolute left-full top-0 ml-2 z-50 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <img
                              src={tx.imageUrl}
                              alt="รูปภาพ"
                              className="w-96 h-96 object-contain rounded-lg shadow-2xl border-4 border-white bg-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
