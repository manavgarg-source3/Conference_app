export type AnnouncementPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export interface AnnouncementItem {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  priority: AnnouncementPriority;
  publishedAt: string;
  expiresAt: string | null;
  readAt: string | null;
}

export interface AnnouncementListResponse {
  announcements: AnnouncementItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface MarkReadResponse {
  readAt: string;
  changed: boolean;
}

export interface AnnouncementQueryParams {
  page?: number;
  limit?: number;
  read?: 'read' | 'unread';
}

export type AnnouncementStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'CANCELLED';

export type AnnouncementAudience =
  | 'ALL_MEMBERS'
  | 'PARTICIPANTS'
  | 'SPEAKERS'
  | 'VOLUNTEERS'
  | 'ORGANIZERS'
  | 'TRACK_SPECIFIC';

export interface AnnouncementTrack {
  id: string;
  name: string;
}

export interface AdminAnnouncementRecord {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  createdAt: string;
  updatedAt: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  archivedAt: string | null;
  audiences: AnnouncementAudience[];
  tracks: AnnouncementTrack[];
  authorName: string | null;
  recipientCount: number;
}

export interface AdminAnnouncementInput {
  title: string;
  summary?: string | null;
  body: string;
  priority: AnnouncementPriority;
  audiences: AnnouncementAudience[];
  trackIds: string[];
  expiresAt?: string | null;
}

export interface AdminAnnouncementPage {
  announcements: AdminAnnouncementRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  metrics: {
    total: number;
    draft: number;
    scheduled: number;
    published: number;
    archived: number;
    unreadRecipients: number;
  };
}

export interface AdminAnnouncementFilters {
  page: number;
  limit: number;
  q?: string;
  status?: AnnouncementStatus | '';
  priority?: AnnouncementPriority | '';
  publishedFrom?: string;
  publishedTo?: string;
}

export interface AnnouncementAnalytics {
  totalRecipients: number;
  readCount: number;
  unreadCount: number;
  readPercentage: number;
}

export interface EligibleAnnouncementAudienceOption {
  code: AnnouncementAudience;
  name: string;
  requiresPermission?: string;
}

export interface EligibleAnnouncementAudiences {
  audiences: EligibleAnnouncementAudienceOption[];
  canTargetOrganizers: boolean;
  timezone: string;
  tracks: AnnouncementTrack[];
}
