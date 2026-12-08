export const NOTIFICATION_CHANNELS = {
  ANNOUNCEMENTS: 'conference_announcements',
  SCHEDULE: 'schedule_updates',
  REMINDERS: 'session_reminders',
  TRANSPORT: 'transport_alerts',
  SUPPORT: 'support_updates',
  GENERAL: 'general_notifications',
} as const;

export type NotificationChannelId = (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

export const NOTIFICATION_LIMITS = {
  MAX_MULTICAST_TOKENS: 500,
  MAX_RETRIES: 5,
  BASE_RETRY_DELAY_MS: 2000,
  MAX_RETRY_DELAY_MS: 60000,
  LEASE_DURATION_MS: 60000, // 1 minute worker lease lock
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  MAX_AUDIENCE_PREVIEW_LIMIT: 50,
  SCHEDULER_INTERVAL_MS: 15000, // 15 seconds
  OUTBOX_POLL_INTERVAL_MS: 10000, // 10 seconds
} as const;

export const NOTIFICATION_CATEGORIES = [
  'GENERAL',
  'IMPORTANT_ANNOUNCEMENT',
  'PROGRAMME_SCHEDULE',
  'SESSION_REMINDER',
  'REGISTRATION',
  'PAYMENT',
  'HELPDESK',
  'TRANSPORT',
  'VENUE',
  'CERTIFICATE',
  'SECURITY_ACCOUNT',
  'EMERGENCY',
  'CUSTOM',
] as const;

export type NotificationCategoryType = (typeof NOTIFICATION_CATEGORIES)[number];

export const NOTIFICATION_CHANNELS_LIST = ['PUSH', 'IN_APP', 'EMAIL', 'SMS'] as const;
export type NotificationChannelType = (typeof NOTIFICATION_CHANNELS_LIST)[number];

export const CAMPAIGN_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'SENDING',
  'SENT',
  'PARTIALLY_FAILED',
  'FAILED',
  'CANCELLED',
] as const;

export type CampaignStatusType = (typeof CAMPAIGN_STATUSES)[number];

export const TEMPLATE_VARIABLES = [
  'participantName',
  'conferenceName',
  'sessionName',
  'sessionTime',
  'venue',
  'ticketReference',
  'category',
] as const;

export const NOTIFICATION_CHANNEL_NAMES: Record<NotificationChannelId, { name: string; description: string }> = {
  conference_announcements: {
    name: 'Conference Announcements',
    description: 'Broadcasts, important updates, and urgent alerts from conference organizers',
  },
  schedule_updates: {
    name: 'Schedule & Programme Updates',
    description: 'Session timing changes, room reassignments, and speaker announcements',
  },
  session_reminders: {
    name: 'Session Reminders',
    description: 'Receive reminders 5 minutes before your bookmarked sessions start.',
  },
  transport_alerts: {
    name: 'Transport & Logistics',
    description: 'Shuttle arrivals, vehicle changes, and airport transfer status updates',
  },
  support_updates: {
    name: 'Helpdesk & Support Updates',
    description: 'Staff responses and resolution status updates on your support tickets',
  },
  general_notifications: {
    name: 'General Notifications',
    description: 'General conference notifications and administrative alerts',
  },
};
