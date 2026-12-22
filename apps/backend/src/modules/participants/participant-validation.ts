import { z } from 'zod';
import { normalizePassTypeInput, PARTICIPANT_PASS_TYPES } from './pass-type.js';

const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

const phonePattern = /^\+?[0-9][0-9\s().-]*$/;

export const passTypeSchema = z.preprocess((value) => {
  const normalized = normalizePassTypeInput(value);
  return normalized === null ? value : normalized;
}, z.enum(PARTICIPANT_PASS_TYPES));

export const createParticipantSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  phone: z.string().trim().min(6).max(32).regex(phonePattern, 'Invalid phone number format').optional(),
  gender: optionalText(32),
  city: optionalText(120),
  registrationId: z.string().trim().min(1).max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
    .transform((value) => value.toUpperCase())
    .optional(),
  affiliation: optionalText(240),
  designation: optionalText(160),
  department: optionalText(200),
  country: optionalText(100),
  categoryId: z.string().uuid().optional(),
  participantCategory: z.string().trim().min(1).max(80).optional(),
  passType: passTypeSchema.optional(),
  registrationType: z.string().trim().min(1).max(32).optional(),
  membershipStatus: z.enum(['PENDING', 'ACTIVE']).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password must be at most 128 characters').optional(),
}).strict().superRefine((data, context) => {
  if (!data.categoryId && !data.participantCategory) {
    context.addIssue({
      code: 'custom',
      path: ['participantCategory'],
      message: 'A participant category is required',
    });
  }
  if (data.password !== undefined) {
    if (!/[A-Za-z]/.test(data.password) || !/[0-9]/.test(data.password)) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password must contain at least one letter and one number',
      });
    }
  }
});

export const updateParticipantProfileSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  phone: z.string().trim().min(6).max(32).regex(phonePattern, 'Invalid phone number format').nullable().optional(),
  gender: z.string().trim().max(32).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  affiliation: z.string().trim().max(240).nullable().optional(),
  designation: z.string().trim().max(160).nullable().optional(),
  department: z.string().trim().max(200).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  participantCategory: z.string().trim().min(1).max(80).optional(),
  passType: passTypeSchema.optional(),
  registrationType: z.string().trim().min(1).max(32).optional(),
  membershipStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one profile field is required');

export const createParticipantCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9_-]+$/).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
}).strict();

export const updateParticipantCategorySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one category field is required');

export type ParsedCreateParticipant = z.infer<typeof createParticipantSchema>;
export type ParsedParticipantProfileUpdate = z.infer<typeof updateParticipantProfileSchema>;
export type ParsedCreateParticipantCategory = z.infer<typeof createParticipantCategorySchema>;
export type ParsedUpdateParticipantCategory = z.infer<typeof updateParticipantCategorySchema>;
