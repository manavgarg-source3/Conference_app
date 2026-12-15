'use client';

import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  participantScheduleApi,
  type ParticipantBookmarkRecord,
  type ParticipantSessionItem,
} from '../api/participant-schedule';
import { ParticipantApiError } from '../api/participant-client';

export const participantScheduleQueryKeys = {
  schedule: (editionId?: string) => ['participant', 'schedule', editionId] as const,
  session: (editionId?: string, sessionId?: string) =>
    ['participant', 'schedule', editionId, 'session', sessionId] as const,
  tracks: (editionId?: string) => ['participant', 'tracks', editionId] as const,
  bookmarks: (editionId?: string, userId?: string) =>
    ['participant', 'bookmarks', editionId, userId] as const,
  speakerSchedule: (editionId?: string, speakerId?: string) =>
    ['participant', 'speaker-schedule', editionId, speakerId] as const,
};

export function useParticipantSchedule(conferenceEditionId: string | undefined) {
  const query = useQuery({
    queryKey: participantScheduleQueryKeys.schedule(conferenceEditionId),
    queryFn: ({ signal }) => participantScheduleApi.getSchedule(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId),
    staleTime: 60_000,
  });

  const { allSessions, dates } = useMemo(() => {
    const groups = query.data?.groups ?? [];
    const sessions: ParticipantSessionItem[] = [];
    const dateSet = new Set<string>();

    for (const group of groups) {
      for (const s of group.sessions ?? []) {
        sessions.push(s);
        if (s.sessionDate) dateSet.add(s.sessionDate);
      }
    }

    return {
      allSessions: sessions,
      dates: Array.from(dateSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [query.data]);

  return {
    ...query,
    allSessions,
    dates,
  };
}

export function useParticipantTracks(conferenceEditionId: string | undefined) {
  return useQuery({
    queryKey: participantScheduleQueryKeys.tracks(conferenceEditionId),
    queryFn: ({ signal }) => participantScheduleApi.getTracks(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId),
    staleTime: 5 * 60_000,
  });
}

export function useParticipantBookmarks(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);
  const queryKey = participantScheduleQueryKeys.bookmarks(conferenceEditionId, userId);

  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => participantScheduleApi.getBookmarks(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
  });

  const bookmarkedIds = useMemo(
    () => new Set((query.data ?? []).map((b) => b.sessionId)),
    [query.data],
  );

  const mutation = useMutation({
    mutationFn: async ({
      sessionId,
      remove,
    }: {
      sessionId: string;
      remove: boolean;
    }) => {
      if (!conferenceEditionId) throw new Error('Conference edition is required.');
      if (remove) {
        return participantScheduleApi.removeBookmark(conferenceEditionId, sessionId);
      }
      return participantScheduleApi.addBookmark(conferenceEditionId, sessionId);
    },
    onMutate: async ({ sessionId, remove }) => {
      setBookmarkError(null);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ParticipantBookmarkRecord[]>(queryKey) ?? [];
      const next = remove
        ? previous.filter((b) => b.sessionId !== sessionId)
        : [
            ...previous.filter((b) => b.sessionId !== sessionId),
            { sessionId, bookmarkedAt: new Date().toISOString() },
          ];
      queryClient.setQueryData(queryKey, next);
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      setBookmarkError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not update bookmark. Please try again.',
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const toggleBookmark = useCallback(
    (sessionId: string) => {
      if (!conferenceEditionId || !userId || mutation.isPending) return;
      mutation.mutate({ sessionId, remove: bookmarkedIds.has(sessionId) });
    },
    [bookmarkedIds, conferenceEditionId, mutation, userId],
  );

  return {
    bookmarks: query.data ?? [],
    bookmarkedIds,
    isBookmarked: (sessionId: string) => bookmarkedIds.has(sessionId),
    isLoading: query.isLoading,
    isUpdating: mutation.isPending,
    bookmarkError,
    clearBookmarkError: () => setBookmarkError(null),
    toggleBookmark,
    refetch: query.refetch,
  };
}
