"use client";

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { PROPOSAL_STATUS_LABELS, PROPOSAL_STATUS_COLORS } from '@/lib/constants';
import { ProposalStatus } from '@prisma/client';
import StatusTimeline from '@/components/partner/StatusTimeline';

export default function AdminProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [proposal, setProposal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<ProposalStatus | ''>('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const allStatuses: ProposalStatus[] = [
    'UNDER_REVIEW',
    'INFO_REQUESTED',
    'APPROVED',
    'REJECTED',
    'PO_ISSUED',
    'ON_TRIAL',
    'TRIAL_PASSED',
  ];

  useEffect(() => {
    fetchProposal();
  }, []);

  const fetchProposal = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/proposals/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setProposal(data.data);
        setSelectedStatus(data.data.status);
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async () => {
    if (!selectedStatus) {
      toast.error('กรุณาเลือกสถานะ');
      return;
    }

    if (selectedStatus === proposal.status && !comment) {
      toast.error('กรุณาเปลี่ยนสถานะหรือเพิ่มความคิดเห็น');
      return;
    }

    // Confirmation for REJECTED
    if (selectedStatus === 'REJECTED' && proposal.status !== 'REJECTED') {
      if (!confirm('ต้องการปฏิเสธสินค้านี้หรือไม่? การกระทำนี้จะแจ้งให้คู่ค้าทราบ')) {
        return;
      }
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/proposals/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: selectedStatus, comment }),
      });

      const data = await response.json();
      if (response.ok) {
        toast.success(data.message || 'เปลี่ยนสถานะสำเร็จ');
        setComment('');
        fetchProposal(); // Refresh data
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
      }
    } catch (error) {
      toast.error('เกิดข้อผิดพลาด');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center p-12">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-indigo-500"></div>
      </div>
    );
  }

  if (!proposal) return <div className="text-center p-12">ไม่พบข้อมูล</div>;

  const imageUrls = Array.isArray(proposal.imageUrls) ? proposal.imageUrls : [];

  return (
    <div className="space-y-6">
      <button onClick={() => router.back()} className="text-indigo-600 hover:text-indigo-700">
        ← กลับ
      </button>

      <h1 className="text-3xl font-bold text-gray-800">{proposal.name}</h1>

      {/* Partner Info Card */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-6 border border-indigo-100">
        <h2 className="text-lg font-bold text-gray-800 mb-3">ข้อมูลบริษัทคู่ค้า</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-500">ชื่อบริษัท</label>
            <div className="font-medium">{proposal.partner.companyName}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">ชื่อเซล</label>
            <div className="font-medium">{proposal.partner.salesPersonName}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">เบอร์โทร</label>
            <div className="font-medium">{proposal.partner.phone}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">สถานะบริษัท</label>
            <div>
              <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                {proposal.partner.status}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Product Images */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold mb-4">รูปภาพสินค้า</h2>
        {imageUrls.length === 0 ? (
          <p className="text-gray-500">ไม่มีรูปภาพ</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {imageUrls.map((url: string, index: number) => (
              <div key={index} className="aspect-square rounded-lg overflow-hidden border border-gray-200">
                <img src={url} alt={`${proposal.name} - ${index + 1}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="bg-white rounded-xl shadow-md p-6 space-y-4">
        <h2 className="text-xl font-bold">รายละเอียดสินค้า</h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-500">ชื่อสินค้า</label>
            <div className="font-medium">{proposal.name}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">บาร์โค้ด</label>
            <div className="font-medium">{proposal.barcode || '-'}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">หน่วย</label>
            <div className="font-medium">{proposal.unit}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">ราคา</label>
            <div className="font-medium text-lg text-indigo-600">
              ฿{parseFloat(proposal.price).toLocaleString()}
            </div>
          </div>
          <div>
            <label className="text-sm text-gray-500">จำนวนต่อลัง/มัด</label>
            <div className="font-medium">{proposal.quantityPerBox}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">ขั้นต่ำในการสั่งซื้อ</label>
            <div className="font-medium">{proposal.minOrderQuantity || '-'}</div>
          </div>
          <div className="col-span-2">
            <label className="text-sm text-gray-500">โปรโมชั่น</label>
            <div className="font-medium">{proposal.promotion || '-'}</div>
          </div>
          <div>
            <label className="text-sm text-gray-500">สถานะปัจจุบัน</label>
            <div>
              <span className={`inline-flex px-3 py-1 text-sm font-medium rounded-full ${PROPOSAL_STATUS_COLORS[proposal.status as ProposalStatus]}`}>
                {PROPOSAL_STATUS_LABELS[proposal.status as ProposalStatus]}
              </span>
            </div>
          </div>
          <div>
            <label className="text-sm text-gray-500">วันที่เสนอ</label>
            <div className="font-medium">{new Date(proposal.submittedAt).toLocaleDateString('th-TH')}</div>
          </div>
        </div>
      </div>

      {/* Status Change Card */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold mb-4">เปลี่ยนสถานะสินค้า</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">เลือกสถานะใหม่</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as ProposalStatus)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {allStatuses.map((status) => (
                <option key={status} value={status}>
                  {PROPOSAL_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ความคิดเห็น / หมายเหตุ (ไม่บังคับ)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              placeholder="เพิ่มความคิดเห็นหรือหมายเหตุเกี่ยวกับการเปลี่ยนสถานะ..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            onClick={handleStatusChange}
            disabled={submitting}
            className="w-full px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนสถานะ'}
          </button>
        </div>
      </div>

      {/* Status History */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold mb-4">ประวัติการเปลี่ยนสถานะ</h2>
        <StatusTimeline history={proposal.statusHistory || []} currentStatus={proposal.status as ProposalStatus} />
      </div>
    </div>
  );
}
