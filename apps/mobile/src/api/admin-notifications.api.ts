import { apiClient } from '../services/api-client.service';
import type {
  AudiencePreviewResult,
  CampaignAnalytics,
  CampaignFilters,
  CampaignOverviewStats,
  CampaignPage,
  CampaignRecord,
  CreateCampaignInput,
  CreateTemplateInput,
  NotificationCategory,
  NotificationPriority,
  NotificationTemplateRecord,
  RecurringConfig,
  SessionReminderSettingsSnapshot,
  TargetCriteria,
  UpdateCampaignInput,
} from '../types/notification';

const base = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/notifications`;

const templateBase = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/notification-templates`;

export const adminNotificationsApi = {
  async getOverview(editionId: string): Promise<CampaignOverviewStats> {
    const res = await apiClient.get<{ success: boolean; data: CampaignOverviewStats }>(
      `${base(editionId)}/overview`,
    );
    return res.data.data;
  },

  async listCampaigns(
    editionId: string,
    filters: CampaignFilters = {},
  ): Promise<CampaignPage> {
    const params: Record<string, string | number> = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };
    if (filters.status) params.status = filters.status;
    if (filters.category) params.category = filters.category;
    if (filters.search?.trim()) params.search = filters.search.trim();

    const res = await apiClient.get<{ success: boolean; data: CampaignPage }>(
      `${base(editionId)}/campaigns`,
      { params },
    );
    return res.data.data;
  },

  async getCampaign(editionId: string, campaignId: string): Promise<CampaignRecord> {
    const res = await apiClient.get<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}`,
    );
    return res.data.data;
  },

  async createCampaign(
    editionId: string,
    input: CreateCampaignInput,
  ): Promise<CampaignRecord> {
    const res = await apiClient.post<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns`,
      input,
    );
    return res.data.data;
  },

  async updateCampaign(
    editionId: string,
    campaignId: string,
    input: UpdateCampaignInput,
  ): Promise<CampaignRecord> {
    const res = await apiClient.patch<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}`,
      input,
    );
    return res.data.data;
  },

  async sendCampaign(editionId: string, campaignId: string): Promise<CampaignRecord> {
    const res = await apiClient.post<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/send`,
      {},
    );
    return res.data.data;
  },

  async scheduleCampaign(
    editionId: string,
    campaignId: string,
    payload: {
      scheduledAt: string;
      timezone?: string;
      recurringConfig?: RecurringConfig;
    },
  ): Promise<CampaignRecord> {
    const res = await apiClient.post<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/schedule`,
      payload,
    );
    return res.data.data;
  },

  async cancelCampaign(editionId: string, campaignId: string): Promise<CampaignRecord> {
    const res = await apiClient.post<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/cancel`,
      {},
    );
    return res.data.data;
  },

  async duplicateCampaign(editionId: string, campaignId: string): Promise<CampaignRecord> {
    const res = await apiClient.post<{ success: boolean; data: CampaignRecord }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/duplicate`,
      {},
    );
    return res.data.data;
  },

  async retryCampaign(
    editionId: string,
    campaignId: string,
  ): Promise<{ retriedCount: number }> {
    const res = await apiClient.post<{
      success: boolean;
      data: { retriedCount: number };
    }>(`${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/retry`, {});
    return res.data.data;
  },

  async getCampaignAnalytics(
    editionId: string,
    campaignId: string,
  ): Promise<CampaignAnalytics> {
    const res = await apiClient.get<{ success: boolean; data: CampaignAnalytics }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/analytics`,
    );
    return res.data.data;
  },

  async previewAudience(
    editionId: string,
    targetCriteria: TargetCriteria,
    sampleLimit = 10,
  ): Promise<AudiencePreviewResult> {
    const res = await apiClient.post<{ success: boolean; data: AudiencePreviewResult }>(
      `${base(editionId)}/audience/preview`,
      { targetCriteria, sampleLimit },
    );
    return res.data.data;
  },

  async testSend(
    editionId: string,
    input: {
      title: string;
      body: string;
      category?: NotificationCategory;
      priority?: NotificationPriority;
      deepLinkRoute?: string;
      actionButtonText?: string;
      actionButtonUrl?: string;
    },
  ): Promise<{ success: boolean; deliveredInApp: boolean; activeDevicesReached: number }> {
    const res = await apiClient.post<{
      success: boolean;
      data: { success: boolean; deliveredInApp: boolean; activeDevicesReached: number };
    }>(`${base(editionId)}/test-send`, input);
    return res.data.data;
  },

  async listTemplates(
    editionId: string,
    category?: NotificationCategory,
  ): Promise<NotificationTemplateRecord[]> {
    const res = await apiClient.get<{
      success: boolean;
      data: NotificationTemplateRecord[];
    }>(templateBase(editionId), {
      params: category ? { category } : undefined,
    });
    return res.data.data;
  },

  async createTemplate(
    editionId: string,
    input: CreateTemplateInput,
  ): Promise<NotificationTemplateRecord> {
    const res = await apiClient.post<{
      success: boolean;
      data: NotificationTemplateRecord;
    }>(templateBase(editionId), input);
    return res.data.data;
  },

  async updateTemplate(
    editionId: string,
    templateId: string,
    input: Partial<CreateTemplateInput>,
  ): Promise<NotificationTemplateRecord> {
    const res = await apiClient.patch<{
      success: boolean;
      data: NotificationTemplateRecord;
    }>(`${templateBase(editionId)}/${encodeURIComponent(templateId)}`, input);
    return res.data.data;
  },

  async deleteTemplate(
    editionId: string,
    templateId: string,
  ): Promise<{ success: boolean; deletedId: string }> {
    const res = await apiClient.delete<{
      success: boolean;
      data: { success: boolean; deletedId: string };
    }>(`${templateBase(editionId)}/${encodeURIComponent(templateId)}`);
    return res.data.data;
  },

  async getSessionReminderSettings(
    editionId: string,
    periodDays = 7,
  ): Promise<SessionReminderSettingsSnapshot> {
    const res = await apiClient.get<{
      success: boolean;
      data: SessionReminderSettingsSnapshot;
    }>(`${base(editionId)}/settings/session-reminders`, {
      params: { periodDays },
    });
    return res.data.data;
  },

  async updateSessionReminderSettings(
    editionId: string,
    input: { enabled: boolean; reason?: string },
  ): Promise<{
    previousValue: boolean;
    newValue: boolean;
    suppressedPendingCount: number;
    snapshot: SessionReminderSettingsSnapshot;
  }> {
    const res = await apiClient.put<{
      success: boolean;
      data: {
        previousValue: boolean;
        newValue: boolean;
        suppressedPendingCount: number;
        snapshot: SessionReminderSettingsSnapshot;
      };
    }>(`${base(editionId)}/settings/session-reminders`, input);
    return res.data.data;
  },
};
