import type { ParticipantNotificationItem } from '../api/participant-notifications';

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

export type DeepLinkResolution =
  | {
      status: 'resolved';
      href: string;
      label: string;
      isPlannedFallback?: boolean;
    }
  | {
      status: 'blocked';
      reason: string;
    }
  | {
      status: 'none';
    };

function readString(
  source: Record<string, unknown> | null | undefined,
  key: string,
): string | undefined {
  const val = source?.[key];
  return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}

export function isValidUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

function resolveSafeAppRoute(rawRoute: string): { href: string; isPlannedFallback?: boolean } | null {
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

  // Reject admin/staff paths immediately
  if (cleanPath.startsWith('dashboard') || cleanPath.startsWith('admin')) {
    return null;
  }

  // Exact /app/* routes
  const withAppPrefix = cleanPath.startsWith('app/') || cleanPath === 'app' ? `/${cleanPath}` : `/app/${cleanPath}`;
  if (ALLOWED_STATIC_PARTICIPANT_PATHS.has(withAppPrefix)) {
    const isPlannedFallback = withAppPrefix === '/app/certificates';
    return { href: withAppPrefix, ...(isPlannedFallback ? { isPlannedFallback: true } : {}) };
  }

  // Backend canonical session/schedule routes: "sessions/:uuid", "schedule/:uuid", "/app/schedule/:uuid"
  const sessionMatch = /^(?:app\/)?(?:schedule|sessions)\/([^/]+)$/.exec(cleanPath);
  if (sessionMatch) {
    return isValidUuid(sessionMatch[1])
      ? { href: `/app/schedule/${encodeURIComponent(sessionMatch[1])}` }
      : null;
  }

  // Backend canonical announcement routes: "announcements/:uuid", "/app/announcements/:uuid"
  const announcementMatch = /^(?:app\/)?announcements\/([^/]+)$/.exec(cleanPath);
  if (announcementMatch) {
    return isValidUuid(announcementMatch[1])
      ? { href: `/app/announcements/${encodeURIComponent(announcementMatch[1])}` }
      : null;
  }

  // Helpdesk ticket routes: "tickets/:uuid", "helpdesk/:uuid", "/app/helpdesk/:uuid"
  const ticketMatch = /^(?:app\/)?(?:helpdesk|tickets)\/([^/]+)$/.exec(cleanPath);
  if (ticketMatch && ticketMatch[1] !== 'new') {
    return isValidUuid(ticketMatch[1])
      ? { href: `/app/helpdesk/${encodeURIComponent(ticketMatch[1])}` }
      : null;
  }

  // Survey routes: "surveys/:uuid", "/app/surveys/:uuid"
  const surveyMatch = /^(?:app\/)?surveys\/([^/]+)$/.exec(cleanPath);
  if (surveyMatch) {
    return isValidUuid(surveyMatch[1])
      ? { href: `/app/surveys/${encodeURIComponent(surveyMatch[1])}` }
      : null;
  }

  // Venue routes: "venues/:uuid", "/app/venues/:uuid"
  const venueMatch = /^(?:app\/)?venues\/([^/]+)$/.exec(cleanPath);
  if (venueMatch) {
    return isValidUuid(venueMatch[1])
      ? { href: `/app/venues/${encodeURIComponent(venueMatch[1])}` }
      : null;
  }

  // Canonical prefixes ("transport/*", "support/*", "tickets/*", "surveys/*", "certificates/*")
  if (/^(?:app\/)?(?:transport|venues)(?:\/|$)/.test(cleanPath)) {
    return { href: '/app/venues' };
  }
  if (/^(?:app\/)?(?:support|helpdesk|tickets)(?:\/|$)/.test(cleanPath)) {
    return { href: '/app/helpdesk' };
  }
  if (/^(?:app\/)?surveys(?:\/|$)/.test(cleanPath)) {
    return { href: '/app/surveys' };
  }
  if (/^(?:app\/)?certificates(?:\/|$)/.test(cleanPath)) {
    return { href: '/app/certificates', isPlannedFallback: true };
  }

  return null;
}

