import type {
  PublishJobStatus,
  SessionStatus,
  SessionType,
  SpeakerSessionRole,
} from '../../types/programme';

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  KEYNOTE: 'Keynote',
  WORKSHOP: 'Workshop',
  PANEL: 'Panel',
  PRESENTATION: 'Presentation',
  DISCUSSION: 'Discussion',
  BREAK: 'Break',
  OTHER: 'Other',
};

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

export const SPEAKER_SESSION_ROLE_LABELS: Record<SpeakerSessionRole, string> = {
  KEYNOTE_SPEAKER: 'Keynote Speaker',
  PRESENTER: 'Presenter',
  PANELIST: 'Panelist',
  MODERATOR: 'Moderator',
  CO_SPEAKER: 'Co-Speaker',
  OTHER: 'Other',
};

const TRACK_ACCENTS = [
  '#4f46e5',
  '#0891b2',
  '#059669',
  '#d97706',
  '#db2777',
  '#7c3aed',
] as const;

export function getTrackAccentColor(trackId?: string | null): string {
  if (!trackId) return '#64748b';
  let hash = 0;
  for (let i = 0; i < trackId.length; i += 1) {
    hash = (hash * 31 + trackId.charCodeAt(i)) | 0;
  }
  return TRACK_ACCENTS[Math.abs(hash) % TRACK_ACCENTS.length];
}

export function getSessionStatusBadgeVariant(
  status: SessionStatus
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'SCHEDULED':
      return 'warning';
    case 'COMPLETED':
      return 'primary';
    case 'CANCELLED':
      return 'error';
    case 'DRAFT':
    default:
      return 'neutral';
  }
}

export function getSessionTypeBadgeVariant(
  sessionType: SessionType
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (sessionType) {
    case 'KEYNOTE':
      return 'primary';
    case 'WORKSHOP':
    case 'PANEL':
      return 'warning';
    case 'BREAK':
      return 'neutral';
    default:
      return 'primary';
  }
}

export function getPublishJobBadgeInfo(
  publishJobStatus?: PublishJobStatus
): { label: string; variant: 'primary' | 'success' | 'warning' | 'error' | 'neutral' } | null {
  if (!publishJobStatus || publishJobStatus === 'NONE') return null;
  if (publishJobStatus === 'PENDING') {
    return { label: 'Scheduled Auto-Publish', variant: 'primary' };
  }
  if (publishJobStatus === 'PROCESSING') {
    return { label: 'Publishing...', variant: 'warning' };
  }
  if (publishJobStatus === 'FAILED') {
    return { label: 'Publish Failed', variant: 'error' };
  }
  return null;
}

export function extractProgrammeApiError(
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
      message: rawMessage || 'You do not have permission to perform this programme action.',
    };
  }
  if (status === 409 && code === 'SCHEDULE_CONFLICT') {
    return {
      status,
      code,
      message: rawMessage || 'This time slot conflicts with an existing room or speaker booking.',
    };
  }

  return {
    status,
    code,
    message: rawMessage || fallbackMessage,
  };
}
