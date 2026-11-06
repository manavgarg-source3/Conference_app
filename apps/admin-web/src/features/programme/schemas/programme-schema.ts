import { z } from 'zod';
import type { SessionStatus, SessionType, SpeakerSessionRole } from '../api/programme-types';

export const sessionTypes: [SessionType, ...SessionType[]] = [
  'KEYNOTE',
  'WORKSHOP',
  'PANEL',
  'PRESENTATION',
  'DISCUSSION',
  'BREAK',
  'OTHER',
];

export const sessionStatuses: [SessionStatus, ...SessionStatus[]] = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'CANCELLED',
  'COMPLETED',
];

export const speakerRoles: [SpeakerSessionRole, ...SpeakerSessionRole[]] = [
  'KEYNOTE_SPEAKER',
  'PRESENTER',
  'PANELIST',
  'MODERATOR',
  'CO_SPEAKER',
  'OTHER',
];

export const createSessionFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(255, 'Title cannot exceed 255 characters'),
    shortDescription: z.string().trim().max(500).optional().or(z.literal('')),
    description: z.string().trim().max(10000).optional().or(z.literal('')),
    sessionType: z.enum(sessionTypes).default('PRESENTATION'),
    trackId: z.string().optional().or(z.literal('')),
    roomId: z.string().optional().or(z.literal('')),
    sessionDate: z
      .string()
      .trim()
      .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
        message: 'Date must be YYYY-MM-DD',
      })
      .optional()
      .or(z.literal('')),
    startTime: z.string().optional().or(z.literal('')),
    endTime: z.string().optional().or(z.literal('')),
    timezone: z.string().optional().or(z.literal('')),
    status: z.enum(sessionStatuses).default('DRAFT'),
    displayOrder: z.coerce.number().int().min(0).default(0),
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return data.endTime > data.startTime;
      }
      return true;
    },
    {
      message: 'End time must be after start time',
      path: ['endTime'],
    },
  );

export const createTrackFormSchema = z.object({
  name: z.string().trim().min(1, 'Track name is required').max(200, 'Track name cannot exceed 200 characters'),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const createVenueFormSchema = z.object({
  name: z.string().trim().min(1, 'Venue name is required').max(200, 'Venue name cannot exceed 200 characters'),
  address: z.string().trim().max(2000).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const createRoomFormSchema = z.object({
  name: z.string().trim().min(1, 'Room name is required').max(200, 'Room name cannot exceed 200 characters'),
  roomCode: z.string().trim().min(1, 'Room code is required').max(64, 'Room code cannot exceed 64 characters'),
  capacity: z.coerce
    .number()
    .int()
    .positive('Capacity must be a positive integer')
    .optional()
    .or(z.literal(''))
    .or(z.nan()),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const assignSpeakerFormSchema = z.object({
  speakerProfileId: z.string().min(1, 'Please select a speaker'),
  role: z.enum(speakerRoles).default('PRESENTER'),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isModerator: z.boolean().default(false),
});

export type CreateSessionFormData = z.infer<typeof createSessionFormSchema>;
export type CreateTrackFormData = z.infer<typeof createTrackFormSchema>;
export type CreateVenueFormData = z.infer<typeof createVenueFormSchema>;
export type CreateRoomFormData = z.infer<typeof createRoomFormSchema>;
export type AssignSpeakerFormData = z.infer<typeof assignSpeakerFormSchema>;

