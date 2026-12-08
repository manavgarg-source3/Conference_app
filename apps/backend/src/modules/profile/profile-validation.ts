import { z } from 'zod';

export const updateProfileSchema = z.object({
  // Global account fields
  name: z.string().trim().min(1).max(200).optional(),
  phone: z.string().trim().min(6).max(32).regex(/^\+?[0-9][0-9\s().-]*$/).nullable().optional(),
  preferences: z.object({
    theme: z.enum(['system', 'light', 'dark']).optional(),
    language: z.string().trim().max(10).optional(),
    accessibility: z.object({
      largerText: z.boolean().optional(),
      reduceMotion: z.boolean().optional(),
    }).optional(),
  }).optional(),

  // Conference-specific profile fields (requires conferenceEditionId)
  conferenceEditionId: z.string().uuid().optional(),
  affiliation: z.string().trim().max(240).nullable().optional(),
  designation: z.string().trim().max(160).nullable().optional(),
  department: z.string().trim().max(200).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  notificationPreferences: z.object({
    announcements: z.boolean().optional(),
    scheduleUpdates: z.boolean().optional(),
    reminders: z.boolean().optional(),
    transportUpdates: z.boolean().optional(),
  }).optional(),
  privacyPreferences: z.object({
    directoryVisible: z.boolean().optional(),
    showEmail: z.boolean().optional(),
    showPhone: z.boolean().optional(),
    allowNetworking: z.boolean().optional(),
  }).optional(),
}).strict().refine((data) => {
  const keys = Object.keys(data).filter((k) => k !== 'conferenceEditionId');
  return keys.length > 0;
}, {
  message: 'At least one editable profile field must be provided',
});

export const uploadPhotoSchema = z.object({
  photoBase64: z.string().min(1).max(2_796_204).optional(),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  photoUrl: z.string().trim().url().max(2048).refine((url) => url.startsWith('https://'), 'Photo URLs must use HTTPS').optional(),
}).strict().refine((data) => Boolean(data.photoBase64 || data.photoUrl), {
  message: 'Either photoBase64 or photoUrl must be provided',
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(1024),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(1024),
}).strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UploadPhotoInput = z.infer<typeof uploadPhotoSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
