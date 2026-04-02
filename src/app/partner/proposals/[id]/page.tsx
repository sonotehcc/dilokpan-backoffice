"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import StatusBadge from '@/components/partner/StatusBadge';
import StatusTimeline from '@/components/partner/StatusTimeline';
import { PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

export default function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [proposal, setProposal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [resolvedId, setResolvedId] = useState<string>('');

  useEffect(() => {
    params.then(({ id }) => {
      setResolvedId(id);
      fetchProposal(id);
    });
  }, []);

  const fetchProposal = async (id: string) => {
    try {
      const token = localStorage.getItem('partner_token');
      const response = await fetch(`/api/partner/proposals/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setProposal(data.data);
      } else {
        toast.error('ไม่พบข้อมูลสินค้า');
        router.push('/partner/proposals');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      toast.error('เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('คุณต้องการลบสินค้านี้หรือไม่?')) return;

    try {
      const token = localStorage.getItem('partner_token');
      const response = await fetch(`/api/partner/proposals/${resolvedId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        toast.success('ลบสินค้าสำเร็จ');
        router.push('/partner/proposals');
      } else {
        const data = await response.json();
        toast.error(data.message || 'ไม่สามารถลบได้');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาด');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-teal-500"></div>
      </div>
    );
  }

  if (!proposal) return null;

  const canEdit = proposal.status === 'UNDER_REVIEW' || proposal.status === 'INFO_REQUESTED';
  const canDelete = proposal.status === 'UNDER_REVIEW';
  const images = Array.isArray(proposal.imageUrls) ? proposal.imageUrls : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => router.back()} className="text-teal-600 hover:text-teal-700 mb-2">
            ← กลับ
          </button>
          <h1 className="text-3xl font-bold text-gray-800">{proposal.name}</h1>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Link
              href={`/partner/proposals/${resolvedId}/edit`}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <PencilIcon className="w-5 h-5" />
              แก้ไข
            </Link>
          )}
          {canDelete && (
            <button
              onClick={handleDelete}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              <TrashIcon className="w-5 h-5" />
              ลบ
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Images */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            {images.length > 0 && (
              <>
                <div className="aspect-square bg-gray-100">
                  <img
                    src={images[selectedImage]}
                    alt={proposal.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                {images.length > 1 && (
                  <div className="p-4 flex gap-2 overflow-x-auto">
                    {images.map((img: string, idx: number) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedImage(idx)}
                        className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 ${
                          selectedImage === idx ? 'border-teal-500' : 'border-gray-300'
                        }`}
                      >
                        <img src={img} alt={`${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="mb-4">
              <StatusBadge status={proposal.status} size="lg" />
            </div>

            <div className="space-y-3 text-sm">
              {proposal.barcode && (
                <div>
                  <span className="text-gray-500">บาร์โค้ด:</span>
                  <span className="ml-2 font-medium">{proposal.barcode}</span>
                </div>
              )}
              <div>
                <span className="text-gray-500">หน่วย:</span>
                <span className="ml-2 font-medium">{proposal.unit}</span>
              </div>
              <div>
                <span className="text-gray-500">ราคา:</span>
                <span className="ml-2 text-2xl font-bold text-teal-600">
                  ฿{parseFloat(proposal.price).toLocaleString()}
                </span>
              </div>
              {proposal.promotion && (
                <div>
                  <span className="text-gray-500">โปรโมชั่น:</span>
                  <span className="ml-2 font-medium">{proposal.promotion}</span>
                </div>
              )}
              <div>
                <span className="text-gray-500">จำนวนต่อลัง:</span>
                <span className="ml-2 font-medium">{proposal.quantityPerBox}</span>
              </div>
              <div>
                <span className="text-gray-500">ขั้นต่ำในการสั่ง:</span>
                <span className="ml-2 font-medium">{proposal.minOrderQuantity}</span>
              </div>
            </div>
          </div>

          {proposal.status === 'INFO_REQUESTED' && (
            <div className="bg-blue-50 border-2 border-blue-300 rounded-xl p-4">
              <div className="font-semibold text-blue-800 mb-2">⚠️ ข้อความจากเจ้าหน้าที่</div>
              <div className="text-sm text-blue-700">
                {proposal.statusHistory[0]?.comment || 'กรุณาตรวจสอบและแก้ไขข้อมูล'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status History */}
      <div className="bg-white rounded-xl shadow-lg p-6">
        <StatusTimeline
          history={proposal.statusHistory || []}
          currentStatus={proposal.status}
        />
      </div>
    </div>
  );
}
