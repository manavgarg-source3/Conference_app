import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();
const optionalNullableText = (max: number) => z.string().trim().max(max).nullable().optional();

export const speakerStatusEnum = z.enum(['DRAFT', 'INVITED', 'CONFIRMED', 'DECLINED', 'WITHDRAWN']);
export type SpeakerStatusType = z.infer<typeof speakerStatusEnum>;

const safeUrlSchema = z.string().trim().max(2048).url().refine((value) => {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}, 'URL must be an absolute http or https address without credentials');
const safePhotoUrlSchema = safeUrlSchema.refine((value) => {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}, 'Photo URL must use HTTPS');

export const createSpeakerFromMemberSchema = z.object({
  membershipId: z.string().uuid(),
  displayName: optionalText(200),
  bio: optionalText(5000),
  designation: optionalText(160),
  affiliation: optionalText(240),
  department: optionalText(200),
  country: optionalText(100),
  expertise: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  websiteUrl: safeUrlSchema.optional(),
  photoUrl: safePhotoUrlSchema.optional(),
  status: z.enum(['DRAFT', 'INVITED', 'CONFIRMED']).default('DRAFT'),
  internalNotes: optionalText(5000),
}).strict();

export const inviteExternalSpeakerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  phone: z.string().trim().min(6).max(32).regex(/^\+?[0-9][0-9\s().-]*$/).optional(),
  registrationId: z.string().trim().min(1).max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
    .transform((value) => value.toUpperCase())
    .optional(),
  displayName: optionalText(200),
  bio: optionalText(5000),
  designation: optionalText(160),
  affiliation: optionalText(240),
  department: optionalText(200),
  country: optionalText(100),
  expertise: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  websiteUrl: safeUrlSchema.optional(),
  photoUrl: safePhotoUrlSchema.optional(),
  internalNotes: optionalText(5000),
}).strict();

export const updateSpeakerProfileSchema = z.object({
  displayName: optionalNullableText(200),
  bio: optionalNullableText(5000),
  designation: optionalNullableText(160),
  affiliation: optionalNullableText(240),
  department: optionalNullableText(200),
  country: optionalNullableText(100),
  expertise: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  websiteUrl: safeUrlSchema.nullable().optional(),
  photoUrl: safePhotoUrlSchema.nullable().optional(),
  internalNotes: optionalNullableText(5000),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required to update');

export const transitionSpeakerStatusSchema = z.object({
  status: speakerStatusEnum,
  reason: optionalText(500),
}).strict();

export const speakerDirectoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().min(1).max(120).optional(),
  status: speakerStatusEnum.optional(),
  country: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(['createdAt', 'displayName', 'name', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).strict();

export type ParsedCreateSpeakerFromMember = z.infer<typeof createSpeakerFromMemberSchema>;
export type ParsedInviteExternalSpeaker = z.infer<typeof inviteExternalSpeakerSchema>;
export type ParsedUpdateSpeakerProfile = z.infer<typeof updateSpeakerProfileSchema>;
export type ParsedTransitionSpeakerStatus = z.infer<typeof transitionSpeakerStatusSchema>;
export type ParsedSpeakerDirectoryQuery = z.infer<typeof speakerDirectoryQuerySchema>;

