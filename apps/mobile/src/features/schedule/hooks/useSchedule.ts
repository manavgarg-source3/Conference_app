import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { scheduleApi, type ScheduleQueryParams } from '../../../api/schedule.api';
import type { SessionItem, TrackItem, ScheduleResponse } from '../../../types/schedule';

export const scheduleQueryKeys = {
  all: ['schedule'] as const,
  schedule: (editionId: string, params?: ScheduleQueryParams) =>
    ['schedule', editionId, params || {}] as const,
  tracks: (editionId: string) => ['tracks', editionId] as const,
  bookmarks: (editionId: string, userId?: string) =>
    ['bookmarks', editionId, userId || 'anonymous'] as const,
};

/**
 * Fetch conference programme schedule grouped by date.
 */
export function useConferenceSchedule(
  conferenceEditionId: string,
  params?: ScheduleQueryParams
) {
  const query = useQuery({
    queryKey: scheduleQueryKeys.schedule(conferenceEditionId, params),
    queryFn: () => scheduleApi.getSchedule(conferenceEditionId, params),
    enabled: Boolean(conferenceEditionId),
    staleTime: 1000 * 60, // 1 minute fresh so venue/room updates propagate promptly
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  // Flattened session array across all date groups
  const allSessions = useMemo<SessionItem[]>(() => {
    if (!query.data?.groups) return [];
    return query.data.groups.flatMap((g) => g.sessions);
  }, [query.data]);

  // List of distinct dates present in the schedule
  const dates = useMemo<string[]>(() => {
    if (!query.data?.groups) return [];
    return query.data.groups.map((g) => g.label);
  }, [query.data]);

  return {
    ...query,
    schedule: query.data as ScheduleResponse | undefined,
    allSessions,
    dates,
  };
}

/**
 * Fetch configured tracks for the conference edition
 */
export function useConferenceTracks(conferenceEditionId: string) {
  const query = useQuery({
    queryKey: scheduleQueryKeys.tracks(conferenceEditionId),
    queryFn: () => scheduleApi.getTracks(conferenceEditionId),
    enabled: Boolean(conferenceEditionId),
    staleTime: 1000 * 60 * 30, // 30 minutes
  });

  return {
    ...query,
    tracks: (query.data || []) as TrackItem[],
  };
}
