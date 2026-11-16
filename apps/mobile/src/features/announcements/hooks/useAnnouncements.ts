import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { announcementApi } from '../../../api/announcement.api';
import { useAuth } from '../../auth/AuthContext';
import { networkService } from '../../../services/network.service';
import type {
  AnnouncementItem,
  AnnouncementListResponse,
  AnnouncementQueryParams,
} from '../../../types/announcement';

export const announcementQueryKeys = {
  all: ['announcements'] as const,
  list: (editionId: string, userId?: string, params?: AnnouncementQueryParams) =>
    ['announcements', editionId, userId || 'anonymous', params || {}] as const,
  detail: (editionId: string, announcementId: string, userId?: string) =>
    ['announcement-detail', editionId, announcementId, userId || 'anonymous'] as const,
  unreadCount: (editionId: string, userId?: string) =>
    ['announcement-unread-count', editionId, userId || 'anonymous'] as const,
};

export const getAnnouncementsStorageKey = (userId: string, editionId: string) =>
  `CONFERENCE_APP_ANNOUNCEMENTS_${userId}_${editionId}`;

export const getPendingReadsStorageKey = (userId: string, editionId: string) =>
  `CONFERENCE_APP_PENDING_ANNOUNCEMENT_READS_${userId}_${editionId}`;

