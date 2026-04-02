"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import ProposalCard from '@/components/partner/ProposalCard';
import { PlusCircleIcon } from '@heroicons/react/24/outline';

export default function PartnerDashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [stats, setStats] = useState({
    total: 0,
    underReview: 0,
    approved: 0,
    onTrial: 0,
  });
  const [recentProposals, setRecentProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('partner_token');
      const headers = { Authorization: `Bearer ${token}` };

      // Fetch recent proposals
      const response = await fetch('/api/partner/proposals?limit=5', { headers });
      if (response.ok) {
        const data = await response.json();
        setRecentProposals(data.data || []);

        // Calculate stats
        const all = data.data || [];
        setStats({
          total: all.length,
          underReview: all.filter((p: any) => p.status === 'UNDER_REVIEW').length,
          approved: all.filter((p: any) => p.status === 'APPROVED').length,
          onTrial: all.filter((p: any) => p.status === 'ON_TRIAL').length,
        });
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-teal-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-500 to-emerald-500 rounded-xl p-8 text-white shadow-lg">
        <h1 className="text-3xl font-bold mb-2">สวัสดี, {user?.name}! 👋</h1>
        <p className="text-teal-50">ยินดีต้อนรับสู่ระบบจัดการสินค้าคู่ค้า</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-md border border-gray-200">
          <div className="text-3xl font-bold text-gray-800 mb-1">{stats.total}</div>
          <div className="text-sm text-gray-600">สินค้าทั้งหมด</div>
        </div>

        <div className="bg-yellow-50 rounded-xl p-6 shadow-md border border-yellow-200">
          <div className="text-3xl font-bold text-yellow-700 mb-1">{stats.underReview}</div>
          <div className="text-sm text-yellow-700">กำลังพิจารณา</div>
        </div>

        <div className="bg-green-50 rounded-xl p-6 shadow-md border border-green-200">
          <div className="text-3xl font-bold text-green-700 mb-1">{stats.approved}</div>
          <div className="text-sm text-green-700">ผ่านการพิจารณา</div>
        </div>

        <div className="bg-orange-50 rounded-xl p-6 shadow-md border border-orange-200">
          <div className="text-3xl font-bold text-orange-700 mb-1">{stats.onTrial}</div>
          <div className="text-sm text-orange-700">อยู่ระหว่างทดลองขาย</div>
        </div>
      </div>

      {/* Quick Action */}
      <Link href="/partner/proposals/new">
        <div className="bg-gradient-to-r from-teal-500 to-emerald-500 rounded-xl p-6 text-white shadow-lg hover:shadow-xl transition-shadow cursor-pointer group">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white bg-opacity-20 rounded-xl group-hover:bg-opacity-30 transition-colors">
              <PlusCircleIcon className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xl font-bold mb-1">เสนอสินค้าใหม่</div>
              <div className="text-teal-50">คลิกเพื่อเริ่มเสนอสินค้าของคุณ</div>
            </div>
          </div>
        </div>
      </Link>

      {/* Recent Proposals */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-800">สินค้าล่าสุด</h2>
          <Link
            href="/partner/proposals"
            className="text-teal-600 hover:text-teal-700 font-medium"
          >
            ดูทั้งหมด →
          </Link>
        </div>

        {recentProposals.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center shadow-md border border-gray-200">
            <div className="text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">
              ยังไม่มีสินค้าที่เสนอ
            </h3>
            <p className="text-gray-500 mb-6">
              เริ่มต้นเสนอสินค้าของคุณเพื่อขายกับเรา
            </p>
            <Link
              href="/partner/proposals/new"
              className="inline-block px-6 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium"
            >
              เสนอสินค้าใหม่
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentProposals.map((proposal) => (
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
      </div>
    </div>
  );
}
