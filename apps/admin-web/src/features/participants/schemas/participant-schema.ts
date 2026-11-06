import { z } from 'zod';

const optionalText = (max: number) =>
  z.string()
    .trim()
    .max(max, `Maximum ${max} characters`)
    .optional()
    .or(z.literal(''));

export const createParticipantFormSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.').max(200, 'Name cannot exceed 200 characters.'),
  email: z.string().trim().email('Enter a valid email address.').max(320, 'Email cannot exceed 320 characters.'),
  phone: z.string()
    .trim()
    .min(6, 'Phone must have at least 6 characters.')
    .max(32, 'Phone cannot exceed 32 characters.')
    .regex(/^\+?[0-9][0-9\s().-]*$/, 'Enter a valid telephone number format.')
    .optional()
    .or(z.literal('')),
  registrationId: z.string()
    .trim()
    .min(1, 'Registration ID is required.')
    .max(80, 'Registration ID cannot exceed 80 characters.')
    .refine(
      (val) => val.length === 0 || /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(val),
      'Registration ID must start with an alphanumeric character and contain only letters, numbers, and ._/-',
    ),
  participantCategory: z.string().trim().min(1, 'Participant category is required.').max(80, 'Category cannot exceed 80 characters.'),
  affiliation: optionalText(240),
  designation: optionalText(160),
  department: optionalText(200),
  country: optionalText(100),
}).strict();

export type CreateParticipantFormData = z.infer<typeof createParticipantFormSchema>;

export const updateParticipantProfileFormSchema = z.object({
  affiliation: z.string().trim().max(240, 'Affiliation cannot exceed 240 characters.'),
  designation: z.string().trim().max(160, 'Designation cannot exceed 160 characters.'),
  department: z.string().trim().max(200, 'Department cannot exceed 200 characters.'),
  country: z.string().trim().max(100, 'Country cannot exceed 100 characters.'),
  participantCategory: z.string().trim().min(1, 'Participant category is required.').max(80, 'Category cannot exceed 80 characters.'),
}).strict();

export type UpdateParticipantProfileFormData = z.infer<typeof updateParticipantProfileFormSchema>;
