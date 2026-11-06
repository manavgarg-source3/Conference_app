import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().min(1).max(max).optional();

export const createParticipantSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  phone: z.string().trim().min(6).max(32).regex(/^\+?[0-9][0-9\s().-]*$/).optional(),
  registrationId: z.string().trim().min(1).max(80)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
    .transform((value) => value.toUpperCase()),
  affiliation: optionalText(240),
  designation: optionalText(160),
  department: optionalText(200),
  country: optionalText(100),
  participantCategory: z.string().trim().min(1).max(80),
}).strict();

export const updateParticipantProfileSchema = z.object({
  affiliation: z.string().trim().max(240).nullable().optional(),
  designation: z.string().trim().max(160).nullable().optional(),
  department: z.string().trim().max(200).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  participantCategory: z.string().trim().min(1).max(80).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one profile field is required');

export type ParsedCreateParticipant = z.infer<typeof createParticipantSchema>;
export type ParsedParticipantProfileUpdate = z.infer<typeof updateParticipantProfileSchema>;
