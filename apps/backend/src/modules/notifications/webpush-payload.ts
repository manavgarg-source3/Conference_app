import type { WebpushConfig } from 'firebase-admin/messaging';
import { env } from '../../config/env.js';
import type { NotificationPriority, NotificationType } from './notification.types.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_STATIC_PARTICIPANT_PATHS = new Set([
  '/app',
  '/app/schedule',
  '/app/people',
  '/app/attendance',
  '/app/announcements',
  '/app/notifications',
  '/app/certificates',
  '/app/helpdesk',
  '/app/surveys',
  '/app/venues',
  '/app/profile',
]);

function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function normalizeRouteToken(rawRoute: unknown): string | null {
  if (typeof rawRoute !== 'string') return null;
  const trimmed = rawRoute.trim();
  if (
    !trimmed ||
    trimmed.startsWith('//') ||
    trimmed.includes('://') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ||
    trimmed.includes('..')
  ) {
    return null;
  }

  const normalized = trimmed.replace(/^\/+/, '');
  const cleanPath = normalized.split('?')[0]?.split('#')[0] ?? '';
  if (!cleanPath || cleanPath.startsWith('dashboard') || cleanPath.startsWith('admin')) {
    return null;
  }

  const withAppPrefix =
    cleanPath === 'app' || cleanPath.startsWith('app/') ? `/${cleanPath}` : `/app/${cleanPath}`;

  if (ALLOWED_STATIC_PARTICIPANT_PATHS.has(withAppPrefix)) {
    return withAppPrefix;
  }

  const sessionMatch = /^(?:app\/)?(?:schedule|sessions)\/([^/]+)$/.exec(cleanPath);
  if (sessionMatch && isValidUuid(sessionMatch[1])) {
    return `/app/schedule/${encodeURIComponent(sessionMatch[1].trim())}`;
  }

  const announcementMatch = /^(?:app\/)?announcements\/([^/]+)$/.exec(cleanPath);
  if (announcementMatch && isValidUuid(announcementMatch[1])) {
    return `/app/announcements/${encodeURIComponent(announcementMatch[1].trim())}`;
  }

  const ticketMatch = /^(?:app\/)?(?:helpdesk|tickets)\/([^/]+)$/.exec(cleanPath);
  if (ticketMatch && ticketMatch[1] !== 'new' && isValidUuid(ticketMatch[1])) {
    return `/app/helpdesk/${encodeURIComponent(ticketMatch[1].trim())}`;
  }

  const surveyMatch = /^(?:app\/)?surveys\/([^/]+)$/.exec(cleanPath);
  if (surveyMatch && isValidUuid(surveyMatch[1])) {
    return `/app/surveys/${encodeURIComponent(surveyMatch[1].trim())}`;
  }

  const venueMatch = /^(?:app\/)?venues\/([^/]+)$/.exec(cleanPath);
  if (venueMatch && isValidUuid(venueMatch[1])) {
    return `/app/venues/${encodeURIComponent(venueMatch[1].trim())}`;
  }

  const certificateMatch = /^(?:app\/)?certificates\/([^/]+)$/.exec(cleanPath);
  if (certificateMatch && isValidUuid(certificateMatch[1])) {
    return `/app/certificates/${encodeURIComponent(certificateMatch[1].trim())}`;
  }

  if (/^(?:app\/)?(?:transport|venues)(?:\/|$)/.test(cleanPath)) return '/app/venues';
  if (/^(?:app\/)?(?:support|helpdesk|tickets)(?:\/|$)/.test(cleanPath)) return '/app/helpdesk';
  if (/^(?:app\/)?surveys(?:\/|$)/.test(cleanPath)) return '/app/surveys';
  if (/^(?:app\/)?certificates(?:\/|$)/.test(cleanPath)) return '/app/certificates';
  if (/^(?:app\/)?attendance(?:\/|$)/.test(cleanPath)) return '/app/attendance';
  if (/^(?:app\/)?announcements(?:\/|$)/.test(cleanPath)) return '/app/announcements';
  if (/^(?:app\/)?(?:schedule|sessions)(?:\/|$)/.test(cleanPath)) return '/app/schedule';
  if (/^(?:app\/)?notifications(?:\/|$)/.test(cleanPath)) return '/app/notifications';

  return null;
}

