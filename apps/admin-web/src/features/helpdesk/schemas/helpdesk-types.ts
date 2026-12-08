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

export interface SupportMetrics {
  totalTickets: number;
  openTickets: number;
  unassignedTickets: number;
  awaitingSupportTickets: number;
  awaitingParticipantTickets: number;
  resolvedTickets: number;
  closedTickets: number;
  highPriorityTickets: number;
}

export interface SupportStaffMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  roles: string[];
}

export interface AdminTicketSummary {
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
  participant: {
    membershipId: string;
    registrationId: string;
    name: string;
    email: string;
    phone?: string | null;
  };
  assignedTo?: {
    membershipId: string;
    name: string;
    email: string;
  } | null;
  session?: { id: string; title: string } | null;
  totalMessages: number;
  totalAttachments: number;
  latestMessage?: {
    message: string;
    isInternal: boolean;
    createdAt: string;
    senderName: string;
  } | null;
}

export interface SupportAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  uploadedByName?: string;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  message: string;
  isInternal: boolean;
  createdAt: string;
  senderMembershipId: string;
  senderName: string;
  senderEmail: string;
  senderAvatarUrl?: string | null;
  isParticipant: boolean;
  attachments?: SupportAttachment[];
}

export interface SupportHistoryEntry {
  id: string;
  action: string;
  oldValue?: string | null;
  newValue?: string | null;
  actorName: string;
  createdAt: string;
}

export interface AdminTicketDetail {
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
  participant: {
    membershipId: string;
    registrationId: string;
    membershipType: string;
    name: string;
    email: string;
    phone?: string | null;
    avatarUrl?: string | null;
  };
  assignedTo?: {
    membershipId: string;
    name: string;
    email: string;
  } | null;
  session?: {
    id: string;
    title: string;
    startTime?: string;
    endTime?: string;
    room?: { name: string };
  } | null;
  attachments: SupportAttachment[];
  messages: SupportMessage[];
  history: SupportHistoryEntry[];
}

export interface AdminTicketFilters {
  status?: string;
  category?: string;
  priority?: string;
  assignedToMembershipId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminTicketPage {
  tickets: AdminTicketSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
