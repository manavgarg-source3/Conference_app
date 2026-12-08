export interface AndroidChannelConfig {
  id: string;
  name: string;
  description: string;
  importance: 'DEFAULT' | 'HIGH' | 'MAX';
  vibration: boolean;
  sound?: string;
}

export const NOTIFICATION_CHANNELS: Record<string, AndroidChannelConfig> = {
  ANNOUNCEMENTS: {
    id: 'conference_announcements',
    name: 'Announcements',
    description: 'Official conference broadcasts, emergency updates, and urgent alerts',
    importance: 'HIGH',
    vibration: true,
  },
  SCHEDULE_UPDATES: {
    id: 'schedule_updates',
    name: 'Schedule Updates',
    description: 'Session timing changes, room reassignments, and cancellations',
    importance: 'HIGH',
    vibration: true,
  },
  SESSION_REMINDERS: {
    id: 'session_reminders',
    name: 'Session Reminders',
    description: 'Receive reminders 5 minutes before your bookmarked sessions start.',
    importance: 'HIGH',
    vibration: true,
  },
  TRANSPORT_ALERTS: {
    id: 'transport_alerts',
    name: 'Transport & Logistics',
    description: 'Shuttle bus departures, delays, and parking notices',
    importance: 'HIGH',
    vibration: true,
  },
  SUPPORT_TICKETS: {
    id: 'support_updates',
    name: 'Help & Support',
    description: 'Replies and status changes on your support tickets',
    importance: 'DEFAULT',
    vibration: true,
  },
  GENERAL: {
    id: 'general_notifications',
    name: 'General Updates',
    description: 'General conference news and system notifications',
    importance: 'HIGH',
    vibration: false,
  },
};

/**
 * Returns the appropriate Android channel ID for a notification type
 */
export function getChannelIdForType(type: string): string {
  switch (type) {
    case 'ANNOUNCEMENT':
      return NOTIFICATION_CHANNELS.ANNOUNCEMENTS.id;
    case 'SCHEDULE_UPDATE':
      return NOTIFICATION_CHANNELS.SCHEDULE_UPDATES.id;
    case 'SESSION_REMINDER':
      return NOTIFICATION_CHANNELS.SESSION_REMINDERS.id;
    case 'TRANSPORT_ALERT':
      return NOTIFICATION_CHANNELS.TRANSPORT_ALERTS.id;
    case 'SUPPORT_TICKET':
      return NOTIFICATION_CHANNELS.SUPPORT_TICKETS.id;
    case 'SURVEY_INVITE':
    case 'GENERAL':
    default:
      return NOTIFICATION_CHANNELS.GENERAL.id;
  }
}
