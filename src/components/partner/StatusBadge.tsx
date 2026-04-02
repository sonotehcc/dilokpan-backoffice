import { ProposalStatus } from '@prisma/client';
import { PROPOSAL_STATUS_LABELS, PROPOSAL_STATUS_COLORS } from '@/lib/constants';

interface StatusBadgeProps {
  status: ProposalStatus;
  size?: 'sm' | 'md' | 'lg';
}

export default function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const label = PROPOSAL_STATUS_LABELS[status];
  const colors = PROPOSAL_STATUS_COLORS[status];

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-1.5',
  };

  return (
    <span
      className={`
        inline-flex items-center rounded-full font-medium border
        ${colors}
        ${sizeClasses[size]}
      `}
    >
      {label}
    </span>
  );
}
