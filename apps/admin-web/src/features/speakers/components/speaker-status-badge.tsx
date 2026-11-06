import { CheckCircle2, Clock, XCircle, Ban, type LucideIcon } from 'lucide-react';
import type { SpeakerStatus } from '../api/speaker-types';

export function SpeakerStatusBadge({ status }: { status: SpeakerStatus }) {
  const config: Record<
    SpeakerStatus,
    { bg: string; color: string; border: string; label: string; icon: LucideIcon }
  > = {
    DRAFT: {
      bg: '#f8fafc',
      color: '#475569',
      border: '#cbd5e1',
      label: 'Draft',
      icon: Clock,
    },
    INVITED: {
      bg: '#eff6ff',
      color: '#1d4ed8',
      border: '#bfdbfe',
      label: 'Invited',
      icon: Clock,
    },
    CONFIRMED: {
      bg: '#ecfdf5',
      color: '#047857',
      border: '#a7f3d0',
      label: 'Confirmed',
      icon: CheckCircle2,
    },
    DECLINED: {
      bg: '#fff1f2',
      color: '#be123c',
      border: '#fecdd3',
      label: 'Declined',
      icon: XCircle,
    },
    WITHDRAWN: {
      bg: '#fffbeb',
      color: '#b45309',
      border: '#fde68a',
      label: 'Withdrawn',
      icon: Ban,
    },
  };

  const current = config[status] ?? config.DRAFT;
  const Icon = current.icon;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '9999px',
        fontSize: '0.73rem',
        fontWeight: 600,
        backgroundColor: current.bg,
        color: current.color,
        border: `1px solid ${current.border}`,
        letterSpacing: '0.02em',
      }}
    >
      <Icon style={{ width: '12px', height: '12px' }} />
      {current.label}
    </span>
  );
}

export function ExpertiseBadge({ tag }: { tag: string }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '1px 7px',
        borderRadius: '4px',
        fontSize: '0.7rem',
        fontWeight: 500,
        backgroundColor: '#f1f5f9',
        color: '#334155',
        border: '1px solid #e2e8f0',
      }}
    >
      {tag}
    </span>
  );
}
