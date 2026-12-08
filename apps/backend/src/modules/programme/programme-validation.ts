import { z } from 'zod';
import type { SessionStatus, SessionType, SpeakerSessionRole } from '../../generated/prisma/client.js';

export const SESSION_TYPES: readonly [SessionType, ...SessionType[]] = [
  'KEYNOTE',
  'WORKSHOP',
  'PANEL',
  'PRESENTATION',
  'DISCUSSION',
  'BREAK',
  'OTHER',
];

export const SESSION_STATUSES: readonly [SessionStatus, ...SessionStatus[]] = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'CANCELLED',
  'COMPLETED',
];

export const SPEAKER_SESSION_ROLES: readonly [SpeakerSessionRole, ...SpeakerSessionRole[]] = [
  'KEYNOTE_SPEAKER',
  'PRESENTER',
  'PANELIST',
  'MODERATOR',
  'CO_SPEAKER',
  'OTHER',
];

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// Tracks
export const createTrackSchema = z.object({
  name: z.string().trim().min(1, 'Track name is required').max(200, 'Track name cannot exceed 200 characters'),
  description: z.string().trim().max(2000).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateTrackSchema = createTrackSchema.partial();

// Venues
export const createVenueSchema = z.object({
  name: z.string().trim().min(1, 'Venue name is required').max(200, 'Venue name cannot exceed 200 characters'),
  address: z.string().trim().max(2000).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateVenueSchema = createVenueSchema.partial();

// Rooms
export const createRoomSchema = z.object({
  name: z.string().trim().min(1, 'Room name is required').max(200, 'Room name cannot exceed 200 characters'),
  roomCode: z.string().trim().min(1, 'Room code is required').max(64, 'Room code cannot exceed 64 characters'),
  capacity: z.coerce.number().int().positive('Capacity must be a positive integer').nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateRoomSchema = createRoomSchema.partial();

// Sessions
export const createSessionSchema = z.object({
  title: z.string().trim().min(1, 'Session title is required').max(255, 'Session title cannot exceed 255 characters'),
  shortDescription: z.string().trim().max(500).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  sessionType: z.enum(SESSION_TYPES).default('PRESENTATION'),
  trackId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Session date must be in YYYY-MM-DD format').nullable().optional(),
  startTime: z.string().datetime({ offset: true }).nullable().optional(),
  endTime: z.string().datetime({ offset: true }).nullable().optional(),
  timezone: z.string().trim().max(64).refine((tz) => !tz || isValidIanaTimezone(tz), {
    message: 'Timezone must be a valid IANA timezone name',
  }).optional(),
  status: z.enum(SESSION_STATUSES).default('DRAFT'),
  displayOrder: z.coerce.number().int().min(0).default(0),
}).refine(
  (data) => {
    if (data.startTime && data.endTime) {
      return new Date(data.endTime).getTime() > new Date(data.startTime).getTime();
    }
    return true;
  },
  {
    message: 'Session end time must be after start time',
    path: ['endTime'],
  },
);

export const updateSessionSchema = z.object({
  title: z.string().trim().min(1, 'Session title is required').max(255).optional(),
  shortDescription: z.string().trim().max(500).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  sessionType: z.enum(SESSION_TYPES).optional(),
  trackId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Session date must be in YYYY-MM-DD format').nullable().optional(),
  startTime: z.string().datetime({ offset: true }).nullable().optional(),
  endTime: z.string().datetime({ offset: true }).nullable().optional(),
  timezone: z.string().trim().max(64).refine((tz) => !tz || isValidIanaTimezone(tz), {
    message: 'Timezone must be a valid IANA timezone name',
  }).optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
}).refine(
  (data) => {
    if (data.startTime && data.endTime) {
      return new Date(data.endTime).getTime() > new Date(data.startTime).getTime();
    }
    return true;
  },
  {
    message: 'Session end time must be after start time',
    path: ['endTime'],
  },
);

export const transitionSessionStatusSchema = z.object({
  status: z.enum(SESSION_STATUSES, { message: 'Invalid session status' }),
  reason: z.string().trim().max(500).optional(),
});

export const schedulePublishSchema = z.object({
  scheduledPublishAt: z.string().datetime({
    offset: true,
    message: 'Scheduled publish time must be a valid ISO timestamp with timezone offset',
  }),
});

export const unpublishSessionSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const PUBLISH_JOB_STATUSES = ['NONE', 'PENDING', 'PROCESSING', 'FAILED'] as const;

// Speaker Assignments
export const assignSpeakerSchema = z.object({
  speakerProfileId: z.string().uuid('Valid speakerProfileId is required'),
  role: z.enum(SPEAKER_SESSION_ROLES).default('PRESENTER'),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isModerator: z.boolean().default(false),
});

export const updateSpeakerAssignmentSchema = z.object({
  role: z.enum(SPEAKER_SESSION_ROLES).optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isModerator: z.boolean().optional(),
});

// Directory & Filter queries
export const sessionDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  trackId: z.string().uuid().optional(),
  venueId: z.string().uuid().optional(),
  roomId: z.string().uuid().optional(),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(SESSION_STATUSES).optional(),
  sessionType: z.enum(SESSION_TYPES).optional(),
  publishJobStatus: z.enum(PUBLISH_JOB_STATUSES).optional(),
});

export const scheduleQuerySchema = z.object({
  groupBy: z.enum(['date', 'track', 'room']).default('date'),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  trackId: z.string().uuid().optional(),
  status: z.enum(SESSION_STATUSES).optional(),
});

export const DELAY_SCOPES = [
  'UPCOMING_FROM_NOW',
  'FROM_SESSION',
  'ALL_ON_DATE',
  'ALL_ACTIVE',
] as const;

export const applySessionDelaySchema = z.object({
  delayMinutes: z.coerce
    .number()
    .int()
    .min(1, 'Delay must be at least 1 minute')
    .max(720, 'Delay cannot exceed 720 minutes (12 hours)'),
  scope: z.enum(DELAY_SCOPES).default('UPCOMING_FROM_NOW'),
  fromSessionId: z.string().uuid().optional(),
  sessionDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().trim().max(300).optional(),
}).refine(
  (data) => data.scope !== 'FROM_SESSION' || Boolean(data.fromSessionId),
  { message: 'fromSessionId is required when scope is FROM_SESSION', path: ['fromSessionId'] }
).refine(
  (data) => data.scope !== 'ALL_ON_DATE' || Boolean(data.sessionDate),
  { message: 'sessionDate is required when scope is ALL_ON_DATE', path: ['sessionDate'] }
);

export type ParsedCreateTrack = z.infer<typeof createTrackSchema>;
export type ParsedUpdateTrack = z.infer<typeof updateTrackSchema>;
export type ParsedCreateVenue = z.infer<typeof createVenueSchema>;
export type ParsedUpdateVenue = z.infer<typeof updateVenueSchema>;
export type ParsedCreateRoom = z.infer<typeof createRoomSchema>;
export type ParsedUpdateRoom = z.infer<typeof updateRoomSchema>;
export type ParsedCreateSession = z.infer<typeof createSessionSchema>;
export type ParsedUpdateSession = z.infer<typeof updateSessionSchema>;
export type ParsedTransitionSessionStatus = z.infer<typeof transitionSessionStatusSchema>;
export type ParsedSchedulePublish = z.infer<typeof schedulePublishSchema>;
export type ParsedUnpublishSession = z.infer<typeof unpublishSessionSchema>;
export type ParsedAssignSpeaker = z.infer<typeof assignSpeakerSchema>;
export type ParsedUpdateSpeakerAssignment = z.infer<typeof updateSpeakerAssignmentSchema>;
export type ParsedSessionDirectoryQuery = z.infer<typeof sessionDirectoryQuerySchema>;
export type ParsedScheduleQuery = z.infer<typeof scheduleQuerySchema>;
export type ParsedApplySessionDelay = z.infer<typeof applySessionDelaySchema>;