export function resolveNotificationDeepLink(
  notification: Pick<ParticipantNotificationItem, 'conferenceEditionId' | 'type' | 'data'>,
  activeConferenceId: string | undefined,
): DeepLinkResolution {
  const data = notification.data ?? {};
  const payloadEditionId =
    notification.conferenceEditionId ?? readString(data, 'conferenceEditionId');

  // Cross-edition isolation check
  if (payloadEditionId && activeConferenceId && payloadEditionId !== activeConferenceId) {
    return {
      status: 'blocked',
      reason: 'This notification belongs to another conference edition.',
    };
  }
  if (payloadEditionId && !isValidUuid(payloadEditionId)) {
    return {
      status: 'blocked',
      reason: 'Malformed conference edition reference in notification payload.',
    };
  }

  // Reject arbitrary external or untrusted actionButtonUrl values
  const actionUrl = readString(data, 'actionButtonUrl');
  if (actionUrl) {
    const safeInternal = resolveSafeAppRoute(actionUrl);
    if (!safeInternal) {
      return {
        status: 'blocked',
        reason: 'External or untrusted action links cannot be opened automatically.',
      };
    }
    return {
      status: 'resolved',
      href: safeInternal.href,
      label: readString(data, 'actionButtonText') ?? 'Open destination',
      ...(safeInternal.isPlannedFallback ? { isPlannedFallback: true } : {}),
    };
  }

  const routeField = readString(data, 'route');
  if (routeField) {
    const safeRoute = resolveSafeAppRoute(routeField);
    if (!safeRoute) {
      return {
        status: 'blocked',
        reason: 'Destination route in notification is invalid or not permitted.',
      };
    }
    return {
      status: 'resolved',
      href: safeRoute.href,
      label:
        readString(data, 'actionButtonText') ??
        (safeRoute.href.startsWith('/app/announcements/')
          ? 'View Announcement'
          : safeRoute.href.startsWith('/app/schedule/')
            ? 'View Session Details'
            : 'Open destination'),
      ...(safeRoute.isPlannedFallback ? { isPlannedFallback: true } : {}),
    };
  }

  const entityType = readString(data, 'entityType')?.toLowerCase();
  const entityId = readString(data, 'entityId');
  const rawAnnouncementId =
    readString(data, 'announcementId') ?? (entityType === 'announcement' ? entityId : undefined);
  const rawSessionId =
    readString(data, 'sessionId') ?? (entityType === 'session' ? entityId : undefined);
  const rawSpeakerId =
    readString(data, 'speakerId') ?? (entityType === 'speaker' ? entityId : undefined);

  // Reject malformed entity IDs cleanly
  if (
    (rawAnnouncementId !== undefined && !isValidUuid(rawAnnouncementId)) ||
    (rawSessionId !== undefined && !isValidUuid(rawSessionId)) ||
    (rawSpeakerId !== undefined && !isValidUuid(rawSpeakerId))
  ) {
    return {
      status: 'blocked',
      reason: 'Notification destination identifier is malformed.',
    };
  }

  const targetScreen = readString(data, 'targetScreen')?.toUpperCase();
  if (targetScreen && (targetScreen.startsWith('ADMIN_') || targetScreen.startsWith('STAFF_'))) {
    return {
      status: 'blocked',
      reason: 'Administrative staff shortcuts are not accessible from the participant inbox.',
    };
  }

  // Type & target mapping aligned with mobile NotificationNavigationService
  if (
    notification.type === 'ANNOUNCEMENT' ||
    targetScreen === 'ANNOUNCEMENTS' ||
    targetScreen === 'ANNOUNCEMENT_DETAIL' ||
    entityType === 'announcement'
  ) {
    if (rawAnnouncementId) {
      return {
        status: 'resolved',
        href: `/app/announcements/${encodeURIComponent(rawAnnouncementId)}`,
        label: 'View Announcement',
      };
    }
    return {
      status: 'resolved',
      href: '/app/announcements',
      label: 'View Announcements',
    };
  }

  if (
    notification.type === 'SCHEDULE_UPDATE' ||
    notification.type === 'SESSION_REMINDER' ||
    targetScreen === 'SCHEDULE' ||
    targetScreen === 'SESSION_DETAIL' ||
    entityType === 'session'
  ) {
    if (rawSessionId) {
      return {
        status: 'resolved',
        href: `/app/schedule/${encodeURIComponent(rawSessionId)}`,
        label: 'View Session Details',
      };
    }
    return {
      status: 'resolved',
      href: '/app/schedule',
      label: 'View Programme',
    };
  }

  if (rawSpeakerId || targetScreen === 'PEOPLE' || targetScreen === 'SPEAKERS') {
    return {
      status: 'resolved',
      href: rawSpeakerId ? `/app/people?speaker=${encodeURIComponent(rawSpeakerId)}` : '/app/people',
      label: 'View Speakers',
    };
  }

  if (notification.type === 'REGISTRATION' || targetScreen === 'ATTENDANCE') {
    return {
      status: 'resolved',
      href: '/app/attendance',
      label: 'View Digital Pass',
    };
  }

  if (notification.type === 'CERTIFICATE' || targetScreen === 'CERTIFICATES') {
    return {
      status: 'resolved',
      href: '/app/certificates',
      label: 'View Certificates',
      isPlannedFallback: true,
    };
  }

  if (notification.type === 'SUPPORT_TICKET' || targetScreen === 'HELPDESK') {
    const ticketId =
      readString(data, 'ticketId') ?? (entityType === 'ticket' ? entityId : undefined);
    if (ticketId && isValidUuid(ticketId)) {
      return {
        status: 'resolved',
        href: `/app/helpdesk/${encodeURIComponent(ticketId)}`,
        label: 'View Support Ticket',
      };
    }
    return {
      status: 'resolved',
      href: '/app/helpdesk',
      label: 'Open Help & Support',
    };
  }

  if (notification.type === 'SURVEY_INVITE' || targetScreen === 'SURVEYS') {
    const surveyId =
      readString(data, 'surveyId') ?? (entityType === 'survey' ? entityId : undefined);
    if (surveyId && isValidUuid(surveyId)) {
      return {
        status: 'resolved',
        href: `/app/surveys/${encodeURIComponent(surveyId)}`,
        label: 'Take Survey',
      };
    }
    return {
      status: 'resolved',
      href: '/app/surveys',
      label: 'Open Feedback & Surveys',
    };
  }

  if (
    notification.type === 'TRANSPORT_ALERT' ||
    notification.type === 'VENUE' ||
    targetScreen === 'VENUES'
  ) {
    return {
      status: 'resolved',
      href: '/app/venues',
      label: 'Open Venue & Logistics',
    };
  }

  if (targetScreen === 'HOME' || targetScreen === 'CONFERENCE_HUB') {
    return {
      status: 'resolved',
      href: '/app',
      label: 'Go to Conference Hub',
    };
  }

  return { status: 'none' };
}
