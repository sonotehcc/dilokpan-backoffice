"use client";

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { PARTNER_STATUS_LABELS, PARTNER_STATUS_COLORS } from '@/lib/constants';
import { PartnerStatus } from '@prisma/client';

export default function AdminPartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [partner, setPartner] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPartner();
  }, []);

  const fetchPartner = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/partners/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setPartner(data.data);
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  const changeStatus = async (newStatus: PartnerStatus) => {
    if (!confirm(`ต้องการเปลี่ยนสถานะเป็น "${PARTNER_STATUS_LABELS[newStatus]}" หรือไม่?`)) return;

    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/partners/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json();
      if (response.ok) {
        toast.success(data.message);
        fetchPartner();
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาด');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-indigo-500"></div>
      </div>
    );
  }

  if (!partner) return <div className="text-center p-12">ไม่พบข้อมูล</div>;

  return (
    <div className="space-y-6">
      <button onClick={() => router.back()} className="text-indigo-600 hover:text-indigo-700">
        ← กลับ
      </button>

      <h1 className="text-3xl font-bold text-gray-800">{partner.companyName}</h1>

      {/* Partner Info */}
      <div className="bg-white rounded-xl shadow-md p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-500">ชื่อบริษัท</label>
            <div className="font-medium">{partner.companyName}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">ชื่อเซล</label>
            <div className="font-medium">{partner.salesPersonName}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">เบอร์โทร</label>
            <div className="font-medium">{partner.phone}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">สถานะ</label>
            <div>
              <span className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${PARTNER_STATUS_COLORS[partner.status as PartnerStatus]}`}>
                {PARTNER_STATUS_LABELS[partner.status as PartnerStatus]}
              </span>
            </div>
          </div>
        </div>

        {/* Video */}
        {partner.videoUrl && (
          <div>
            <label className="text-sm text-gray-500 block mb-2">วิดีโอแนะนำ</label>
            <div className="aspect-video bg-black rounded-lg overflow-hidden max-w-2xl">
              <video controls src={partner.videoUrl} className="w-full h-full" />
            </div>
          </div>
        )}

        {/* Status Change Buttons */}
        <div className="pt-4 border-t flex gap-2">
          {partner.status === 'PENDING_REVIEW' && (
            <button
              onClick={() => changeStatus('ACTIVE')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              อนุมัติ
            </button>
          )}
          {partner.status === 'ACTIVE' && (
            <button
              onClick={() => changeStatus('SUSPENDED')}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              ระงับ
            </button>
          )}
          {partner.status === 'SUSPENDED' && (
            <button
              onClick={() => changeStatus('ACTIVE')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              เปิดใช้งาน
            </button>
          )}
        </div>
      </div>

      {/* Proposals */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold mb-4">สินค้าที่เสนอ ({partner._count.productProposals})</h2>
        {partner.productProposals.length === 0 ? (
          <p className="text-gray-500">ยังไม่มีสินค้า</p>
        ) : (
          <div className="space-y-2">
            {partner.productProposals.map((p: any) => (
              <div key={p.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-gray-50">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-sm text-gray-500">฿{parseFloat(p.price).toLocaleString()}</div>
                </div>
                <a href={`/admin/proposals/${p.id}`} className="text-indigo-600 hover:text-indigo-700">
                  ดู →
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
