import { z } from 'zod';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS_LIST,
  CAMPAIGN_STATUSES,
} from './notification.constants.js';

export const registerDeviceTokenSchema = z.object({
  token: z.string().trim().min(10, 'FCM token must be at least 10 characters').max(512),
  platform: z.enum(['ANDROID', 'IOS', 'WEB']).default('ANDROID'),
  deviceId: z.string().trim().max(128).optional(),
  deviceName: z.string().trim().max(128).optional(),
  appVersion: z.string().trim().max(64).optional(),
});

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z
    .enum([
      'ANNOUNCEMENT',
      'SCHEDULE_UPDATE',
      'SESSION_REMINDER',
      'TRANSPORT_ALERT',
      'SUPPORT_TICKET',
      'GENERAL',
      'SURVEY_INVITE',
      'REGISTRATION',
      'CERTIFICATE',
      'VENUE',
      'EMERGENCY',
    ])
    .optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  conferenceEditionId: z.string().uuid().optional(),
});

export const notificationIdParamSchema = z.object({
  id: z.string().uuid('Invalid notification ID format'),
});

export const deviceIdParamSchema = z.object({
  deviceId: z.string().trim().min(1, 'Device identifier is required').max(128),
});

export const targetCriteriaSchema = z.object({
  targetType: z.enum([
    'ALL',
    'SPECIFIC_MEMBERS',
    'REGISTRATION_IDS',
    'ROLES',
    'TRACKS',
    'SESSIONS',
    'PARTICIPANT_CATEGORIES',
  ]),
  roles: z.array(z.string().trim()).optional(),
  membershipIds: z.array(z.string().uuid()).optional(),
  registrationIds: z.array(z.string().trim()).optional(),
  trackIds: z.array(z.string().uuid()).optional(),
  sessionIds: z.array(z.string().uuid()).optional(),
  participantCategories: z.array(z.string().trim()).optional(),
  attendanceStatus: z.array(z.string().trim()).optional(),
  excludeMembershipIds: z.array(z.string().uuid()).optional(),
  excludeOptedOut: z.boolean().default(true),
});

export const recurringConfigSchema = z.object({
  frequency: z.enum(['DAILY', 'WEEKLY', 'CUSTOM']),
  intervalDays: z.number().int().min(1).max(365).optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional(),
  maxExecutions: z.number().int().min(1).max(100).optional(),
  isPaused: z.boolean().optional(),
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, 'Campaign name must be at least 2 characters').max(128),
  title: z.string().trim().min(1, 'Notification title is required').max(128),
  body: z.string().trim().min(1, 'Notification body is required').max(4000),
  category: z.enum(NOTIFICATION_CATEGORIES).default('GENERAL'),
  priority: z.enum(['NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  channels: z.array(z.enum(NOTIFICATION_CHANNELS_LIST)).min(1, 'At least one channel is required').default(['PUSH', 'IN_APP']),
  actionButtonText: z.string().trim().max(64).optional(),
  actionButtonUrl: z.string().trim().max(512).optional(),
  imageUrl: z.string().trim().url('Invalid image URL format').max(1024).optional().or(z.literal('')),
  deepLinkRoute: z.string().trim().max(256).optional(),
  targetCriteria: targetCriteriaSchema,
  scheduledAt: z.string().datetime().optional(),
  timezone: z.string().trim().max(64).optional(),
  recurringConfig: recurringConfigSchema.optional(),
  sendNow: z.boolean().optional().default(false),
});

export const updateCampaignSchema = z.object({
  name: z.string().trim().min(2).max(128).optional(),
  title: z.string().trim().min(1).max(128).optional(),
  body: z.string().trim().min(1).max(4000).optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  priority: z.enum(['NORMAL', 'HIGH', 'URGENT']).optional(),
  channels: z.array(z.enum(NOTIFICATION_CHANNELS_LIST)).min(1).optional(),
  actionButtonText: z.string().trim().max(64).nullable().optional(),
  actionButtonUrl: z.string().trim().max(512).nullable().optional(),
  imageUrl: z.string().trim().url().max(1024).nullable().optional().or(z.literal('')),
  deepLinkRoute: z.string().trim().max(256).nullable().optional(),
  targetCriteria: targetCriteriaSchema.optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  timezone: z.string().trim().max(64).nullable().optional(),
  recurringConfig: recurringConfigSchema.nullable().optional(),
});

export const scheduleCampaignSchema = z.object({
  scheduledAt: z.string().datetime(),
  timezone: z.string().trim().max(64).optional(),
  recurringConfig: recurringConfigSchema.optional(),
});

export const audiencePreviewSchema = z.object({
  targetCriteria: targetCriteriaSchema,
  sampleLimit: z.coerce.number().int().min(1).max(100).default(10),
});

export const testSendCampaignSchema = z.object({
  title: z.string().trim().min(1).max(128),
  body: z.string().trim().min(1).max(4000),
  category: z.enum(NOTIFICATION_CATEGORIES).default('GENERAL'),
  priority: z.enum(['NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  deepLinkRoute: z.string().trim().max(256).optional(),
  actionButtonText: z.string().trim().max(64).optional(),
  actionButtonUrl: z.string().trim().max(512).optional(),
});

export const createTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Template name must be at least 2 characters').max(128),
  description: z.string().trim().max(512).optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).default('GENERAL'),
  title: z.string().trim().min(1, 'Title is required').max(128),
  body: z.string().trim().min(1, 'Body is required').max(4000),
  variables: z.array(z.string().trim()).default([]),
  channels: z.array(z.enum(NOTIFICATION_CHANNELS_LIST)).default(['PUSH', 'IN_APP']),
});

export const updateTemplateSchema = z.object({
  name: z.string().trim().min(2).max(128).optional(),
  description: z.string().trim().max(512).nullable().optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  title: z.string().trim().min(1).max(128).optional(),
  body: z.string().trim().min(1).max(4000).optional(),
  variables: z.array(z.string().trim()).optional(),
  channels: z.array(z.enum(NOTIFICATION_CHANNELS_LIST)).optional(),
});

export const listCampaignsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  search: z.string().trim().optional(),
});

export const sessionReminderSettingsQuerySchema = z.object({
  periodDays: z.coerce.number().int().optional(),
});

export const updateSessionReminderSettingsSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});
