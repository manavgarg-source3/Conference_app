import { participantRequest } from './participant-client';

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
    room?: { name: string } | null;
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
}

export interface CreateMessagePayload {
  message: string;
  clientSubmissionId?: string;
}

export interface TicketListQuery {
  status?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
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

export const HELPDESK_CATEGORY_ORDER: SupportTicketCategory[] = [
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
];

export const HELPDESK_PRIORITY_ORDER: SupportTicketPriority[] = [
  'LOW',
  'NORMAL',
  'HIGH',
  'URGENT',
];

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

export const participantHelpdeskApi = {
  listTickets(
    conferenceEditionId: string,
    params: TicketListQuery = {},
    signal?: AbortSignal,
  ): Promise<TicketListResponse> {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.set('status', params.status);
    if (params.category) searchParams.set('category', params.category);
    if (params.search?.trim()) searchParams.set('search', params.search.trim());
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    const qs = searchParams.toString();
    const suffix = qs ? `?${qs}` : '';

    return participantRequest<TicketListResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets${suffix}`,
      { method: 'GET', signal },
    );
  },

  async getTicketDetail(
    conferenceEditionId: string,
    ticketId: string,
    signal?: AbortSignal,
  ): Promise<SupportTicketDetail> {
    const data = await participantRequest<{ ticket: SupportTicketDetail }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets/${encodeURIComponent(ticketId)}`,
      { method: 'GET', signal },
    );
    return data.ticket;
  },

  async createTicket(
    conferenceEditionId: string,
    payload: CreateTicketPayload,
  ): Promise<SupportTicketSummary> {
    const data = await participantRequest<{ ticket: SupportTicketSummary }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return data.ticket;
  },

  async replyTicket(
    conferenceEditionId: string,
    ticketId: string,
    payload: CreateMessagePayload,
  ): Promise<SupportMessage & { ticketStatus?: SupportTicketStatus }> {
    const data = await participantRequest<{
      message: SupportMessage & { ticketStatus?: SupportTicketStatus };
    }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets/${encodeURIComponent(ticketId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return data.message;
  },

  async closeTicket(
    conferenceEditionId: string,
    ticketId: string,
  ): Promise<SupportTicketSummary> {
    const data = await participantRequest<{ ticket: SupportTicketSummary }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets/${encodeURIComponent(ticketId)}/close`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    return data.ticket;
  },

  async reopenTicket(
    conferenceEditionId: string,
    ticketId: string,
  ): Promise<SupportTicketSummary> {
    const data = await participantRequest<{ ticket: SupportTicketSummary }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/helpdesk/tickets/${encodeURIComponent(ticketId)}/reopen`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    return data.ticket;
  },
};
