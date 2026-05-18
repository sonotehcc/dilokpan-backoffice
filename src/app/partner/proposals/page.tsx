"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import ProposalCard from '@/components/partner/ProposalCard';
import { ProposalStatus } from '@prisma/client';
import { PROPOSAL_STATUS_LABELS } from '@/lib/constants';
import { MagnifyingGlassIcon, ChevronLeftIcon, ChevronRightIcon, ArrowUpTrayIcon, ArrowDownTrayIcon, DocumentArrowDownIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface ImportModalState {
  open: boolean;
  file: File | null;
  uploading: boolean;
  progress: number;
  progressMsg: string;
  result: { created: number; skipped: number; errors: string[] } | null;
  error: string | null;
}

const ORDER_BY_OPTIONS = [
  { value: 'submittedAt', label: 'วันที่ส่ง' },
  { value: 'name', label: 'ชื่อสินค้า' },
  { value: 'price', label: 'ราคา' },
  { value: 'status', label: 'สถานะ' },
];

const LIMIT_OPTIONS = [10, 20, 50];

export default function ProposalsPage() {
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importModal, setImportModal] = useState<ImportModalState>({
    open: false, file: null, uploading: false, progress: 0, progressMsg: '', result: null, error: null,
  });
  const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [orderBy, setOrderBy] = useState('submittedAt');
  const [orderDir, setOrderDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const statuses: Array<ProposalStatus | 'ALL'> = [
    'ALL',
    'UNDER_REVIEW',
    'INFO_REQUESTED',
    'APPROVED',
    'REJECTED',
    'PO_ISSUED',
    'ON_TRIAL',
    'TRIAL_PASSED',
  ];

  const fetchProposals = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('partner_token');
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        orderBy,
        orderDir,
      });
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search) params.set('search', search);

      const response = await fetch(`/api/partner/proposals?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setProposals(data.data || []);
        setPagination({
          total: data.pagination.total,
          totalPages: data.pagination.totalPages,
        });
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  }, [page, limit, orderBy, orderDir, statusFilter, search]);

  useEffect(() => {
    fetchProposals();
  }, [fetchProposals]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, search, orderBy, orderDir, limit]);

  const handleExport = async () => {
    const toastId = toast.loading('กำลังส่งออก Excel...');
    try {
      const token = localStorage.getItem('partner_token');
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const response = await fetch(`/api/partner/proposals/excel/export?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `my_proposals_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('ส่งออก Excel สำเร็จ', { id: toastId });
    } catch {
      toast.error('เกิดข้อผิดพลาดในการส่งออก', { id: toastId });
    }
  };

  const handleTemplateDownload = async () => {
    try {
      const token = localStorage.getItem('partner_token');
      const response = await fetch('/api/partner/proposals/excel/template', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'proposal_import_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('เกิดข้อผิดพลาดในการดาวน์โหลด template');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls') {
      toast.error('กรุณาเลือกไฟล์ .xlsx หรือ .xls เท่านั้น');
      return;
    }
    setImportModal((prev) => ({ ...prev, file, error: null, result: null }));
  };

  const handleImport = async () => {
    if (!importModal.file) return;
    const token = localStorage.getItem('partner_token');
    const sessionId = `import-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    setImportModal((prev) => ({ ...prev, uploading: true, progress: 0, progressMsg: 'กำลังอัปโหลด...', error: null, result: null }));

    // Start SSE progress listener
    const evtSource = new EventSource(`/api/partner/proposals/excel/import-progress?sessionId=${sessionId}&token=${token}`);
    evtSource.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setImportModal((prev) => ({ ...prev, progress: data.progress, progressMsg: data.message }));
      if (data.completed) evtSource.close();
    };

    try {
      const formData = new FormData();
      formData.append('file', importModal.file);
      formData.append('sessionId', sessionId);

      const response = await fetch('/api/partner/proposals/excel/import', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      evtSource.close();

      if (!response.ok) {
        setImportModal((prev) => ({ ...prev, uploading: false, error: data.error || 'เกิดข้อผิดพลาด' }));
        return;
      }

      setImportModal((prev) => ({
        ...prev,
        uploading: false,
        progress: 100,
        result: { created: data.created, skipped: data.skipped, errors: data.errors || [] },
      }));
      if (data.created > 0) fetchProposals();
    } catch {
      evtSource.close();
      setImportModal((prev) => ({ ...prev, uploading: false, error: 'เกิดข้อผิดพลาดในการ Import' }));
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const handleSearchClear = () => {
    setSearchInput('');
    setSearch('');
  };

  const toggleOrderDir = () => setOrderDir(d => d === 'desc' ? 'asc' : 'desc');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-3xl font-bold text-gray-800">สินค้าของฉัน</h1>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setImportModal((prev) => ({ ...prev, open: true, file: null, result: null, error: null }))}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
          >
            <ArrowUpTrayIcon className="w-4 h-4" />
            นำเข้า Excel
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            ส่งออก Excel
          </button>
          <a
            href="/partner/proposals/new"
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium text-sm"
          >
            + เพิ่มสินค้า
          </a>
        </div>
      </div>

      {/* Import Modal */}
      {importModal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-800">นำเข้าข้อมูลจาก Excel</h2>
              <button
                onClick={() => !importModal.uploading && setImportModal((prev) => ({ ...prev, open: false }))}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                ×
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Template download */}
              <div className="bg-blue-50 rounded-lg p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-800">ดาวน์โหลด Template</p>
                  <p className="text-xs text-blue-600">ใช้ไฟล์ template เพื่อกรอกข้อมูลให้ถูกต้อง</p>
                </div>
                <button
                  onClick={handleTemplateDownload}
                  className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                >
                  <DocumentArrowDownIcon className="w-4 h-4" />
                  ดาวน์โหลด
                </button>
              </div>

              {/* Required columns info */}
              <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1">
                <p className="font-medium text-gray-700 mb-1">คอลัมน์ที่ต้องมีในไฟล์ (ชื่อต้องตรงทุกตัวอักษร):</p>
                <div className="flex flex-wrap gap-1">
                  {['ชื่อสินค้า', 'หน่วย', 'ราคา', 'จำนวนต่อกล่อง', 'จำนวนขั้นต่ำต่อออเดอร์'].map((col) => (
                    <span key={col} className="bg-red-100 text-red-700 px-2 py-0.5 rounded font-medium">* {col}</span>
                  ))}
                  {['บาร์โค้ด', 'โปรโมชั่น'].map((col) => (
                    <span key={col} className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded">{col}</span>
                  ))}
                </div>
              </div>

              {/* File picker */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">เลือกไฟล์ Excel (.xlsx, .xls)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  disabled={importModal.uploading}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {importModal.file && (
                  <p className="text-xs text-gray-500 mt-1">{importModal.file.name} ({(importModal.file.size / 1024).toFixed(1)} KB)</p>
                )}
              </div>

              {/* Progress bar */}
              {importModal.uploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>{importModal.progressMsg}</span>
                    <span>{importModal.progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-teal-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${importModal.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Error */}
              {importModal.error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{importModal.error}</div>
              )}

              {/* Result */}
              {importModal.result && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 space-y-1">
                  <p className="text-sm font-medium text-green-800">Import สำเร็จ</p>
                  <p className="text-sm text-green-700">สร้างใหม่: <span className="font-semibold">{importModal.result.created}</span> รายการ · ข้าม: <span className="font-semibold">{importModal.result.skipped}</span> รายการ</p>
                  {importModal.result.errors.length > 0 && (
                    <div className="mt-2 text-xs text-red-600 space-y-0.5 max-h-24 overflow-y-auto">
                      {importModal.result.errors.map((e, i) => <p key={i}>{e}</p>)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => !importModal.uploading && setImportModal((prev) => ({ ...prev, open: false }))}
                disabled={importModal.uploading}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                {importModal.result ? 'ปิด' : 'ยกเลิก'}
              </button>
              {!importModal.result && (
                <button
                  onClick={handleImport}
                  disabled={!importModal.file || importModal.uploading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {importModal.uploading ? 'กำลัง Import...' : 'Import'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <form onSubmit={handleSearchSubmit} className="bg-white rounded-xl shadow-md p-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium"
          >
            ค้นหา
          </button>
          {search && (
            <button
              type="button"
              onClick={handleSearchClear}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
            >
              ล้าง
            </button>
          )}
        </div>
      </form>

      {/* Status Filter */}
      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="flex flex-wrap gap-2">
          {statuses.map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                statusFilter === status
                  ? 'bg-teal-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status === 'ALL' ? 'ทั้งหมด' : PROPOSAL_STATUS_LABELS[status as ProposalStatus]}
            </button>
          ))}
        </div>
      </div>

      {/* Order By + Limit */}
      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-gray-500 font-medium">เรียงโดย:</span>
          <div className="flex flex-wrap gap-2">
            {ORDER_BY_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => {
                  if (orderBy === opt.value) {
                    toggleOrderDir();
                  } else {
                    setOrderBy(opt.value);
                    setOrderDir('desc');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 ${
                  orderBy === opt.value
                    ? 'bg-teal-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {opt.label}
                {orderBy === opt.value && (
                  <span className="text-xs">{orderDir === 'desc' ? '↓' : '↑'}</span>
                )}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm text-gray-500">แสดง:</span>
            <select
              value={limit}
              onChange={e => setLimit(Number(e.target.value))}
              className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {LIMIT_OPTIONS.map(l => (
                <option key={l} value={l}>{l} รายการ</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Results Count */}
      {!loading && (
        <div className="text-sm text-gray-500">
          {search && <span>ค้นหา "<span className="font-medium text-gray-700">{search}</span>" · </span>}
          พบ <span className="font-medium text-gray-700">{pagination.total}</span> รายการ
        </div>
      )}

      {/* Proposals Grid */}
      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-teal-500"></div>
        </div>
      ) : proposals.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center shadow-md">
          <div className="text-6xl mb-4">📦</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">ไม่พบสินค้า</h3>
          <p className="text-gray-500">
            {search
              ? `ไม่พบสินค้าที่ชื่อ "${search}"`
              : statusFilter === 'ALL'
              ? 'ยังไม่มีสินค้าที่เสนอ'
              : `ไม่มีสินค้าในสถานะ "${PROPOSAL_STATUS_LABELS[statusFilter as ProposalStatus]}"`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {proposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              id={proposal.id}
              name={proposal.name}
              imageUrls={proposal.imageUrls}
              price={parseFloat(proposal.price)}
              unit={proposal.unit}
              status={proposal.status}
              submittedAt={proposal.submittedAt}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="bg-white rounded-xl shadow-md p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              หน้า <span className="font-medium text-gray-700">{page}</span> จาก{' '}
              <span className="font-medium text-gray-700">{pagination.totalPages}</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>

              {/* Page numbers */}
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === pagination.totalPages || Math.abs(p - page) <= 2)
                .reduce<(number | 'ellipsis')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('ellipsis');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, idx) =>
                  p === 'ellipsis' ? (
                    <span key={`e-${idx}`} className="px-2 text-gray-400">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                        page === p
                          ? 'bg-teal-600 text-white'
                          : 'border border-gray-300 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

              <button
                onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={page === pagination.totalPages}
                className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
