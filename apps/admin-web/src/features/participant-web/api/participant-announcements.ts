import { participantRequest } from './participant-client';

export type AnnouncementPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export interface ParticipantAnnouncementItem {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  priority: AnnouncementPriority;
  publishedAt: string;
  expiresAt: string | null;
  readAt: string | null;
}

export interface ParticipantAnnouncementPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ParticipantAnnouncementListResponse {
  announcements: ParticipantAnnouncementItem[];
  pagination: ParticipantAnnouncementPagination;
}

export interface ParticipantAnnouncementQueryParams {
  page?: number;
  limit?: number;
  read?: 'read' | 'unread';
}

export interface MarkAnnouncementReadResponse {
  readAt: string;
  changed: boolean;
}

export const participantAnnouncementsApi = {
  getAnnouncements(
    conferenceEditionId: string,
    params?: ParticipantAnnouncementQueryParams,
    signal?: AbortSignal,
  ) {
    const search = new URLSearchParams();
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.read) search.set('read', params.read);
    const qs = search.toString();
    const suffix = qs ? `?${qs}` : '';

    return participantRequest<ParticipantAnnouncementListResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/announcements${suffix}`,
      { method: 'GET', signal },
    );
  },

  getAnnouncementDetail(
    conferenceEditionId: string,
    announcementId: string,
    signal?: AbortSignal,
  ) {
    return participantRequest<ParticipantAnnouncementItem>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/announcements/${encodeURIComponent(announcementId)}`,
      { method: 'GET', signal },
    );
  },

  markAnnouncementRead(conferenceEditionId: string, announcementId: string) {
    return participantRequest<MarkAnnouncementReadResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/announcements/${encodeURIComponent(announcementId)}/read`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
  },
};
