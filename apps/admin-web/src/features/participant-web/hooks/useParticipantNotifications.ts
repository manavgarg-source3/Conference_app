'use client';

import { useCallback, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  participantNotificationsApi,
  type ParticipantNotificationItem,
  type ParticipantNotificationListResponse,
  type ParticipantNotificationQueryParams,
} from '../api/participant-notifications';
import { ParticipantApiError } from '../api/participant-client';

export const participantNotificationQueryKeys = {
  listRoot: (editionId?: string) =>
    ['participant', 'notifications', 'list', editionId] as const,
  list: (
    editionId?: string,
    userId?: string,
    params?: ParticipantNotificationQueryParams,
  ) =>
    [
      'participant',
      'notifications',
      'list',
      editionId,
      userId,
      params?.page ?? 1,
      params?.limit ?? 20,
      params?.type ?? 'all',
      Boolean(params?.unreadOnly),
    ] as const,
  // Must match participant-hub.ts query key so Dashboard & AppShell stay in sync
  unreadCount: (editionId?: string) =>
    ['participant', 'notifications', 'unread-count', editionId] as const,
};

function shouldRetryNotificationQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantNotifications(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  params: ParticipantNotificationQueryParams,
) {
  const queryClient = useQueryClient();
  const [readError, setReadError] = useState<string | null>(null);
  const inFlightIdsRef = useRef<Set<string>>(new Set());

  const listQuery = useQuery<ParticipantNotificationListResponse>({
    queryKey: participantNotificationQueryKeys.list(conferenceEditionId, userId, params),
    queryFn: ({ signal }) =>
      participantNotificationsApi.getNotifications(
        {
          ...params,
          ...(conferenceEditionId ? { conferenceEditionId } : {}),
        },
        signal,
      ),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 30_000,
    retry: shouldRetryNotificationQuery,
  });

  const markReadMutation = useMutation<ParticipantNotificationItem, unknown, string>({
    mutationFn: (notificationId) => participantNotificationsApi.markAsRead(notificationId),
    onSuccess: (updated) => {
      setReadError(null);
      const readAt = updated.readAt ?? new Date().toISOString();

      // Update cached lists only after server confirmation
      queryClient.setQueriesData<ParticipantNotificationListResponse>(
        { queryKey: participantNotificationQueryKeys.listRoot(conferenceEditionId) },
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            unreadCount: Math.max(0, prev.unreadCount - 1),
            items: prev.items.map((item) =>
              item.id === updated.id ? { ...item, readAt } : item,
            ),
          };
        },
      );

      queryClient.setQueryData<number>(
        participantNotificationQueryKeys.unreadCount(conferenceEditionId),
        (prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : prev),
      );

      void queryClient.invalidateQueries({
        queryKey: participantNotificationQueryKeys.unreadCount(conferenceEditionId),
      });
      void queryClient.invalidateQueries({
        queryKey: participantNotificationQueryKeys.listRoot(conferenceEditionId),
      });
    },
    onError: (err) => {
      setReadError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not mark notification as read. Please try again.',
      );
    },
    onSettled: (_data, _err, notificationId) => {
      inFlightIdsRef.current.delete(notificationId);
    },
  });

  const markAllMutation = useMutation<{ updatedCount: number }, unknown, void>({
    mutationFn: () => participantNotificationsApi.markAllAsRead(conferenceEditionId),
    onSuccess: () => {
      setReadError(null);
      const nowIso = new Date().toISOString();

      queryClient.setQueriesData<ParticipantNotificationListResponse>(
        { queryKey: participantNotificationQueryKeys.listRoot(conferenceEditionId) },
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            unreadCount: 0,
            items: prev.items.map((item) =>
              item.readAt === null ? { ...item, readAt: nowIso } : item,
            ),
          };
        },
      );

      queryClient.setQueryData<number>(
        participantNotificationQueryKeys.unreadCount(conferenceEditionId),
        0,
      );

      void queryClient.invalidateQueries({
        queryKey: participantNotificationQueryKeys.unreadCount(conferenceEditionId),
      });
      void queryClient.invalidateQueries({
        queryKey: participantNotificationQueryKeys.listRoot(conferenceEditionId),
      });
    },
    onError: (err) => {
      setReadError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not mark all notifications as read. Please try again.',
      );
    },
  });

  const markAsRead = useCallback(
    async (notificationId: string): Promise<ParticipantNotificationItem | null> => {
      if (!conferenceEditionId || !userId || !notificationId) return null;
      if (inFlightIdsRef.current.has(notificationId)) return null;
      inFlightIdsRef.current.add(notificationId);
      setReadError(null);
      try {
        return await markReadMutation.mutateAsync(notificationId);
      } catch {
        return null;
      }
    },
    [conferenceEditionId, markReadMutation, userId],
  );

  const markAllAsRead = useCallback(async () => {
    if (!conferenceEditionId || !userId || markAllMutation.isPending) return;
    setReadError(null);
    try {
      await markAllMutation.mutateAsync();
    } catch {
      // handled in onError
    }
  }, [conferenceEditionId, markAllMutation, userId]);

  return {
    items: listQuery.data?.items ?? [],
    total: listQuery.data?.total ?? 0,
    unreadCount: listQuery.data?.unreadCount ?? 0,
    page: listQuery.data?.page ?? 1,
    totalPages: listQuery.data?.totalPages ?? 1,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    isError: listQuery.isError,
    error: listQuery.error,
    refetch: listQuery.refetch,
    markAsRead,
    markAllAsRead,
    isMarkingRead: markReadMutation.isPending,
    isMarkingAllRead: markAllMutation.isPending,
    readError,
    clearReadError: () => setReadError(null),
  };
}