/**
 * Resolves a notification payload into a strictly allowlisted internal Participant PWA path.
 * Never returns external URLs or admin/staff routes.
 */
export function resolveSafeParticipantWebPath(params: {
  notificationId?: string;
  type: NotificationType;
  data?: Record<string, string | undefined>;
}): string {
  const data = params.data ?? {};

  const routeMatch = normalizeRouteToken(data.route);
  if (routeMatch) return routeMatch;

  const entityType = data.entityType?.trim().toLowerCase();
  const entityId = data.entityId?.trim();

  if (entityType === 'announcement') {
    return isValidUuid(entityId) ? `/app/announcements/${entityId}` : '/app/announcements';
  }
  if (entityType === 'session') {
    return isValidUuid(entityId) ? `/app/schedule/${entityId}` : '/app/schedule';
  }
  if (entityType === 'certificate') {
    return isValidUuid(entityId) ? `/app/certificates/${entityId}` : '/app/certificates';
  }
  if (entityType === 'support') {
    return isValidUuid(entityId) ? `/app/helpdesk/${entityId}` : '/app/helpdesk';
  }
  if (entityType === 'transport') {
    return '/app/venues';
  }
  if (entityType === 'survey') {
    return isValidUuid(entityId) ? `/app/surveys/${entityId}` : '/app/surveys';
  }

  if (params.type === 'ANNOUNCEMENT' && isValidUuid(data.announcementId)) {
    return `/app/announcements/${data.announcementId}`;
  }
  if (
    (params.type === 'SESSION_REMINDER' || params.type === 'SCHEDULE_UPDATE') &&
    isValidUuid(data.sessionId)
  ) {
    return `/app/schedule/${data.sessionId}`;
  }
  if (params.type === 'CERTIFICATE') {
    return isValidUuid(data.certificateId)
      ? `/app/certificates/${data.certificateId}`
      : '/app/certificates';
  }
  if (params.type === 'TRANSPORT_ALERT' || params.type === 'VENUE') {
    return '/app/venues';
  }
  if (params.type === 'SUPPORT_TICKET') {
    return isValidUuid(data.ticketId) ? `/app/helpdesk/${data.ticketId}` : '/app/helpdesk';
  }
  if (params.type === 'SURVEY_INVITE') {
    return isValidUuid(data.surveyId) ? `/app/surveys/${data.surveyId}` : '/app/surveys';
  }

  if (isValidUuid(params.notificationId)) {
    return `/app/notifications?notificationId=${params.notificationId}`;
  }

  return '/app/notifications';
}

function resolveHttpsWebOrigin(): string | null {
  const candidates = [
    env.PUBLIC_WEB_URL,
    ...env.CORS_ORIGINS,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed origin strings
    }
  }
  return null;
}

/**
 * Builds the FCM `webpush` message configuration for Participant Web App / PWA clients.
 * Only passes HTTPS `fcmOptions.link` when an HTTPS origin is configured (FCM v1 requirement);
 * always embeds the validated relative `webPath` in `notification.data` so the SW handles both
 * local dev HTTP localhost and HTTPS production seamlessly.
 */
export function buildWebPushConfig(params: {
  notificationId: string;
  title: string;
  body: string;
  type: NotificationType;
  priority: NotificationPriority;
  webPath: string;
  conferenceEditionId?: string | undefined;
}): WebpushConfig {
  const httpsOrigin = resolveHttpsWebOrigin();
  const safePath = params.webPath.startsWith('/app') ? params.webPath : '/app/notifications';

  return {
    headers: {
      Urgency: params.priority === 'URGENT' || params.priority === 'HIGH' ? 'high' : 'normal',
      TTL: '86400',
    },
    notification: {
      title: params.title,
      body: params.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: `notif-${params.notificationId}`,
      renotify: params.priority === 'URGENT' || params.priority === 'HIGH',
      requireInteraction: params.priority === 'URGENT',
      data: {
        notificationId: params.notificationId,
        type: params.type,
        webPath: safePath,
        ...(params.conferenceEditionId ? { conferenceEditionId: params.conferenceEditionId } : {}),
      },
    },
    ...(httpsOrigin
      ? {
          fcmOptions: {
            link: `${httpsOrigin}${safePath}`,
          },
        }
      : {}),
  };
}