export function useAnnouncements(
  conferenceEditionId: string,
  params?: AnnouncementQueryParams
) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id || 'anonymous';
  const isSyncingRef = useRef(false);
  const [hasPendingSync, setHasPendingSync] = useState(false);

  const queryKey = announcementQueryKeys.list(conferenceEditionId, userId, params);
  const storageKey = getAnnouncementsStorageKey(userId, conferenceEditionId);
  const queueKey = getPendingReadsStorageKey(userId, conferenceEditionId);

  // 1. Fetch announcements with fallback to offline storage
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery<AnnouncementListResponse>({
    queryKey,
    queryFn: async () => {
      try {
        const response = await announcementApi.getAnnouncements(
          conferenceEditionId,
          params
        );
        // Persist default (unfiltered or page 1) feed to AsyncStorage for offline reading
        if (!params?.read && (!params?.page || params.page === 1)) {
          try {
            await AsyncStorage.setItem(
              storageKey,
              JSON.stringify(response.announcements)
            );
          } catch {
            // ignore storage error
          }
        }
        return response;
      } catch (err) {
        // Fallback to offline cached announcements if available
        try {
          const cached = await AsyncStorage.getItem(storageKey);
          if (cached) {
            const announcements = JSON.parse(cached) as AnnouncementItem[];
            // Apply client-side read filter if offline and filter requested
            const filtered = params?.read === 'read'
              ? announcements.filter((a) => a.readAt !== null)
              : params?.read === 'unread'
              ? announcements.filter((a) => a.readAt === null)
              : announcements;

            return {
              announcements: filtered,
              pagination: {
                page: 1,
                limit: filtered.length,
                total: filtered.length,
                totalPages: 1,
              },
            };
          }
        } catch {
          // ignore parse error
        }
        throw err;
      }
    },
    enabled: Boolean(conferenceEditionId && user?.id),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  const announcements = useMemo(() => {
    return data?.announcements || [];
  }, [data]);

  // 2. Pending reads queue management
  const loadPendingQueue = useCallback(async (): Promise<string[]> => {
    try {
      const raw = await AsyncStorage.getItem(queueKey);
      if (raw) {
        return JSON.parse(raw) as string[];
      }
    } catch {
      // ignore
    }
    return [];
  }, [queueKey]);

  const savePendingQueue = useCallback(
    async (queue: string[]): Promise<void> => {
      try {
        if (queue.length === 0) {
          await AsyncStorage.removeItem(queueKey);
          setHasPendingSync(false);
        } else {
          await AsyncStorage.setItem(queueKey, JSON.stringify(queue));
          setHasPendingSync(true);
        }
      } catch {
        // ignore
      }
    },
    [queueKey]
  );

  useEffect(() => {
    if (!user?.id || !conferenceEditionId) return;
    loadPendingQueue().then((q) => setHasPendingSync(q.length > 0));
  }, [user?.id, conferenceEditionId, loadPendingQueue]);

  // 3. Reconcile pending reads
  const reconcilePendingReads = useCallback(async () => {
    if (isSyncingRef.current || !user?.id || !conferenceEditionId) {
      return;
    }

    const queue = await loadPendingQueue();
    if (queue.length === 0) {
      setHasPendingSync(false);
      return;
    }

    isSyncingRef.current = true;
    const remaining: string[] = [];

    try {
      for (const announcementId of queue) {
        try {
          await announcementApi.markAnnouncementRead(
            conferenceEditionId,
            announcementId
          );
        } catch (opErr: unknown) {
          const status = (opErr as { response?: { status?: number } })?.response?.status;
          // If server error or offline, keep in queue for next retry
          if (!status || status >= 500) {
            remaining.push(announcementId);
          }
        }
      }

      await savePendingQueue(remaining);

      // Invalidate queries to refresh counts and list
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['announcements', conferenceEditionId],
        }),
        queryClient.invalidateQueries({
          queryKey: announcementQueryKeys.unreadCount(conferenceEditionId, userId),
        }),
      ]);
    } finally {
      isSyncingRef.current = false;
      setHasPendingSync(remaining.length > 0);
    }
  }, [
    user?.id,
    conferenceEditionId,
    userId,
    loadPendingQueue,
    savePendingQueue,
    queryClient,
  ]);

  // Network reconnection listener
  useEffect(() => {
    if (!user?.id || !conferenceEditionId) return;

    const unsubscribe = networkService.subscribe((status) => {
      if (!status.isOffline) {
        reconcilePendingReads();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user?.id, conferenceEditionId, reconcilePendingReads]);

  // 4. Mark an announcement as read
  const markAsRead = useCallback(
    async (announcementId: string) => {
      if (!user?.id || !conferenceEditionId) return;

      const target = announcements.find((a) => a.id === announcementId);
      // If already marked as read, do nothing
      if (target && target.readAt !== null) {
        return;
      }

      const readTimestamp = new Date().toISOString();

      // Optimistically update list queries
      queryClient.setQueriesData<AnnouncementListResponse>(
        { queryKey: ['announcements', conferenceEditionId] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            announcements: old.announcements.map((a) =>
              a.id === announcementId ? { ...a, readAt: readTimestamp } : a
            ),
          };
        }
      );

      // Optimistically decrement unread count query
      queryClient.setQueryData<number>(
        announcementQueryKeys.unreadCount(conferenceEditionId, userId),
        (old = 0) => Math.max(0, old - 1)
      );

      // Update cached storage backup
      try {
        const cached = await AsyncStorage.getItem(storageKey);
        if (cached) {
          const parsed = JSON.parse(cached) as AnnouncementItem[];
          const updated = parsed.map((a) =>
            a.id === announcementId ? { ...a, readAt: readTimestamp } : a
          );
          await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
        }
      } catch {
        // ignore
      }

      // Check network status
      const netStatus = await networkService.getStatus();
      if (!netStatus.isOffline) {
        try {
          await announcementApi.markAnnouncementRead(
            conferenceEditionId,
            announcementId
          );
          // Invalidate unread-count to guarantee server synchronization
          queryClient.invalidateQueries({
            queryKey: announcementQueryKeys.unreadCount(conferenceEditionId, userId),
          });
        } catch {
          // If network failed, enqueue to pending
          const currentQueue = await loadPendingQueue();
          if (!currentQueue.includes(announcementId)) {
            await savePendingQueue([...currentQueue, announcementId]);
          }
        }
      } else {
        // Offline: enqueue
        const currentQueue = await loadPendingQueue();
        if (!currentQueue.includes(announcementId)) {
          await savePendingQueue([...currentQueue, announcementId]);
        }
      }
    },
    [
      user?.id,
      conferenceEditionId,
      announcements,
      queryClient,
      userId,
      storageKey,
      loadPendingQueue,
      savePendingQueue,
    ]
  );

  return {
    announcements,
    pagination: data?.pagination,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    markAsRead,
    hasPendingSync,
  };
}
