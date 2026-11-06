import { z } from 'zod';

export const announcementFormSchema = z.object({
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().max(300),
  body: z.string().trim().min(1).max(20_000),
  priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']),
  audiences: z.array(z.enum(['ALL_MEMBERS', 'PARTICIPANTS', 'SPEAKERS', 'VOLUNTEERS', 'ORGANIZERS', 'TRACK_SPECIFIC'])).min(1),
  trackIds: z.array(z.string().uuid()),
  scheduledLocal: z.string(),
  expiresLocal: z.string(),
}).superRefine((value, context) => {
  if (value.audiences.includes('TRACK_SPECIFIC') !== (value.trackIds.length > 0)) {
    context.addIssue({ code: 'custom', path: ['trackIds'], message: 'Select one or more tracks for track-specific targeting.' });
  }
});

export type AnnouncementFormValues = z.infer<typeof announcementFormSchema>;
