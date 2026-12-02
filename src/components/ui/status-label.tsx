import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  PauseCircle,
  Send,
  XCircle,
  CircleDot,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'warning' | 'danger' | 'primary' | 'neutral';

const TONE_MAP: Record<Tone, { text: string; icon: typeof CheckCircle2 }> = {
  success: { text: 'text-[#16A34A]', icon: CheckCircle2 },
  warning: { text: 'text-[#D97706]', icon: Clock },
  danger: { text: 'text-[#DC2626]', icon: AlertTriangle },
  primary: { text: 'text-[#2563EB]', icon: CircleDot },
  neutral: { text: 'text-slate-600', icon: FileEdit },
};

const STATUS_CONFIG: Record<string, { label: string; tone: Tone; icon?: typeof CheckCircle2 }> = {
  // Client
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral', icon: PauseCircle },
  lead: { label: 'Lead', tone: 'primary' },
  // Project
  planning: { label: 'Planning', tone: 'neutral' },
  in_progress: { label: 'In Progress', tone: 'primary' },
  review: { label: 'In Review', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  on_hold: { label: 'On Hold', tone: 'neutral', icon: PauseCircle },
  // Task
  todo: { label: 'To Do', tone: 'neutral' },
  done: { label: 'Completed', tone: 'success' },
  // Proposal
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'primary', icon: Send },
  accepted: { label: 'Accepted', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger', icon: XCircle },
  expired: { label: 'Expired', tone: 'warning' },
  // Invoice
  unpaid: { label: 'Unpaid', tone: 'warning' },
  partially_paid: { label: 'Partially Paid', tone: 'primary' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  // Priority
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'primary' },
  high: { label: 'High', tone: 'warning' },
  urgent: { label: 'Urgent', tone: 'danger' },
};

export function StatusLabel({ status, className }: { status: string; className?: string }) {
  const cfg = STATUS_CONFIG[status] || { label: status, tone: 'neutral' as Tone };
  const toneStyle = TONE_MAP[cfg.tone];
  const Icon = cfg.icon || toneStyle.icon;

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap', toneStyle.text, className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
