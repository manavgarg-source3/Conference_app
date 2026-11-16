import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { scheduleApi } from '../../../api/schedule.api';
import { useAuth } from '../../auth/AuthContext';
import { networkService } from '../../../services/network.service';
import { scheduleQueryKeys } from './useSchedule';
import type { BookmarkRecord } from '../../../types/schedule';

export interface PendingBookmarkOp {
  id: string;
  sessionId: string;
  action: 'ADD' | 'REMOVE';
  timestamp: number;
}

export const getBookmarksStorageKey = (userId: string, editionId: string) =>
  `CONFERENCE_APP_BOOKMARKS_${userId}_${editionId}`;

export const getPendingQueueStorageKey = (userId: string, editionId: string) =>
  `CONFERENCE_APP_PENDING_BOOKMARKS_${userId}_${editionId}`;

export function useBookmarks(conferenceEditionId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id || 'anonymous';
  const isSyncingRef = useRef(false);
  const [hasPendingSync, setHasPendingSync] = useState(false);

  const queryKey = scheduleQueryKeys.bookmarks(conferenceEditionId, userId);
  const storageKey = getBookmarksStorageKey(userId, conferenceEditionId);
  const queueStorageKey = getPendingQueueStorageKey(userId, conferenceEditionId);

  // 1. Load cached bookmarks as initial query data if available
  const {
    data: bookmarks = [],
    isLoading,
    refetch,
  } = useQuery<BookmarkRecord[]>({
    queryKey,
    queryFn: async () => {
      try {
        const records = await scheduleApi.getBookmarks(conferenceEditionId);
        // Backup to AsyncStorage
        try {
          await AsyncStorage.setItem(storageKey, JSON.stringify(records));
        } catch {
          // ignore
        }
        return records;
      } catch (err) {
        // Fallback to local storage if offline or request failed
        try {
          const cached = await AsyncStorage.getItem(storageKey);
          if (cached) {
            return JSON.parse(cached) as BookmarkRecord[];
          }
        } catch {
          // ignore
        }
        throw err;
      }
    },
    enabled: Boolean(conferenceEditionId && user?.id),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  // Fast lookup set of bookmarked session IDs
  const bookmarkedSessionIds = useMemo(() => {
    return new Set(bookmarks.map((b) => b.sessionId));
  }, [bookmarks]);

  const isBookmarked = useCallback(
    (sessionId: string): boolean => {
      return bookmarkedSessionIds.has(sessionId);
    },
    [bookmarkedSessionIds]
  );

  // 2. Queue management helpers
  const loadPendingQueue = useCallback(async (): Promise<PendingBookmarkOp[]> => {
    try {
      const raw = await AsyncStorage.getItem(queueStorageKey);
      if (raw) {
        return JSON.parse(raw) as PendingBookmarkOp[];
      }
    } catch {
      // ignore
    }
    return [];
  }, [queueStorageKey]);

  const savePendingQueue = useCallback(
    async (queue: PendingBookmarkOp[]): Promise<void> => {
      try {
        if (queue.length === 0) {
          await AsyncStorage.removeItem(queueStorageKey);
          setHasPendingSync(false);
        } else {
          await AsyncStorage.setItem(queueStorageKey, JSON.stringify(queue));
          setHasPendingSync(true);
        }
      } catch {
        // ignore
      }
    },
    [queueStorageKey]
  );

  // Check pending queue status on mount or conference change
  useEffect(() => {
    if (!user?.id || !conferenceEditionId) return;
    loadPendingQueue().then((q) => setHasPendingSync(q.length > 0));
  }, [user?.id, conferenceEditionId, loadPendingQueue]);

  // 3. Process pending queue reconciliation
  const reconcilePendingQueue = useCallback(async () => {
    if (isSyncingRef.current || !user?.id || !conferenceEditionId) {
      return;
    }

    const queue = await loadPendingQueue();
    if (queue.length === 0) {
      setHasPendingSync(false);
      return;
    }

    isSyncingRef.current = true;
    const remaining: PendingBookmarkOp[] = [];

    try {
      for (const op of queue) {
        try {
          if (op.action === 'ADD') {
            await scheduleApi.addBookmark(conferenceEditionId, op.sessionId);
          } else {
            await scheduleApi.removeBookmark(conferenceEditionId, op.sessionId);
          }
        } catch (opErr: unknown) {
          const status = (opErr as { response?: { status?: number } })?.response?.status;
          // If server returns 404 on delete, or 400 with already bookmarked, it's already reconciled!
          // Only keep in queue if it's a network error (no response) or server error (5xx)
          if (!status || status >= 500) {
            remaining.push(op);
          }
        }
      }

      await savePendingQueue(remaining);
      // Synchronize query cache with server truth
      await queryClient.invalidateQueries({ queryKey });
    } finally {
      isSyncingRef.current = false;
      setHasPendingSync(remaining.length > 0);
    }
  }, [user?.id, conferenceEditionId, loadPendingQueue, savePendingQueue, queryClient, queryKey]);

  // 4. Subscribe to network reconnection
  useEffect(() => {
    if (!user?.id || !conferenceEditionId) return;

    const unsubscribe = networkService.subscribe((status) => {
      if (!status.isOffline) {
        reconcilePendingQueue();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [user?.id, conferenceEditionId, reconcilePendingQueue]);

  // 5. Optimistic toggle bookmark
  const toggleBookmark = useCallback(
    async (sessionId: string) => {
      if (!user?.id || !conferenceEditionId) return;

      const currentlyBookmarked = bookmarkedSessionIds.has(sessionId);
      const targetAction: 'ADD' | 'REMOVE' = currentlyBookmarked ? 'REMOVE' : 'ADD';

      // 1. Optimistically update TanStack query data
      queryClient.setQueryData<BookmarkRecord[]>(queryKey, (old = []) => {
        if (targetAction === 'ADD') {
          return [...old, { sessionId, bookmarkedAt: new Date().toISOString() }];
        } else {
          return old.filter((b) => b.sessionId !== sessionId);
        }
      });

      // 2. Update local storage cache
      const updatedList = targetAction === 'ADD'
        ? [...bookmarks.filter((b) => b.sessionId !== sessionId), { sessionId, bookmarkedAt: new Date().toISOString() }]
        : bookmarks.filter((b) => b.sessionId !== sessionId);

      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(updatedList));
      } catch {
        // ignore
      }

      // 3. Update pending queue
      const currentQueue = await loadPendingQueue();
      const existingOpIndex = currentQueue.findIndex((op) => op.sessionId === sessionId);

      let newQueue: PendingBookmarkOp[];
      if (existingOpIndex >= 0) {
        const existingOp = currentQueue[existingOpIndex];
        if (existingOp && existingOp.action !== targetAction) {
          // If opposing action was pending, they cancel out!
          newQueue = currentQueue.filter((_, idx) => idx !== existingOpIndex);
        } else {
          newQueue = [...currentQueue];
        }
      } else {
        newQueue = [
          ...currentQueue,
          {
            id: `${Date.now()}_${sessionId}_${targetAction}`,
            sessionId,
            action: targetAction,
            timestamp: Date.now(),
          },
        ];
      }

      await savePendingQueue(newQueue);

      // 4. If online, attempt immediate sync
      const netStatus = await networkService.getStatus();
      if (!netStatus.isOffline) {
        await reconcilePendingQueue();
      }
    },
    [
      user?.id,
      conferenceEditionId,
      bookmarkedSessionIds,
      queryClient,
      queryKey,
      bookmarks,
      storageKey,
      loadPendingQueue,
      savePendingQueue,
      reconcilePendingQueue,
    ]
  );

  return {
    bookmarks,
    bookmarkedSessionIds,
    isBookmarked,
    toggleBookmark,
    isLoading,
    refetch,
    reconcilePendingQueue,
    hasPendingSync,
  };
}
