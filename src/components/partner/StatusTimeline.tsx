import { ProposalStatus } from '@prisma/client';
import { PROPOSAL_STATUS_LABELS } from '@/lib/constants';
import { CheckCircleIcon, ClockIcon } from '@heroicons/react/24/solid';

interface StatusHistoryItem {
  id: number;
  fromStatus: ProposalStatus | null;
  toStatus: ProposalStatus;
  comment: string | null;
  changedAt: Date | string;
  changedBy: {
    name: string;
  };
}

interface StatusTimelineProps {
  history: StatusHistoryItem[];
  currentStatus: ProposalStatus;
}

export default function StatusTimeline({ history, currentStatus }: StatusTimelineProps) {
  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-800">ประวัติการเปลี่ยนสถานะ</h3>

      <div className="relative">
        {/* Timeline Line */}
        <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-200" />

        {/* Timeline Items */}
        <div className="space-y-6">
          {history.map((item, index) => {
            const isLatest = index === 0;
            const isCurrent = item.toStatus === currentStatus;

            return (
              <div key={item.id} className="relative pl-12">
                {/* Icon */}
                <div
                  className={`absolute left-0 w-10 h-10 rounded-full flex items-center justify-center ${
                    isCurrent
                      ? 'bg-teal-100 text-teal-600 ring-4 ring-teal-50'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {isCurrent ? (
                    <CheckCircleIcon className="w-6 h-6" />
                  ) : (
                    <ClockIcon className="w-5 h-5" />
                  )}
                </div>

                {/* Content */}
                <div
                  className={`p-4 rounded-lg ${
                    isLatest ? 'bg-teal-50 border-2 border-teal-200' : 'bg-gray-50 border border-gray-200'
                  }`}
                >
                  {/* Status */}
                  <div className="flex items-center gap-2 mb-2">
                    {item.fromStatus && (
                      <span className="text-sm text-gray-600">
                        {PROPOSAL_STATUS_LABELS[item.fromStatus]}
                      </span>
                    )}
                    {item.fromStatus && <span className="text-gray-400">→</span>}
                    <span
                      className={`font-semibold ${
                        isCurrent ? 'text-teal-700' : 'text-gray-700'
                      }`}
                    >
                      {PROPOSAL_STATUS_LABELS[item.toStatus]}
                    </span>
                    {isLatest && (
                      <span className="text-xs px-2 py-0.5 bg-teal-600 text-white rounded-full">
                        ล่าสุด
                      </span>
                    )}
                  </div>

                  {/* Comment */}
                  {item.comment && (
                    <div className="text-sm text-gray-600 mb-2 pl-4 border-l-2 border-teal-300">
                      {item.comment}
                    </div>
                  )}

                  {/* Meta */}
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span>โดย: {item.changedBy.name}</span>
                    <span>•</span>
                    <span>{formatDate(item.changedAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
