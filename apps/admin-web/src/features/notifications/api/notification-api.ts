import { apiRequest } from '@/lib/api/client';
import type {
  CampaignOverviewStats,
  CampaignFilters,
  CampaignPage,
  CampaignRecord,
  CampaignAnalytics,
  AudiencePreviewResult,
  NotificationTemplateRecord,
  CreateCampaignInput,
  UpdateCampaignInput,
  CreateTemplateInput,
  TargetCriteria,
  RecurringConfig,
  NotificationCategory,
} from './notification-types';

const base = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/notifications`;

const templateBase = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/notification-templates`;

const auth = (accessToken: string) => ({
  Authorization: `Bearer ${accessToken}`,
});

export const notificationApi = {
  overview(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<CampaignOverviewStats>(`${base(editionId)}/overview`, {
      headers: auth(accessToken),
      signal,
    });
  },

  listCampaigns(
    accessToken: string,
    editionId: string,
    filters: CampaignFilters,
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '') {
        params.set(key, String(value));
      }
    }
    return apiRequest<CampaignPage>(`${base(editionId)}/campaigns?${params}`, {
      headers: auth(accessToken),
      signal,
    });
  },

  getCampaign(accessToken: string, editionId: string, campaignId: string, signal?: AbortSignal) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        headers: auth(accessToken),
        signal,
      }
    );
  },

  createCampaign(accessToken: string, editionId: string, input: CreateCampaignInput) {
    return apiRequest<CampaignRecord>(`${base(editionId)}/campaigns`, {
      method: 'POST',
      headers: auth(accessToken),
      body: JSON.stringify(input),
    });
  },

  updateCampaign(
    accessToken: string,
    editionId: string,
    campaignId: string,
    input: UpdateCampaignInput
  ) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}`,
      {
        method: 'PATCH',
        headers: auth(accessToken),
        body: JSON.stringify(input),
      }
    );
  },

  sendCampaign(accessToken: string, editionId: string, campaignId: string) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/send`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  scheduleCampaign(
    accessToken: string,
    editionId: string,
    campaignId: string,
    scheduledAt: string,
    timezone?: string,
    recurringConfig?: RecurringConfig
  ) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/schedule`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({ scheduledAt, timezone, recurringConfig }),
      }
    );
  },

  cancelCampaign(accessToken: string, editionId: string, campaignId: string) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/cancel`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  duplicateCampaign(accessToken: string, editionId: string, campaignId: string) {
    return apiRequest<CampaignRecord>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/duplicate`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  retryCampaign(accessToken: string, editionId: string, campaignId: string) {
    return apiRequest<{ retriedCount: number }>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/retry`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  analytics(accessToken: string, editionId: string, campaignId: string, signal?: AbortSignal) {
    return apiRequest<CampaignAnalytics>(
      `${base(editionId)}/campaigns/${encodeURIComponent(campaignId)}/analytics`,
      {
        headers: auth(accessToken),
        signal,
      }
    );
  },

  previewAudience(
    accessToken: string,
    editionId: string,
    targetCriteria: TargetCriteria,
    sampleLimit = 10,
    signal?: AbortSignal
  ) {
    return apiRequest<AudiencePreviewResult>(`${base(editionId)}/audience/preview`, {
      method: 'POST',
      headers: auth(accessToken),
      body: JSON.stringify({ targetCriteria, sampleLimit }),
      signal,
    });
  },

  testSend(
    accessToken: string,
    editionId: string,
    input: {
      title: string;
      body: string;
      category?: NotificationCategory;
      priority?: 'NORMAL' | 'HIGH' | 'URGENT';
      deepLinkRoute?: string;
      actionButtonText?: string;
      actionButtonUrl?: string;
    }
  ) {
    return apiRequest<{ success: boolean; activeDevicesReached: number }>(
      `${base(editionId)}/test-send`,
      {
        method: 'POST',
        headers: auth(accessToken),
        body: JSON.stringify(input),
      }
    );
  },

  listTemplates(
    accessToken: string,
    editionId: string,
    category?: NotificationCategory,
    signal?: AbortSignal
  ) {
    const url = category
      ? `${templateBase(editionId)}?category=${encodeURIComponent(category)}`
      : templateBase(editionId);
    return apiRequest<NotificationTemplateRecord[]>(url, {
      headers: auth(accessToken),
      signal,
    });
  },

  createTemplate(accessToken: string, editionId: string, input: CreateTemplateInput) {
    return apiRequest<NotificationTemplateRecord>(templateBase(editionId), {
      method: 'POST',
      headers: auth(accessToken),
      body: JSON.stringify(input),
    });
  },

  updateTemplate(
    accessToken: string,
    editionId: string,
    templateId: string,
    input: Partial<CreateTemplateInput>
  ) {
    return apiRequest<NotificationTemplateRecord>(
      `${templateBase(editionId)}/${encodeURIComponent(templateId)}`,
      {
        method: 'PATCH',
        headers: auth(accessToken),
        body: JSON.stringify(input),
      }
    );
  },

  deleteTemplate(accessToken: string, editionId: string, templateId: string) {
    return apiRequest<{ success: boolean; deletedId: string }>(
      `${templateBase(editionId)}/${encodeURIComponent(templateId)}`,
      {
        method: 'DELETE',
        headers: auth(accessToken),
      }
    );
  },

  getSessionReminderSettings(
    accessToken: string,
    editionId: string,
    periodDays = 7,
    signal?: AbortSignal
  ) {
    return apiRequest<import('./notification-types').SessionReminderSettingsSnapshot>(
      `${base(editionId)}/settings/session-reminders?periodDays=${periodDays}`,
      {
        headers: auth(accessToken),
        signal,
      }
    );
  },

  updateSessionReminderSettings(
    accessToken: string,
    editionId: string,
    input: { enabled: boolean; reason?: string }
  ) {
    return apiRequest<{
      previousValue: boolean;
      newValue: boolean;
      suppressedPendingCount: number;
      snapshot: import('./notification-types').SessionReminderSettingsSnapshot;
    }>(`${base(editionId)}/settings/session-reminders`, {
      method: 'PUT',
      headers: auth(accessToken),
      body: JSON.stringify(input),
    });
  },
};
