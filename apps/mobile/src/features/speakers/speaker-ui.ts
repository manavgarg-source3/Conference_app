import type { SpeakerStatus } from '../../types/speakers';

export const SPEAKER_STATUS_LABELS: Record<SpeakerStatus, string> = {
  DRAFT: 'Draft',
  INVITED: 'Invited',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
};

export const SPEAKER_TRANSITION_LABELS: Record<SpeakerStatus, string> = {
  DRAFT: 'Revert to Draft',
  INVITED: 'Mark Invited',
  CONFIRMED: 'Confirm Speaker',
  DECLINED: 'Mark Declined',
  WITHDRAWN: 'Withdraw Speaker',
};

export const SPEAKER_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'KEYNOTE', label: 'Keynote Speaker' },
  { value: 'PANELIST', label: 'Panelist' },
  { value: 'WORKSHOP_LEAD', label: 'Workshop Lead' },
  { value: 'MODERATOR', label: 'Moderator' },
  { value: 'PRESENTER', label: 'Presenter' },
  { value: 'GUEST', label: 'Guest Speaker' },
];

export function getSpeakerStatusBadgeVariant(
  status: SpeakerStatus
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (status) {
    case 'CONFIRMED':
      return 'success';
    case 'INVITED':
      return 'primary';
    case 'DECLINED':
      return 'error';
    case 'WITHDRAWN':
      return 'warning';
    case 'DRAFT':
    default:
      return 'neutral';
  }
}

export function getSpeakerInitials(name?: string | null): string {
  if (!name?.trim()) return 'SP';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function formatSpeakerDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function extractSpeakerApiError(
  err: unknown,
  fallbackMessage: string
): { status?: number; code?: string; message: string } {
  const apiErr = err as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { code?: string };
      };
    };
    message?: string;
  };
  const status = apiErr?.response?.status;
  const code = apiErr?.response?.data?.error?.code;
  const rawMessage = apiErr?.response?.data?.message || apiErr?.message;

  if (status === 403) {
    return {
      status,
      code,
      message: rawMessage || 'You do not have permission to perform this speaker action.',
    };
  }
  if (code === 'SPEAKER_ALREADY_EXISTS') {
    return {
      status,
      code,
      message: 'A speaker with this account or email already exists in this conference edition.',
    };
  }
  if (code === 'REGISTRATION_ID_CONFLICT') {
    return {
      status,
      code,
      message: 'That Speaker ID is already in use in this conference edition.',
    };
  }
  if (code === 'ACCOUNT_LINK_REQUIRED' || code === 'MEMBER_ALREADY_EXISTS') {
    return {
      status,
      code,
      message: rawMessage || 'An account conflict prevented creating this speaker record.',
    };
  }

  return {
    status,
    code,
    message: rawMessage || fallbackMessage,
  };
}
