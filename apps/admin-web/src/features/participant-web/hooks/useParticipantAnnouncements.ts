'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  participantAnnouncementsApi,
  type MarkAnnouncementReadResponse,
  type ParticipantAnnouncementItem,
  type ParticipantAnnouncementListResponse,
  type ParticipantAnnouncementQueryParams,
} from '../api/participant-announcements';
import { ParticipantApiError } from '../api/participant-client';

export const participantAnnouncementQueryKeys = {
  listRoot: (editionId?: string) =>
    ['participant', 'announcements', 'list', editionId] as const,
  list: (
    editionId?: string,
    userId?: string,
    params?: ParticipantAnnouncementQueryParams,
  ) =>
    [
      'participant',
      'announcements',
      'list',
      editionId,
      userId,
      params?.page ?? 1,
      params?.limit ?? 20,
      params?.read ?? 'all',
    ] as const,
  detail: (editionId?: string, announcementId?: string, userId?: string) =>
    ['participant', 'announcements', 'detail', editionId, announcementId, userId] as const,
  // Must match participant-hub.ts query key so Dashboard & AppShell update consistently
  unreadCount: (editionId?: string) =>
    ['participant', 'announcements', 'unread-count', editionId] as const,
};

function shouldRetryRequest(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantAnnouncements(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  params: ParticipantAnnouncementQueryParams = { page: 1, limit: 20 },
) {
  return useQuery<ParticipantAnnouncementListResponse>({
    queryKey: participantAnnouncementQueryKeys.list(conferenceEditionId, userId, params),
    queryFn: ({ signal }) =>
      participantAnnouncementsApi.getAnnouncements(conferenceEditionId!, params, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 30_000,
    retry: shouldRetryRequest,
  });
}

export function useParticipantAnnouncementDetail(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  announcementId: string,
) {
  const queryClient = useQueryClient();
  const [markReadError, setMarkReadError] = useState<string | null>(null);
  const attemptedAutoMarkRef = useRef<string | null>(null);
  const inFlightAnnouncementRef = useRef<string | null>(null);

  const detailKey = participantAnnouncementQueryKeys.detail(
    conferenceEditionId,
    announcementId,
    userId,
  );

  const detailQuery = useQuery<ParticipantAnnouncementItem>({
    queryKey: detailKey,
    queryFn: ({ signal }) =>
      participantAnnouncementsApi.getAnnouncementDetail(
        conferenceEditionId!,
        announcementId,
        signal,
      ),
    enabled: Boolean(conferenceEditionId && userId && announcementId),
    staleTime: 30_000,
    retry: shouldRetryRequest,
  });

  const markReadMutation = useMutation<MarkAnnouncementReadResponse, unknown, string>({
    mutationFn: async (targetId) => {
      if (!conferenceEditionId) {
        throw new Error('Conference edition context is required.');
      }
      return participantAnnouncementsApi.markAnnouncementRead(
        conferenceEditionId,
        targetId,
      );
    },
    onSuccess: (res, targetId) => {
      setMarkReadError(null);
      const effectiveReadAt = res.readAt || new Date().toISOString();

      // Update detail item strictly after backend confirmation
      queryClient.setQueryData<ParticipantAnnouncementItem>(detailKey, (prev) =>
        prev ? { ...prev, readAt: effectiveReadAt } : prev,
      );

      // Update cached lists cleanly and invalidate unread count + lists
      queryClient.setQueriesData<ParticipantAnnouncementListResponse>(
        { queryKey: participantAnnouncementQueryKeys.listRoot(conferenceEditionId) },
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            announcements: prev.announcements.map((item) =>
              item.id === targetId ? { ...item, readAt: effectiveReadAt } : item,
            ),
          };
        },
      );

      if (res.changed) {
        queryClient.setQueryData<number>(
          participantAnnouncementQueryKeys.unreadCount(conferenceEditionId),
          (prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : prev),
        );
      }

      void queryClient.invalidateQueries({
        queryKey: participantAnnouncementQueryKeys.unreadCount(conferenceEditionId),
      });
      void queryClient.invalidateQueries({
        queryKey: participantAnnouncementQueryKeys.listRoot(conferenceEditionId),
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not mark this announcement as read. Please try again.';
      setMarkReadError(msg);
    },
    onSettled: () => {
      inFlightAnnouncementRef.current = null;
    },
  });

  const markRead = useCallback(
    (targetId: string) => {
      if (!conferenceEditionId || !userId || !targetId) return;
      if (inFlightAnnouncementRef.current === targetId || markReadMutation.isPending) {
        return;
      }
      inFlightAnnouncementRef.current = targetId;
      setMarkReadError(null);
      markReadMutation.mutate(targetId);
    },
    [conferenceEditionId, markReadMutation, userId],
  );

  // Reset per-announcement auto-mark tracker when edition or ID changes
  useEffect(() => {
    attemptedAutoMarkRef.current = null;
    setMarkReadError(null);
  }, [conferenceEditionId, announcementId]);

  // Automatically mark unread published announcement as read once detail loads
  useEffect(() => {
    const item = detailQuery.data;
    if (!item || item.readAt !== null) return;
    const trackingKey = `${conferenceEditionId ?? ''}:${item.id}`;
    if (attemptedAutoMarkRef.current === trackingKey) return;
    attemptedAutoMarkRef.current = trackingKey;
    markRead(item.id);
  }, [conferenceEditionId, detailQuery.data, markRead]);

  return {
    announcement: detailQuery.data ?? null,
    isLoading: detailQuery.isLoading,
    isError: detailQuery.isError,
    error: detailQuery.error,
    refetch: detailQuery.refetch,
    isMarkingRead: markReadMutation.isPending,
    markReadError,
    retryMarkRead: () => {
      if (detailQuery.data?.id) {
        markRead(detailQuery.data.id);
      }
    },
  };
}
