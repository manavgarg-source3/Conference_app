import type {
  DevicePlatform,
  NotificationType,
  NotificationPriority,
  NotificationDeliveryStatus,
  OutboxStatus,
  NotificationCategory,
  NotificationChannel,
  CampaignStatus,
} from '../../generated/prisma/client.js';

export type {
  DevicePlatform,
  NotificationType,
  NotificationPriority,
  NotificationDeliveryStatus,
  OutboxStatus,
  NotificationCategory,
  NotificationChannel,
  CampaignStatus,
};

export type NotificationEntityType = 'announcement' | 'session' | 'transport' | 'support' | 'campaign' | 'general';

export interface PushNotificationPayload {
  notificationId: string;
  type: NotificationType;
  conferenceEditionId?: string;
  campaignId?: string;
  entityType: NotificationEntityType;
  entityId?: string;
  route?: string;
  actionButtonText?: string;
  actionButtonUrl?: string;
  sentAt: string;
  schemaVersion: '1.0';
  [key: string]: string | undefined;
}

export interface RegisterDeviceInput {
  token: string;
  platform?: DevicePlatform;
  deviceId?: string | undefined;
  deviceName?: string | undefined;
  appVersion?: string | undefined;
}

export interface DeviceTokenSummary {
  id: string;
  platform: DevicePlatform;
  deviceId: string | null;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: string;
  maskedToken: string;
}

export interface NotificationItem {
  id: string;
  conferenceEditionId: string | null;
  campaignId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  priority: NotificationPriority;
  readAt: string | null;
  createdAt: string;
  conference?: {
    id: string;
    name: string;
    editionCode?: string;
  } | null;
}

export interface ListNotificationsQuery {
  page?: number;
  limit?: number;
  type?: NotificationType | undefined;
  unreadOnly?: boolean | undefined;
  conferenceEditionId?: string | undefined;
}

export interface PaginatedNotifications {
  items: NotificationItem[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TargetCriteria {
  targetType: 'ALL' | 'SPECIFIC_MEMBERS' | 'REGISTRATION_IDS' | 'ROLES' | 'TRACKS' | 'SESSIONS' | 'PARTICIPANT_CATEGORIES';
  roles?: string[] | undefined;
  membershipIds?: string[] | undefined;
  registrationIds?: string[] | undefined;
  trackIds?: string[] | undefined;
  sessionIds?: string[] | undefined;
  participantCategories?: string[] | undefined;
  attendanceStatus?: string[] | undefined;
  excludeMembershipIds?: string[] | undefined;
  excludeOptedOut?: boolean | undefined;
}

export interface RecurringConfig {
  frequency: 'DAILY' | 'WEEKLY' | 'CUSTOM';
  intervalDays?: number | undefined;
  startDate: string;
  endDate?: string | undefined;
  maxExecutions?: number | undefined;
  executedCount?: number | undefined;
  isPaused?: boolean | undefined;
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
    category?: string | null;
    roles: string[];
    activeDeviceCount: number;
  }>;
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
  channels: NotificationChannel[];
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
