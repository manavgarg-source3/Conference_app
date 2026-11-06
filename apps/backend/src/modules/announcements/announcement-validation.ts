import { z } from 'zod';

export const announcementPriorities = ['NORMAL', 'IMPORTANT', 'URGENT'] as const;
export const announcementStatuses = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'CANCELLED'] as const;
export const announcementAudiences = ['ALL_MEMBERS', 'PARTICIPANTS', 'SPEAKERS', 'VOLUNTEERS', 'ORGANIZERS', 'TRACK_SPECIFIC'] as const;

const dateTime = z.iso.datetime({ offset: true });
const audienceFields = {
  audiences: z.array(z.enum(announcementAudiences)).min(1).max(6),
  trackIds: z.array(z.uuid()).max(100).default([]),
};

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().max(300).nullable().optional(),
  body: z.string().trim().min(1).max(20_000),
  priority: z.enum(announcementPriorities).default('NORMAL'),
  ...audienceFields,
  expiresAt: dateTime.nullable().optional(),
}).strict().superRefine((value, context) => {
  if (new Set(value.audiences).size !== value.audiences.length) context.addIssue({ code: 'custom', path: ['audiences'], message: 'Audience categories must be unique.' });
  if (new Set(value.trackIds).size !== value.trackIds.length) context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Track IDs must be unique.' });
  if (value.audiences.includes('TRACK_SPECIFIC') !== (value.trackIds.length > 0)) {
    context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Choose at least one track only for track-specific targeting.' });
  }
  if (value.summary && value.summary.length < 2) context.addIssue({ code: 'custom', path: ['summary'], message: 'Summary must be at least 2 characters.' });
});

export const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  summary: z.string().trim().max(300).nullable().optional(),
  body: z.string().trim().min(1).max(20_000).optional(),
  priority: z.enum(announcementPriorities).optional(),
  audiences: z.array(z.enum(announcementAudiences)).min(1).max(6).optional(),
  trackIds: z.array(z.uuid()).max(100).optional(),
  expiresAt: dateTime.nullable().optional(),
}).strict().superRefine((value, context) => {
  if (value.audiences && new Set(value.audiences).size !== value.audiences.length) context.addIssue({ code: 'custom', path: ['audiences'], message: 'Audience categories must be unique.' });
  if (value.trackIds && new Set(value.trackIds).size !== value.trackIds.length) context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Track IDs must be unique.' });
  if (value.summary && value.summary.length < 2) context.addIssue({ code: 'custom', path: ['summary'], message: 'Summary must be at least 2 characters.' });
  if (value.audiences?.includes('TRACK_SPECIFIC') && value.trackIds?.length === 0) {
    context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Track-specific targeting needs at least one track.' });
  }
  if (value.audiences && !value.audiences.includes('TRACK_SPECIFIC') && (value.trackIds?.length ?? 0) > 0) {
    context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Tracks require track-specific targeting.' });
  }
});

export const scheduleAnnouncementSchema = z.object({ scheduledAt: dateTime }).strict();
export const announcementDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.enum(announcementStatuses).optional(),
  priority: z.enum(announcementPriorities).optional(),
  publishedFrom: dateTime.optional(),
  publishedTo: dateTime.optional(),
}).strict().superRefine((value, context) => {
  if (value.publishedFrom && value.publishedTo && value.publishedFrom > value.publishedTo) {
    context.addIssue({ code: 'custom', path: ['publishedTo'], message: 'End date must be after start date.' });
  }
});

export const memberAnnouncementQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  read: z.enum(['read', 'unread']).optional(),
}).strict();

export const announcementIdSchema = z.uuid();

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;
