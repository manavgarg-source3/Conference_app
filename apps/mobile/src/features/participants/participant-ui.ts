import type {
  MembershipStatus,
  ParticipantAccountStatus,
  ParticipantActivationStatus,
} from '../../types/participants';

export function getMembershipStatusBadgeVariant(
  status: MembershipStatus | string
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'SUSPENDED':
    case 'CANCELLED':
      return 'error';
    default:
      return 'neutral';
  }
}

export function getAccountStatusBadgeVariant(
  status: ParticipantAccountStatus | string
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'SUSPENDED':
    case 'LOCKED':
      return 'error';
    default:
      return 'neutral';
  }
}

export function getActivationStatusBadgeVariant(
  status: ParticipantActivationStatus | string
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  return status === 'ACTIVATED' ? 'success' : 'neutral';
}

export function getParticipantInitials(name?: string | null): string {
  if (!name?.trim()) return 'PT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function formatParticipantDateTime(value: string | null | undefined): string {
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

export function extractParticipantApiError(
  err: unknown,
  fallbackMessage: string
): { status?: number; code?: string; message: string } {
  const apiErr = err as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { code?: string; message?: string };
      };
    };
    message?: string;
  };
  const status = apiErr?.response?.status;
  const code = apiErr?.response?.data?.error?.code;
  const rawMessage =
    apiErr?.response?.data?.error?.message ||
    apiErr?.response?.data?.message ||
    apiErr?.message;

  if (status === 403) {
    return {
      status,
      code,
      message: rawMessage || 'You do not have permission to perform this participant action.',
    };
  }
  if (code === 'ACCOUNT_LINK_REQUIRED') {
    return {
      status,
      code,
      message: 'This email address is already registered in the platform.',
    };
  }
  if (code === 'MEMBER_ALREADY_EXISTS') {
    return {
      status,
      code,
      message: 'This user already holds a membership in this conference edition.',
    };
  }
  if (code === 'REGISTRATION_ID_CONFLICT') {
    return {
      status,
      code,
      message: 'That Registration ID is already in use in this conference edition.',
    };
  }
  if (code === 'RATE_LIMITED') {
    return {
      status,
      code,
      message: rawMessage || 'Too many requests. Please wait a few minutes and try again.',
    };
  }

  return {
    status,
    code,
    message: rawMessage || fallbackMessage,
  };
}
