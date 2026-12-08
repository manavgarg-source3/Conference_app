export type DevicePlatform = 'ANDROID' | 'IOS' | 'WEB';

export type NotificationType =
  | 'ANNOUNCEMENT'
  | 'SCHEDULE_UPDATE'
  | 'SESSION_REMINDER'
  | 'TRANSPORT_ALERT'
  | 'SUPPORT_TICKET'
  | 'SURVEY_INVITE'
  | 'REGISTRATION'
  | 'CERTIFICATE'
  | 'VENUE'
  | 'EMERGENCY'
  | 'GENERAL';

export type NotificationPriority = 'NORMAL' | 'HIGH' | 'URGENT';

export interface DeviceTokenRecord {
  id: string;
  platform: DevicePlatform;
  deviceId: string | null;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: string;
  maskedToken: string;
}

export interface NotificationRecord {
  id: string;
  conferenceEditionId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  priority: NotificationPriority;
  data: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  conference?: {
    id: string;
    name: string;
    year?: number;
  } | null;
}

export interface NotificationStats {
  unreadCount: number;
}

export interface RegisterDevicePayload {
  token: string;
  platform: DevicePlatform;
  deviceName?: string;
  appVersion?: string;
  deviceId?: string;
}

export interface NotificationFilterParams {
  page?: number;
  unreadOnly?: boolean;
  conferenceEditionId?: string;
  type?: NotificationType;
  limit?: number;
}

export type NotificationCategory =
  | 'GENERAL'
  | 'IMPORTANT_ANNOUNCEMENT'
  | 'PROGRAMME_SCHEDULE'
  | 'SESSION_REMINDER'
  | 'REGISTRATION'
  | 'PAYMENT'
  | 'HELPDESK'
  | 'TRANSPORT'
  | 'VENUE'
  | 'CERTIFICATE'
  | 'SECURITY_ACCOUNT'
  | 'EMERGENCY'
  | 'CUSTOM';

export type AdminNotificationChannel = 'PUSH' | 'IN_APP' | 'EMAIL' | 'SMS';

export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'SENDING'
  | 'SENT'
  | 'PARTIALLY_FAILED'
  | 'FAILED'
  | 'CANCELLED';

export type TargetType =
  | 'ALL'
  | 'SPECIFIC_MEMBERS'
  | 'REGISTRATION_IDS'
  | 'ROLES'
  | 'TRACKS'
  | 'SESSIONS'
  | 'PARTICIPANT_CATEGORIES';

export interface TargetCriteria {
  targetType: TargetType;
  roles?: string[];
  membershipIds?: string[];
  registrationIds?: string[];
  trackIds?: string[];
  sessionIds?: string[];
  participantCategories?: string[];
  attendanceStatus?: string[];
  excludeMembershipIds?: string[];
  excludeOptedOut?: boolean;
}

export interface RecurringConfig {
  frequency: 'DAILY' | 'WEEKLY' | 'CUSTOM';
  intervalDays?: number;
  startDate: string;
  endDate?: string;
  maxExecutions?: number;
  executedCount?: number;
  isPaused?: boolean;
}

export interface CampaignRecord {
  id: string;
  conferenceEditionId: string;
  name: string;
  title: string;
  body: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  channels: AdminNotificationChannel[];
  actionButtonText: string | null;
  actionButtonUrl: string | null;
  mediaUrl: string | null;
  deepLink: string | null;
  targetCriteria: TargetCriteria;
  status: CampaignStatus;
  scheduledAt: string | null;
  timezone: string | null;
  recurringConfig: RecurringConfig | null;
  sentAt: string | null;
  completedAt: string | null;
  estimatedRecipients: number;
  actualRecipients: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    name: string;
    email: string;
  };
  template?: {
    id: string;
    name: string;
  } | null;
}

export interface CampaignOverviewStats {
  totalCampaigns: number;
  draftCampaigns: number;
  scheduledCampaigns: number;
  sendingCampaigns: number;
  sentCampaigns: number;
  failedCampaigns: number;
  cancelledCampaigns: number;
  totalTargetedParticipants: number;
  totalActiveDevices: number;
  overallDeliverySuccessRate: number;
  openOrReadRate: number;
  recentCampaigns: Array<{
    id: string;
    name: string;
    title: string;
    category: NotificationCategory;
    status: CampaignStatus;
    sentAt: string | null;
    createdAt: string;
    actualRecipients: number;
  }>;
  upcomingScheduled: Array<{
    id: string;
    name: string;
    title: string;
    scheduledAt: string;
    timezone: string | null;
    category: NotificationCategory;
    estimatedRecipients: number;
  }>;
}

