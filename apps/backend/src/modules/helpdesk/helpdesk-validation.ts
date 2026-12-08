import { z } from 'zod';

export const supportTicketCategorySchema = z.enum([
  'REGISTRATION',
  'LOGIN_ACCOUNT',
  'PAYMENT_INVOICE',
  'CONFERENCE_INFO',
  'PROGRAMME_SCHEDULE',
  'SESSION_SPEAKER',
  'VENUE_FACILITIES',
  'TRANSPORT_ACCOMMODATION',
  'CERTIFICATE',
  'TECHNICAL_PROBLEM',
  'OTHER',
]);

export type SupportTicketCategoryType = z.infer<typeof supportTicketCategorySchema>;

export const supportTicketPrioritySchema = z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']);
export type SupportTicketPriorityType = z.infer<typeof supportTicketPrioritySchema>;

export const supportTicketStatusSchema = z.enum([
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_FOR_PARTICIPANT',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
]);
export type SupportTicketStatusType = z.infer<typeof supportTicketStatusSchema>;

export const attachmentInputSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileUrl: z.string().min(1),
  mimeType: z.string().min(1).max(100),
  fileSize: z.number().int().positive().max(10 * 1024 * 1024), // 10MB
});
export type AttachmentInput = z.infer<typeof attachmentInputSchema>;

export const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters')
    .max(255, 'Subject cannot exceed 255 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description cannot exceed 5000 characters'),
  category: supportTicketCategorySchema,
  priority: supportTicketPrioritySchema.default('NORMAL'),
  sessionId: z.string().uuid().optional(),
  attachment: attachmentInputSchema.optional(),
});
export type CreateTicketInput = z.infer<typeof createTicketSchema>;

export const createMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(5000, 'Message cannot exceed 5000 characters'),
  clientSubmissionId: z.string().max(100).optional(),
  attachment: attachmentInputSchema.optional(),
});
export type CreateMessageInput = z.infer<typeof createMessageSchema>;

export const createInternalNoteSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Note cannot be empty')
    .max(5000, 'Note cannot exceed 5000 characters'),
});
export type CreateInternalNoteInput = z.infer<typeof createInternalNoteSchema>;

export const assignTicketSchema = z.object({
  assignedToMembershipId: z.string().uuid().nullable(),
});
export type AssignTicketInput = z.infer<typeof assignTicketSchema>;

export const updateTicketAdminSchema = z.object({
  status: supportTicketStatusSchema.optional(),
  priority: supportTicketPrioritySchema.optional(),
  category: supportTicketCategorySchema.optional(),
});
export type UpdateTicketAdminInput = z.infer<typeof updateTicketAdminSchema>;

export const participantTicketQuerySchema = z.object({
  status: z.string().optional(),
  category: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20),
});
export type ParticipantTicketQuery = z.infer<typeof participantTicketQuerySchema>;

export const adminTicketQuerySchema = z.object({
  status: z.string().optional(),
  category: z.string().optional(),
  priority: z.string().optional(),
  assignedToMembershipId: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(25),
});
export type AdminTicketQuery = z.infer<typeof adminTicketQuerySchema>;
