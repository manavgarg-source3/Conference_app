export type SupportTicketCategory =
  | 'REGISTRATION'
  | 'LOGIN_ACCOUNT'
  | 'PAYMENT_INVOICE'
  | 'CONFERENCE_INFO'
  | 'PROGRAMME_SCHEDULE'
  | 'SESSION_SPEAKER'
  | 'VENUE_FACILITIES'
  | 'TRANSPORT_ACCOMMODATION'
  | 'CERTIFICATE'
  | 'TECHNICAL_PROBLEM'
  | 'OTHER';

export type SupportTicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export type SupportTicketStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_PARTICIPANT'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED';

export interface SupportAttachment {
  id?: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  createdAt?: string;
}

export interface SupportMessage {
  id: string;
  message: string;
  createdAt: string;
  isSupport: boolean;
  senderName: string;
  senderAvatarUrl?: string | null;
  attachments?: SupportAttachment[];
}

export interface SupportTicketSummary {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  closedAt?: string | null;
  session?: {
    id: string;
    title: string;
    startTime?: string;
    endTime?: string;
  } | null;
  messageCount: number;
  attachmentCount: number;
  latestResponse?: {
    message: string;
    createdAt: string;
    isSupport: boolean;
    senderName: string;
  } | null;
}

export interface SupportTicketDetail {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  closedAt?: string | null;
  session?: {
    id: string;
    title: string;
    startTime?: string;
    endTime?: string;
    room?: { name: string };
  } | null;
  attachments: SupportAttachment[];
  messages: SupportMessage[];
}

export interface CreateTicketPayload {
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority?: SupportTicketPriority;
  sessionId?: string;
  attachment?: SupportAttachment;
}

export interface CreateMessagePayload {
  message: string;
  clientSubmissionId?: string;
  attachment?: SupportAttachment;
}

export interface TicketListResponse {
  tickets: SupportTicketSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface OfflinePendingTicket {
  id: string; // client temporary ID
  clientSubmissionId: string;
  conferenceEditionId: string;
  payload: CreateTicketPayload;
  createdAt: string;
  status: 'PENDING_SYNC' | 'FAILED';
  error?: string;
}

export interface OfflinePendingMessage {
  id: string;
  clientSubmissionId: string;
  ticketId: string;
  conferenceEditionId: string;
  payload: CreateMessagePayload;
  createdAt: string;
  status: 'PENDING_SYNC' | 'FAILED';
  error?: string;
}

export const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  REGISTRATION: 'Registration Issues',
  LOGIN_ACCOUNT: 'Login & Account Issues',
  PAYMENT_INVOICE: 'Payment & Invoice Issues',
  CONFERENCE_INFO: 'Conference Information',
  PROGRAMME_SCHEDULE: 'Programme & Schedule',
  SESSION_SPEAKER: 'Session & Speaker Issues',
  VENUE_FACILITIES: 'Venue & Facilities',
  TRANSPORT_ACCOMMODATION: 'Transport & Accommodation',
  CERTIFICATE: 'Certificate Issues',
  TECHNICAL_PROBLEM: 'Technical Problems',
  OTHER: 'Other',
};

export const STATUS_LABELS: Record<SupportTicketStatus, string> = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  WAITING_FOR_PARTICIPANT: 'Awaiting Your Response',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REOPENED: 'Reopened',
};

export const PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
};
