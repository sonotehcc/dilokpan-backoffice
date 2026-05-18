"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { PROPOSAL_STATUS_LABELS, PROPOSAL_STATUS_COLORS } from '@/lib/constants';
import { ProposalStatus } from '@prisma/client';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';

interface StatusModalState {
  open: boolean;
  proposalId: number | null;
  proposalName: string;
  currentStatus: ProposalStatus | null;
  newStatus: ProposalStatus | null;
  comment: string;
  submitting: boolean;
}

interface EditModalState {
  open: boolean;
  proposalId: number | null;
  name: string;
  barcode: string;
  price: string;
  description: string;
  submitting: boolean;
}

interface DeleteModalState {
  open: boolean;
  proposalId: number | null;
  proposalName: string;
  submitting: boolean;
}

const STATUS_ORDER: ProposalStatus[] = [
  'UNDER_REVIEW',
  'INFO_REQUESTED',
  'APPROVED',
  'REJECTED',
  'PO_ISSUED',
  'ON_TRIAL',
  'TRIAL_PASSED',
];

export default function AdminProposalsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'ALL'>('ALL');
  const [partnerFilter, setPartnerFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 20;

  const [statusModal, setStatusModal] = useState<StatusModalState>({
    open: false, proposalId: null, proposalName: '', currentStatus: null, newStatus: null, comment: '', submitting: false,
  });

  const [editModal, setEditModal] = useState<EditModalState>({
    open: false, proposalId: null, name: '', barcode: '', price: '', description: '', submitting: false,
  });

  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    open: false, proposalId: null, proposalName: '', submitting: false,
  });

  const statuses: Array<ProposalStatus | 'ALL'> = ['ALL', ...STATUS_ORDER];

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchProposals(currentPage);
  }, [statusFilter, searchQuery, currentPage]);

  const fetchProposals = async (page: number) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      let url = `/api/admin/proposals?page=${page}&limit=${PAGE_SIZE}&`;
      if (statusFilter !== 'ALL') url += `status=${statusFilter}&`;
      if (searchQuery) url += `search=${encodeURIComponent(searchQuery)}&`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) {
        const data = await response.json();
        setProposals(data.data || []);
        setTotal(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  // --- Status ---
  const handleStatusSelectChange = (proposal: any, newStatus: ProposalStatus) => {
    if (newStatus === proposal.status) return;
    setStatusModal({ open: true, proposalId: proposal.id, proposalName: proposal.name, currentStatus: proposal.status, newStatus, comment: '', submitting: false });
  };

  const handleStatusSubmit = async () => {
    if (!statusModal.proposalId || !statusModal.newStatus) return;
    setStatusModal((prev) => ({ ...prev, submitting: true }));
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/proposals/${statusModal.proposalId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: statusModal.newStatus, comment: statusModal.comment }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('เปลี่ยนสถานะสำเร็จ');
        const newHistory = statusModal.comment ? [{ comment: statusModal.comment, changedAt: new Date().toISOString() }] : [];
        setProposals((prev) => prev.map((p) => p.id === statusModal.proposalId ? { ...p, status: statusModal.newStatus, statusHistory: newHistory } : p));
        setStatusModal((prev) => ({ ...prev, open: false }));
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
        setStatusModal((prev) => ({ ...prev, submitting: false }));
      }
    } catch {
      toast.error('เกิดข้อผิดพลาด');
      setStatusModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // --- Edit ---
  const openEditModal = (proposal: any) => {
    setEditModal({
      open: true,
      proposalId: proposal.id,
      name: proposal.name,
      barcode: proposal.barcode || '',
      price: String(proposal.price),
      description: proposal.description || '',
      submitting: false,
    });
  };

  const handleEditSubmit = async () => {
    if (!editModal.proposalId) return;
    setEditModal((prev) => ({ ...prev, submitting: true }));
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/proposals/${editModal.proposalId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: editModal.name, barcode: editModal.barcode || null, price: parseFloat(editModal.price), description: editModal.description || null }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('แก้ไขสำเร็จ');
        setProposals((prev) => prev.map((p) => p.id === editModal.proposalId ? { ...p, name: editModal.name, barcode: editModal.barcode, price: editModal.price, description: editModal.description } : p));
        setEditModal((prev) => ({ ...prev, open: false }));
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
        setEditModal((prev) => ({ ...prev, submitting: false }));
      }
    } catch {
      toast.error('เกิดข้อผิดพลาด');
      setEditModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // --- Delete ---
  const openDeleteModal = (proposal: any) => {
    setDeleteModal({ open: true, proposalId: proposal.id, proposalName: proposal.name, submitting: false });
  };

  const handleDeleteSubmit = async () => {
    if (!deleteModal.proposalId) return;
    setDeleteModal((prev) => ({ ...prev, submitting: true }));
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`/api/admin/proposals/${deleteModal.proposalId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('ลบสินค้าสำเร็จ');
        setProposals((prev) => prev.filter((p) => p.id !== deleteModal.proposalId));
        setDeleteModal((prev) => ({ ...prev, open: false }));
      } else {
        toast.error(data.message || 'เกิดข้อผิดพลาด');
        setDeleteModal((prev) => ({ ...prev, submitting: false }));
      }
    } catch {
      toast.error('เกิดข้อผิดพลาด');
      setDeleteModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleExport = async () => {
    const toastId = toast.loading('กำลังส่งออก Excel...');
    try {
      const token = localStorage.getItem('admin_token');
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (searchQuery) params.set('search', searchQuery);
      const response = await fetch(`/api/admin/proposals/excel/export?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const statusSuffix = statusFilter !== 'ALL' ? `_${statusFilter}` : '_ALL';
      a.download = `proposals${statusSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('ส่งออก Excel สำเร็จ', { id: toastId });
    } catch {
      toast.error('เกิดข้อผิดพลาดในการส่งออก', { id: toastId });
    }
  };

  const filteredProposals = partnerFilter
    ? proposals.filter((p) => p.partner.companyName.toLowerCase().includes(partnerFilter.toLowerCase()))
    : proposals;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-3xl font-bold text-gray-800">สินค้าจากคู่ค้า</h1>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
        >
          <ArrowDownTrayIcon className="w-4 h-4" />
          ส่งออก Excel{statusFilter !== 'ALL' ? ` (${PROPOSAL_STATUS_LABELS[statusFilter as ProposalStatus]})` : ''}
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-md p-4 space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 mb-2 block">กรองตามสถานะ</label>
          <div className="flex flex-wrap gap-2">
            {statuses.map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${statusFilter === status ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              >
                {status === 'ALL' ? 'ทั้งหมด' : PROPOSAL_STATUS_LABELS[status as ProposalStatus]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">ค้นหาสินค้า</label>
            <input type="text" placeholder="ชื่อสินค้า หรือ บาร์โค้ด" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">กรองตามบริษัท</label>
            <input type="text" placeholder="ชื่อบริษัทคู่ค้า" value={partnerFilter} onChange={(e) => setPartnerFilter(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>
      </div>

      {/* Proposals Table */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        {loading ? (
          <div className="flex justify-center p-12">
            <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-indigo-500"></div>
          </div>
        ) : filteredProposals.length === 0 ? (
          <div className="text-center p-12 text-gray-500">ไม่พบข้อมูลสินค้า</div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">สถานะ</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">รูปภาพ</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ชื่อสินค้า</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">บาร์โค้ด</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">บริษัท</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ราคา</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">วันที่เสนอ</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredProposals.map((proposal) => {
                const imageUrls = Array.isArray(proposal.imageUrls) ? proposal.imageUrls : [];
                const firstImage = imageUrls[0] || '/placeholder.png';
                return (
                  <tr key={proposal.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <select
                        value={proposal.status}
                        onChange={(e) => handleStatusSelectChange(proposal, e.target.value as ProposalStatus)}
                        className={`text-xs font-medium rounded-lg px-2 py-1.5 border cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400 ${PROPOSAL_STATUS_COLORS[proposal.status as ProposalStatus]}`}
                      >
                        {STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>{PROPOSAL_STATUS_LABELS[s]}</option>
                        ))}
                      </select>
                      {proposal.statusHistory?.[0]?.comment && (
                        <p className="mt-1 text-xs text-gray-400 max-w-[160px] truncate" title={proposal.statusHistory[0].comment}>
                          {proposal.statusHistory[0].comment}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <img src={firstImage} alt={proposal.name} className="w-16 h-16 object-cover rounded-lg" />
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{proposal.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{proposal.barcode || '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{proposal.partner.companyName}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">฿{parseFloat(proposal.price).toLocaleString()}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{new Date(proposal.submittedAt).toLocaleDateString('th-TH')}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <Link href={`/admin/proposals/${proposal.id}`} className="text-indigo-600 hover:text-indigo-900 text-sm font-medium">
                          ดูรายละเอียด
                        </Link>
                        {isSuperAdmin && (
                          <>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => openEditModal(proposal)} className="text-amber-600 hover:text-amber-800 text-sm font-medium">
                              แก้ไข
                            </button>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => openDeleteModal(proposal)} className="text-red-500 hover:text-red-700 text-sm font-medium">
                              ลบ
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="bg-white rounded-xl shadow-md px-6 py-4 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            แสดง {((currentPage - 1) * PAGE_SIZE) + 1}–{Math.min(currentPage * PAGE_SIZE, total)} จาก {total} รายการ
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ก่อนหน้า
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('...');
                acc.push(p);
                return acc;
              }, [])
              .map((p, idx) =>
                p === '...' ? (
                  <span key={`ellipsis-${idx}`} className="px-2 text-gray-400">…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p as number)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${currentPage === p ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                  >
                    {p}
                  </button>
                )
              )}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ถัดไป
            </button>
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      {statusModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-5">
            <h2 className="text-lg font-bold text-gray-800">เปลี่ยนสถานะสินค้า</h2>
            <div className="text-sm text-gray-600 space-y-1">
              <p>สินค้า: <span className="font-medium text-gray-900">{statusModal.proposalName}</span></p>
              <div className="flex items-center gap-2 flex-wrap">
                <span>จาก:</span>
                <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${PROPOSAL_STATUS_COLORS[statusModal.currentStatus!]}`}>
                  {PROPOSAL_STATUS_LABELS[statusModal.currentStatus!]}
                </span>
                <span>→</span>
                <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${PROPOSAL_STATUS_COLORS[statusModal.newStatus!]}`}>
                  {PROPOSAL_STATUS_LABELS[statusModal.newStatus!]}
                </span>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">ข้อมูลเพิ่มเติม / หมายเหตุ</label>
              <textarea
                rows={4}
                placeholder="กรอกหมายเหตุหรือรายละเอียดเพิ่มเติม (ถ้ามี)"
                value={statusModal.comment}
                onChange={(e) => setStatusModal((prev) => ({ ...prev, comment: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setStatusModal((prev) => ({ ...prev, open: false }))} disabled={statusModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50">
                ยกเลิก
              </button>
              <button onClick={handleStatusSubmit} disabled={statusModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                {statusModal.submitting ? 'กำลังบันทึก...' : 'ยืนยัน'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal (SUPER_ADMIN only) */}
      {editModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-800">แก้ไขสินค้า</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">ชื่อสินค้า</label>
                <input type="text" value={editModal.name} onChange={(e) => setEditModal((prev) => ({ ...prev, name: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">บาร์โค้ด</label>
                <input type="text" value={editModal.barcode} onChange={(e) => setEditModal((prev) => ({ ...prev, barcode: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">ราคา</label>
                <input type="number" value={editModal.price} onChange={(e) => setEditModal((prev) => ({ ...prev, price: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">รายละเอียด</label>
                <textarea rows={3} value={editModal.description} onChange={(e) => setEditModal((prev) => ({ ...prev, description: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none" />
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setEditModal((prev) => ({ ...prev, open: false }))} disabled={editModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50">
                ยกเลิก
              </button>
              <button onClick={handleEditSubmit} disabled={editModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-amber-500 hover:bg-amber-600 disabled:opacity-50">
                {editModal.submitting ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal (SUPER_ADMIN only) */}
      {deleteModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-800">ยืนยันการลบ</h2>
            <p className="text-sm text-gray-600">
              คุณต้องการลบสินค้า <span className="font-medium text-gray-900">"{deleteModal.proposalName}"</span> ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteModal((prev) => ({ ...prev, open: false }))} disabled={deleteModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50">
                ยกเลิก
              </button>
              <button onClick={handleDeleteSubmit} disabled={deleteModal.submitting} className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-red-500 hover:bg-red-600 disabled:opacity-50">
                {deleteModal.submitting ? 'กำลังลบ...' : 'ลบ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
