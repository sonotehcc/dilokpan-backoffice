"use client";

import { useState, useEffect, useCallback } from 'react';
import ProposalCard from '@/components/partner/ProposalCard';
import { ProposalStatus } from '@prisma/client';
import { PROPOSAL_STATUS_LABELS } from '@/lib/constants';
import { MagnifyingGlassIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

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
      <h1 className="text-3xl font-bold text-gray-800">สินค้าของฉัน</h1>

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
