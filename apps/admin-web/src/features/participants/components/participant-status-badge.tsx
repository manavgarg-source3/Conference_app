import { CheckCircle2, Clock, AlertTriangle, ShieldAlert } from 'lucide-react';
import type {
  AccountStatus,
  ActivationStatus,
  InvitationDeliveryStatus,
  MembershipStatus,
  ParticipantPassType,
} from '../api/participant-types';

export function PassTypeBadge({ passType }: { passType?: ParticipantPassType }) {
  const value: ParticipantPassType = passType ?? 'BOTH';
  const styles: Record<ParticipantPassType, { bg: string; color: string; border: string; label: string }> = {
    BOTH: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', label: 'Conference + Workshop' },
    CONFERENCE_ONLY: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Conference Only' },
    WORKSHOP_ONLY: { bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe', label: 'Workshop Only' },
  };
  const current = styles[value] ?? styles.BOTH;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '9999px',
        fontSize: '0.72rem',
        fontWeight: 600,
        backgroundColor: current.bg,
        color: current.color,
        border: `1px solid ${current.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {current.label}
    </span>
  );
}

export function MembershipStatusBadge({ status }: { status: MembershipStatus }) {
  const styles: Record<MembershipStatus, { bg: string; color: string; border: string }> = {
    ACTIVE: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
    PENDING: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    SUSPENDED: { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
    CANCELLED: { bg: '#f3f4f6', color: '#4b5563', border: '#e5e7eb' },
  };

  const current = styles[status] ?? styles.PENDING;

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
      {status}
    </span>
  );
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const styles: Record<AccountStatus, { bg: string; color: string; border: string }> = {
    ACTIVE: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
    PENDING: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
    SUSPENDED: { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
    LOCKED: { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
  };

  const current = styles[status] ?? styles.PENDING;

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
      }}
    >
      {status === 'LOCKED' && <ShieldAlert size={12} aria-hidden="true" />}
      {status}
    </span>
  );
}

export function ActivationStatusBadge({ status }: { status: ActivationStatus }) {
  if (status === 'ACTIVATED') {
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
          backgroundColor: '#ecfdf5',
          color: '#065f46',
          border: '1px solid #a7f3d0',
        }}
      >
        <CheckCircle2 size={12} aria-hidden="true" />
        Activated
      </span>
    );
  }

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
        backgroundColor: '#fffbeb',
        color: '#92400e',
        border: '1px solid #fde68a',
      }}
    >
      <Clock size={12} aria-hidden="true" />
      Pending
    </span>
  );
}

export function InvitationDeliveryStatusBadge({ status }: { status: InvitationDeliveryStatus }) {
  if (status === 'SENT') {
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
          backgroundColor: '#ecfdf5',
          color: '#047857',
          border: '1px solid #a7f3d0',
        }}
      >
        <CheckCircle2 size={12} aria-hidden="true" />
        Invitation Sent
      </span>
    );
  }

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
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
      }}
    >
      <AlertTriangle size={12} aria-hidden="true" />
      Delivery Failed
    </span>
  );
}
