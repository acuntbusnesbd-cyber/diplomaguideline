import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { EnrollmentStatus } from '../types/edtech';

interface StatusLabelProps {
  status: EnrollmentStatus;
}

export function StatusLabel({ status }: StatusLabelProps) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Pending</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      <span>Rejected</span>
    </span>
  );
}
