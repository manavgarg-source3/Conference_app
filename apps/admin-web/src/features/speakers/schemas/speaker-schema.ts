import { z } from 'zod';

const optionalText = (max: number) =>
  z.string()
    .trim()
    .max(max, `Must not exceed ${max} characters`)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined));

const isSafeHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
};

const safeUrlSchema = z.string()
  .trim()
  .max(2048)
  .optional()
  .refine(
    (url) => !url || isSafeHttpUrl(url),
    'URL must be an absolute http or https address without credentials',
  )
  .transform((val) => (val && val.length > 0 ? val : undefined));
const safePhotoUrlSchema = safeUrlSchema.refine((value) => {
  if (!value) return true;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}, 'Photo URL must use HTTPS');

export const createSpeakerFromMemberFormSchema = z.object({
  membershipId: z.string().uuid('Please select an eligible member'),
  displayName: optionalText(200),
  bio: optionalText(5000),
  designation: optionalText(160),
  affiliation: optionalText(240),
  department: optionalText(200),
  country: optionalText(100),
  expertiseInput: z.string().optional(), // Comma-separated input converted in submit
  websiteUrl: safeUrlSchema,
  photoUrl: safePhotoUrlSchema,
  status: z.enum(['DRAFT', 'INVITED', 'CONFIRMED']).default('DRAFT'),
  internalNotes: optionalText(5000),
});

export const inviteExternalSpeakerFormSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(200),
  email: z.string().trim().email('A valid email address is required').max(320),
  phone: z.string()
    .trim()
    .max(32)
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.length === 0 || (val.length >= 6 && /^\+?[0-9][0-9\s().-]*$/.test(val)), 'Invalid phone number format'),
  registrationId: z.string()
    .trim()
    .max(80)
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.length === 0 || /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(val), 'Alphanumeric with . _ - / only'),
  displayName: optionalText(200),
  bio: optionalText(5000),
  designation: optionalText(160),
  affiliation: optionalText(240),
  department: optionalText(200),
  country: optionalText(100),
  expertiseInput: z.string().optional(),
  websiteUrl: safeUrlSchema,
  photoUrl: safePhotoUrlSchema,
  internalNotes: optionalText(5000),
});

export const updateSpeakerProfileFormSchema = z.object({
  displayName: optionalText(200),
  bio: optionalText(5000),
  designation: optionalText(160),
  affiliation: optionalText(240),
  department: optionalText(200),
  country: optionalText(100),
  expertiseInput: z.string().optional(),
  websiteUrl: safeUrlSchema,
  photoUrl: safePhotoUrlSchema,
  internalNotes: optionalText(5000),
});

export type CreateSpeakerFromMemberFormValues = z.infer<typeof createSpeakerFromMemberFormSchema>;
export type InviteExternalSpeakerFormValues = z.infer<typeof inviteExternalSpeakerFormSchema>;
export type UpdateSpeakerProfileFormValues = z.infer<typeof updateSpeakerProfileFormSchema>;
