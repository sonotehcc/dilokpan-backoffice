import Link from 'next/link';
import { ProposalStatus } from '@prisma/client';
import StatusBadge from './StatusBadge';
import { CalendarIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';

interface ProposalCardProps {
  id: number;
  name: string;
  imageUrls: string[];
  price: number;
  unit: string;
  status: ProposalStatus;
  submittedAt: Date | string;
}

export default function ProposalCard({
  id,
  name,
  imageUrls,
  price,
  unit,
  status,
  submittedAt,
}: ProposalCardProps) {
  const firstImage = Array.isArray(imageUrls) ? imageUrls[0] : null;

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <Link href={`/partner/proposals/${id}`}>
      <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow overflow-hidden border border-gray-200 cursor-pointer group">
        {/* Image */}
        <div className="aspect-square bg-gray-100 relative overflow-hidden">
          {firstImage ? (
            <img
              src={firstImage}
              alt={name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              <span className="text-4xl">📦</span>
            </div>
          )}

          {/* Status Badge Overlay */}
          <div className="absolute top-3 right-3">
            <StatusBadge status={status} size="sm" />
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          {/* Name */}
          <h3 className="font-semibold text-gray-800 mb-2 line-clamp-2 group-hover:text-teal-600 transition-colors">
            {name}
          </h3>

          {/* Price */}
          <div className="flex items-center gap-2 mb-2">
            <CurrencyDollarIcon className="w-5 h-5 text-gray-400" />
            <span className="text-lg font-bold text-teal-600">
              ฿{price.toLocaleString()}
            </span>
            <span className="text-sm text-gray-500">/ {unit}</span>
          </div>

          {/* Date */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <CalendarIcon className="w-4 h-4" />
            <span>ส่งเมื่อ {formatDate(submittedAt)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
