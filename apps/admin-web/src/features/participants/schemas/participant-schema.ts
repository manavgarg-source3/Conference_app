import { z } from 'zod';

const optionalText = (max: number) =>
  z.string()
    .trim()
    .max(max, `Maximum ${max} characters`)
    .optional()
    .or(z.literal(''));

const phoneRegex = /^\+?[0-9][0-9\s().-]*$/;

const PASS_TYPE_VALUES = ['CONFERENCE_ONLY', 'WORKSHOP_ONLY', 'BOTH'] as const;
const PASS_TYPE_ALIASES: Record<string, (typeof PASS_TYPE_VALUES)[number]> = {
  CONFERENCE_ONLY: 'CONFERENCE_ONLY',
  CONFERENCE: 'CONFERENCE_ONLY',
  'CONFERENCE ONLY': 'CONFERENCE_ONLY',
  'CONFERENCE-ONLY': 'CONFERENCE_ONLY',
  WORKSHOP_ONLY: 'WORKSHOP_ONLY',
  WORKSHOP: 'WORKSHOP_ONLY',
  'WORKSHOP ONLY': 'WORKSHOP_ONLY',
  'WORKSHOP-ONLY': 'WORKSHOP_ONLY',
  BOTH: 'BOTH',
  ALL: 'BOTH',
  FULL: 'BOTH',
  FULL_ACCESS: 'BOTH',
  'CONFERENCE + WORKSHOP': 'BOTH',
  'CONFERENCE & WORKSHOP': 'BOTH',
  'CONFERENCE AND WORKSHOP': 'BOTH',
};

export const passTypeFormSchema = z.preprocess((value) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return PASS_TYPE_ALIASES[trimmed.toUpperCase().replace(/\s+/g, ' ')] ?? value;
}, z.enum(PASS_TYPE_VALUES));

export const createParticipantFormSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.').max(200, 'Name cannot exceed 200 characters.'),
  email: z.string().trim().email('Enter a valid email address.').max(320, 'Email cannot exceed 320 characters.'),
  phone: z.string()
    .trim()
    .refine((val) => val.length === 0 || (val.length >= 6 && val.length <= 32 && phoneRegex.test(val)), 'Enter a valid telephone number (6-32 characters).')
    .optional()
    .or(z.literal('')),
  gender: optionalText(32),
  city: optionalText(120),
  registrationId: z.string()
    .trim()
    .max(80, 'Registration ID cannot exceed 80 characters.')
    .refine(
      (val) => val.length === 0 || /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(val),
      'Registration ID must start with an alphanumeric character and contain only letters, numbers, and ._/-',
    )
    .optional()
    .or(z.literal('')),
  categoryId: z.string().optional().or(z.literal('')),
  participantCategory: z.string().trim().max(80, 'Category cannot exceed 80 characters.').optional().or(z.literal('')),
  passType: passTypeFormSchema.optional(),
  registrationType: optionalText(32),
  membershipStatus: z.enum(['PENDING', 'ACTIVE']).optional(),
  affiliation: optionalText(240),
  designation: optionalText(160),
  department: optionalText(200),
  country: optionalText(100),
  password: z.string().optional().or(z.literal('')),
}).strict().superRefine((data, context) => {
  if (!data.categoryId && (!data.participantCategory || data.participantCategory.trim().length === 0)) {
    context.addIssue({
      code: 'custom',
      path: ['categoryId'],
      message: 'Please select a participant category.',
    });
  }
  if (data.password && data.password.length > 0) {
    if (data.password.length < 8) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password must be at least 8 characters.',
      });
    } else if (!/[A-Za-z]/.test(data.password) || !/[0-9]/.test(data.password)) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Password must include at least one letter and one number.',
      });
    }
  }
});

export type CreateParticipantFormData = z.infer<typeof createParticipantFormSchema>;

export const updateParticipantProfileFormSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.').max(200, 'Name cannot exceed 200 characters.'),
  phone: z.string()
    .trim()
    .refine((val) => val.length === 0 || (val.length >= 6 && val.length <= 32 && phoneRegex.test(val)), 'Enter a valid telephone number (6-32 characters).'),
  gender: z.string().trim().max(32, 'Gender cannot exceed 32 characters.'),
  city: z.string().trim().max(120, 'City cannot exceed 120 characters.'),
  affiliation: z.string().trim().max(240, 'Affiliation cannot exceed 240 characters.'),
  designation: z.string().trim().max(160, 'Designation cannot exceed 160 characters.'),
  department: z.string().trim().max(200, 'Department cannot exceed 200 characters.'),
  country: z.string().trim().max(100, 'Country cannot exceed 100 characters.'),
  categoryId: z.string().optional().or(z.literal('')),
  participantCategory: z.string().trim().max(80, 'Category cannot exceed 80 characters.'),
  passType: passTypeFormSchema.optional(),
  registrationType: z.string().trim().min(1, 'Registration type is required.').max(32, 'Registration type cannot exceed 32 characters.'),
  membershipStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED']),
}).strict().superRefine((data, context) => {
  if (!data.categoryId && (!data.participantCategory || data.participantCategory.trim().length === 0)) {
    context.addIssue({
      code: 'custom',
      path: ['categoryId'],
      message: 'Participant category is required.',
    });
  }
});

export type UpdateParticipantProfileFormData = z.infer<typeof updateParticipantProfileFormSchema>;