export interface CampaignAnalytics {
  campaignId: string;
  name: string;
  status: CampaignStatus;
  targetedRecipients: number;
  eligibleRecipients: number;
  excludedRecipients: number;
  queuedDeliveries: number;
  providerAccepted: number;
  failedDeliveries: number;
  inAppReadCount: number;
  channels: AdminNotificationChannel[];
  channelBreakdown: Record<string, { sent: number; failed: number }>;
  recentDeliveries: Array<{
    id: string;
    recipientName: string;
    platform: string;
    status: string;
    fcmMessageId: string | null;
    failureMessage: string | null;
    lastAttemptAt: string | null;
  }>;
}

export interface AudiencePreviewResult {
  conferenceEditionId: string;
  estimatedEligible: number;
  estimatedActiveDevices: number;
  estimatedExcluded: number;
  exclusionBreakdown: {
    optedOut: number;
    inactiveMembership: number;
    manuallyExcluded: number;
    other: number;
  };
  sampleRecipients: Array<{
    membershipId: string;
    userId: string;
    registrationId: string;
    name: string;
    email: string;
    category: string | null;
    roles: string[];
    activeDeviceCount: number;
  }>;
}

export interface NotificationTemplateRecord {
  id: string;
  conferenceEditionId: string | null;
  name: string;
  description: string | null;
  category: NotificationCategory;
  title: string;
  body: string;
  defaultPriority: NotificationPriority;
  channels: AdminNotificationChannel[];
  deepLink: string | null;
  variables: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignInput {
  name: string;
  title: string;
  body: string;
  category?: NotificationCategory;
  priority?: NotificationPriority;
  channels?: AdminNotificationChannel[];
  actionButtonText?: string;
  actionButtonUrl?: string;
  imageUrl?: string;
  deepLinkRoute?: string;
  targetCriteria: TargetCriteria;
  scheduledAt?: string;
  timezone?: string;
  recurringConfig?: RecurringConfig;
  sendNow?: boolean;
}

export interface UpdateCampaignInput {
  name?: string;
  title?: string;
  body?: string;
  category?: NotificationCategory;
  priority?: NotificationPriority;
  channels?: AdminNotificationChannel[];
  actionButtonText?: string | null;
  actionButtonUrl?: string | null;
  imageUrl?: string | null;
  deepLinkRoute?: string | null;
  targetCriteria?: TargetCriteria;
  scheduledAt?: string | null;
  timezone?: string | null;
  recurringConfig?: RecurringConfig | null;
}

export interface CreateTemplateInput {
  name: string;
  description?: string;
  category?: NotificationCategory;
  title: string;
  body: string;
  channels?: AdminNotificationChannel[];
  variables?: string[];
}

export interface CampaignFilters {
  page?: number;
  limit?: number;
  status?: CampaignStatus;
  category?: NotificationCategory;
  search?: string;
}

export interface CampaignPage {
  items: CampaignRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SessionReminderSettingsSnapshot {
  settingKey: string;
  scope: 'conference_edition';
  conferenceEditionId: string;
  enabled: boolean;
  offsetMinutes: number;
  schedulerHealth: 'RUNNING' | 'STOPPED' | 'DEGRADED';
  lastSuccessfulProcessingAt: string | null;
  lastProcessingAttemptAt: string | null;
  lastError: string | null;
  updatedAt: string | null;
  updatedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  metrics: {
    periodDays: number;
    enqueuedCount: number;
    suppressedOrCancelledCount: number;
    duplicateEventsPreventedCount: number;
    failedDeliveriesCount: number;
  };
  recentAuditLogs: Array<{
    id: string;
    actorUserId: string | null;
    actorName: string | null;
    actorEmail: string | null;
    previousValue: boolean;
    newValue: boolean;
    reason: string | null;
    createdAt: string;
  }>;
}
