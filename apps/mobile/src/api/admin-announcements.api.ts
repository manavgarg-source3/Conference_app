import { apiClient } from '../services/api-client.service';
import type {
  AdminAnnouncementFilters,
  AdminAnnouncementInput,
  AdminAnnouncementPage,
  AdminAnnouncementRecord,
  AnnouncementAnalytics,
  EligibleAnnouncementAudiences,
} from '../types/announcement';

const adminBase = (conferenceEditionId: string) =>
  `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/announcements`;

export const adminAnnouncementsApi = {
  async list(
    conferenceEditionId: string,
    filters: AdminAnnouncementFilters,
  ): Promise<AdminAnnouncementPage> {
    const params: Record<string, string | number> = {
      page: filters.page,
      limit: filters.limit,
    };
    if (filters.q?.trim()) params.q = filters.q.trim();
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (filters.publishedFrom) params.publishedFrom = filters.publishedFrom;
    if (filters.publishedTo) params.publishedTo = filters.publishedTo;

    const response = await apiClient.get<{
      success: boolean;
      data: AdminAnnouncementPage;
    }>(adminBase(conferenceEditionId), { params });
    return response.data.data;
  },

  async eligibleAudiences(
    conferenceEditionId: string,
  ): Promise<EligibleAnnouncementAudiences> {
    const response = await apiClient.get<{
      success: boolean;
      data: EligibleAnnouncementAudiences;
    }>(`${adminBase(conferenceEditionId)}/audiences`);
    return response.data.data;
  },

  async get(
    conferenceEditionId: string,
    announcementId: string,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.get<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(`${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}`);
    return response.data.data;
  },

  async create(
    conferenceEditionId: string,
    input: AdminAnnouncementInput,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(adminBase(conferenceEditionId), input);
    return response.data.data;
  },

  async createAndPublish(
    conferenceEditionId: string,
    input: AdminAnnouncementInput,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(`${adminBase(conferenceEditionId)}/publish`, input);
    return response.data.data;
  },

  async update(
    conferenceEditionId: string,
    announcementId: string,
    input: Partial<AdminAnnouncementInput>,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.patch<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(`${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}`, input);
    return response.data.data;
  },

  async publish(
    conferenceEditionId: string,
    announcementId: string,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(
      `${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}/publish`,
      {},
    );
    return response.data.data;
  },

  async schedule(
    conferenceEditionId: string,
    announcementId: string,
    scheduledAt: string,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(
      `${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}/schedule`,
      { scheduledAt },
    );
    return response.data.data;
  },

  async cancel(
    conferenceEditionId: string,
    announcementId: string,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(
      `${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}/cancel`,
      {},
    );
    return response.data.data;
  },

  async archive(
    conferenceEditionId: string,
    announcementId: string,
  ): Promise<AdminAnnouncementRecord> {
    const response = await apiClient.post<{
      success: boolean;
      data: AdminAnnouncementRecord;
    }>(
      `${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}/archive`,
      {},
    );
    return response.data.data;
  },

  async analytics(
    conferenceEditionId: string,
    announcementId: string,
  ): Promise<AnnouncementAnalytics> {
    const response = await apiClient.get<{
      success: boolean;
      data: AnnouncementAnalytics;
    }>(
      `${adminBase(conferenceEditionId)}/${encodeURIComponent(announcementId)}/analytics`,
    );
    return response.data.data;
  },
};
