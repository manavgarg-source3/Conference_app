'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { notificationApi } from '../api/notification-api';
import type {
  CampaignFilters,
  CreateCampaignInput,
  UpdateCampaignInput,
  CreateTemplateInput,
  TargetCriteria,
  RecurringConfig,
  NotificationCategory,
} from '../api/notification-types';

export function useNotificationOverview(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['notifications-overview', editionId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.overview(accessToken, editionId, signal);
    },
    enabled: Boolean(
      accessToken &&
        editionId &&
        (hasPermission('notification.campaign.read') || hasPermission('notification.campaign.manage'))
    ),
  });
}

export function useNotificationCampaigns(
  editionId: string | undefined,
  filters: CampaignFilters
) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['notification-campaigns', editionId, filters],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.listCampaigns(accessToken, editionId, filters, signal);
    },
    enabled: Boolean(
      accessToken &&
        editionId &&
        (hasPermission('notification.campaign.read') || hasPermission('notification.campaign.manage'))
    ),
  });
}

export function useCampaignAnalytics(
  editionId: string | undefined,
  campaignId: string | null
) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['campaign-analytics', editionId, campaignId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId || !campaignId) {
        throw new Error('Campaign details unavailable.');
      }
      return notificationApi.analytics(accessToken, editionId, campaignId, signal);
    },
    enabled: Boolean(
      accessToken &&
        editionId &&
        campaignId &&
        (hasPermission('notification.analytics.read') ||
          hasPermission('notification.campaign.manage'))
    ),
  });
}

export function useNotificationTemplates(
  editionId: string | undefined,
  category?: NotificationCategory
) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['notification-templates', editionId, category],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.listTemplates(accessToken, editionId, category, signal);
    },
    enabled: Boolean(
      accessToken &&
        editionId &&
        (hasPermission('notification.campaign.read') ||
          hasPermission('notification.template.manage') ||
          hasPermission('notification.campaign.manage'))
    ),
  });
}

export function useAudiencePreviewMutation(editionId: string | undefined) {
  const { accessToken } = useSession();
  return useMutation({
    mutationFn: ({
      criteria,
      sampleLimit = 10,
    }: {
      criteria: TargetCriteria;
      sampleLimit?: number;
    }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.previewAudience(accessToken, editionId, criteria, sampleLimit);
    },
  });
}

export function useNotificationTestSend(editionId: string | undefined) {
  const { accessToken } = useSession();
  return useMutation({
    mutationFn: (input: {
      title: string;
      body: string;
      category?: NotificationCategory;
      priority?: 'NORMAL' | 'HIGH' | 'URGENT';
      deepLinkRoute?: string;
      actionButtonText?: string;
      actionButtonUrl?: string;
    }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.testSend(accessToken, editionId, input);
    },
  });
}

export function useNotificationCampaignMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['notification-campaigns', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['notifications-overview', editionId] }),
    ]);
  };

  const create = useMutation({
    mutationFn: (input: CreateCampaignInput) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.createCampaign(accessToken, editionId, input);
    },
    onSuccess: refresh,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCampaignInput }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.updateCampaign(accessToken, editionId, id, input);
    },
    onSuccess: refresh,
  });

  const send = useMutation({
    mutationFn: (campaignId: string) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.sendCampaign(accessToken, editionId, campaignId);
    },
    onSuccess: refresh,
  });

  const schedule = useMutation({
    mutationFn: ({
      campaignId,
      scheduledAt,
      timezone,
      recurringConfig,
    }: {
      campaignId: string;
      scheduledAt: string;
      timezone?: string;
      recurringConfig?: RecurringConfig;
    }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.scheduleCampaign(
        accessToken,
        editionId,
        campaignId,
        scheduledAt,
        timezone,
        recurringConfig
      );
    },
    onSuccess: refresh,
  });

  const cancel = useMutation({
    mutationFn: (campaignId: string) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.cancelCampaign(accessToken, editionId, campaignId);
    },
    onSuccess: refresh,
  });

  const duplicate = useMutation({
    mutationFn: (campaignId: string) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.duplicateCampaign(accessToken, editionId, campaignId);
    },
    onSuccess: refresh,
  });

  const retry = useMutation({
    mutationFn: (campaignId: string) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.retryCampaign(accessToken, editionId, campaignId);
    },
    onSuccess: refresh,
  });

  return { create, update, send, schedule, cancel, duplicate, retry };
}

export function useNotificationTemplateMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['notification-templates', editionId] });
  };

  const create = useMutation({
    mutationFn: (input: CreateTemplateInput) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.createTemplate(accessToken, editionId, input);
    },
    onSuccess: refresh,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CreateTemplateInput> }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.updateTemplate(accessToken, editionId, id, input);
    },
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (templateId: string) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.deleteTemplate(accessToken, editionId, templateId);
    },
    onSuccess: refresh,
  });

  return { create, update, remove };
}

export function useSessionReminderSettings(editionId: string | undefined, periodDays = 7) {
  const { accessToken, hasPermission } = useSession();

  return useQuery({
    queryKey: ['session-reminder-settings', editionId, periodDays],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required');
      return notificationApi.getSessionReminderSettings(accessToken, editionId, periodDays, signal);
    },
    enabled: Boolean(
      accessToken &&
        editionId &&
        (hasPermission('notification.campaign.read') ||
          hasPermission('notification.analytics.read') ||
          hasPermission('notification.campaign.manage'))
    ),
    refetchInterval: 30_000,
  });
}

export function useUpdateSessionReminderSettings(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { enabled: boolean; reason?: string }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return notificationApi.updateSessionReminderSettings(accessToken, editionId, input);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['session-reminder-settings', editionId],
      });
    },
  });
}
