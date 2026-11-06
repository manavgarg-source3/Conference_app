'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { announcementApi } from '../api/announcement-api';
import type { AnnouncementFilters, AnnouncementInput } from '../api/announcement-types';

export function useAnnouncementDirectory(editionId: string | undefined, filters: AnnouncementFilters) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['announcements', editionId, filters],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.list(accessToken, editionId, filters, signal);
    },
    enabled: Boolean(accessToken && editionId && (hasPermission('announcement.admin.read') || hasPermission('announcement.manage'))),
  });
}

export function useEligibleAnnouncementAudiences(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['announcement-audiences', editionId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.eligibleAudiences(accessToken, editionId, signal);
    },
    enabled: Boolean(accessToken && editionId && (hasPermission('announcement.create') || hasPermission('announcement.manage'))),
  });
}

export function useAnnouncementAnalytics(editionId: string | undefined, announcementId: string | null) {
  const { accessToken, hasPermission } = useSession();
  return useQuery({
    queryKey: ['announcement-analytics', editionId, announcementId],
    queryFn: () => {
      if (!accessToken || !editionId || !announcementId) throw new Error('Announcement unavailable.');
      return announcementApi.analytics(accessToken, editionId, announcementId);
    },
    enabled: Boolean(accessToken && editionId && announcementId && (hasPermission('announcement.analytics.read') || hasPermission('announcement.manage'))),
  });
}

export function useAnnouncementMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  const refresh = async () => { await queryClient.invalidateQueries({ queryKey: ['announcements', editionId] }); };
  const create = useMutation({
    mutationFn: (input: AnnouncementInput) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.create(accessToken, editionId, input);
    }, onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<AnnouncementInput> }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.update(accessToken, editionId, id, input);
    }, onSuccess: refresh,
  });
  const createAndPublish = useMutation({
    mutationFn: (input: AnnouncementInput) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.createAndPublish(accessToken, editionId, input);
    }, onSuccess: refresh,
  });
  const action = useMutation({
    mutationFn: ({ id, action, scheduledAt }: { id: string; action: 'publish' | 'schedule' | 'cancel' | 'archive'; scheduledAt?: string }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return announcementApi.action(accessToken, editionId, id, action, scheduledAt ? { scheduledAt } : undefined);
    }, onSuccess: refresh,
  });
  return { create, createAndPublish, update, action };
}
