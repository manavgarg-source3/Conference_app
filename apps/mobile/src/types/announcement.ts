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
