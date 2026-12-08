'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { programmeApi } from '../api/programme-api';
import type {
  AssignSpeakerInput,
  CreateSessionInput,
  CreateTrackInput,
  EligibleSpeaker,
  ProgrammeOverview,
  ProgrammeTrack,
  PublishingHistoryEntry,
  ScheduleViewResult,
  SessionDetail,
  SessionDirectoryPage,
  SessionFilters,
  SessionRecord,
  SessionStatus,
  UpdateSessionInput,
  Venue,
} from '../api/programme-types';

export function useProgrammeOverviewQuery(editionId: string | undefined | null) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<ProgrammeOverview, Error>({
    queryKey: ['programme-overview', editionId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.getOverview(accessToken, editionId, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 30_000,
  });
}

export function useTracksQuery(editionId: string | undefined | null) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<ProgrammeTrack[], Error>({
    queryKey: ['programme-tracks', editionId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.listTracks(accessToken, editionId, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 60_000,
  });
}

export function useVenuesQuery(editionId: string | undefined | null, activeOnly = false) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<Venue[], Error>({
    queryKey: ['programme-venues', editionId, activeOnly],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.listVenues(accessToken, editionId, activeOnly, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 60_000,
  });
}

export function useSessionsQuery(editionId: string | undefined | null, filters: SessionFilters = {}) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<SessionDirectoryPage, Error>({
    queryKey: ['programme-sessions', editionId, filters],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.listSessions(accessToken, editionId, filters, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 30_000,
  });
}

export function useSessionDetailQuery(editionId: string | undefined | null, sessionId: string | undefined | null) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<SessionDetail, Error>({
    queryKey: ['programme-session-detail', editionId, sessionId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId || !sessionId) throw new Error('Missing auth, edition or session ID');
      return programmeApi.getSession(accessToken, editionId, sessionId, signal);
    },
    enabled: Boolean(accessToken && editionId && sessionId && canRead),
    staleTime: 30_000,
  });
}

export function useScheduleViewQuery(
  editionId: string | undefined | null,
  groupBy: 'date' | 'track' | 'room' = 'date',
  date?: string,
  trackId?: string,
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<ScheduleViewResult, Error>({
    queryKey: ['programme-schedule', editionId, groupBy, date, trackId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.getSchedule(accessToken, editionId, groupBy, date, trackId, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 30_000,
  });
}

export function useEligibleSpeakersQuery(editionId: string | undefined | null, search?: string) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');

  return useQuery<EligibleSpeaker[], Error>({
    queryKey: ['programme-eligible-speakers', editionId, search],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Missing auth or edition context');
      return programmeApi.listEligibleSpeakers(accessToken, editionId, search, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 30_000,
  });
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------
export function useCreateTrackMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<ProgrammeTrack, Error, CreateTrackInput>({
    mutationFn: async (input) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.createTrack(accessToken, editionId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programme-tracks', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
    },
  });
}

export function useUpdateTrackMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<ProgrammeTrack, Error, { trackId: string; input: Partial<CreateTrackInput> }>({
    mutationFn: async ({ trackId, input }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.updateTrack(accessToken, editionId, trackId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programme-tracks', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
    },
  });
}

export function useCreateSessionMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, CreateSessionInput>({
    mutationFn: async (input) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.createSession(accessToken, editionId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
    },
  });
}

export function useUpdateSessionMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string; input: UpdateSessionInput }>({
    mutationFn: async ({ sessionId, input }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.updateSession(accessToken, editionId, sessionId, input);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-session-detail', editionId, variables.sessionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
    },
  });
}

export function useTransitionSessionStatusMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string; status: SessionStatus; reason?: string }>({
    mutationFn: async ({ sessionId, status, reason }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.transitionStatus(accessToken, editionId, sessionId, status, reason);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-session-detail', editionId, variables.sessionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
    },
  });
}

export function useAssignSpeakerMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<{ id: string }, Error, { sessionId: string; input: AssignSpeakerInput }>({
    mutationFn: async ({ sessionId, input }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.assignSpeaker(accessToken, editionId, sessionId, input);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['programme-session-detail', editionId, variables.sessionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
    },
  });
}

export function useRemoveSpeakerAssignmentMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<{ success: boolean }, Error, { sessionId: string; speakerProfileId: string }>({
    mutationFn: async ({ sessionId, speakerProfileId }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.removeSpeakerAssignment(accessToken, editionId, sessionId, speakerProfileId);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['programme-session-detail', editionId, variables.sessionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
    },
  });
}

export function useSessionPublishingHistoryQuery(editionId: string | undefined | null, sessionId: string | undefined | null) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('programme.read') || hasPermission('programme.manage');

  return useQuery<PublishingHistoryEntry[], Error>({
    queryKey: ['programme-publishing-history', editionId, sessionId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !editionId || !sessionId) throw new Error('Missing auth, edition or session ID');
      return programmeApi.getPublishingHistory(accessToken, editionId, sessionId, signal);
    },
    enabled: Boolean(accessToken && editionId && sessionId && canRead),
    staleTime: 15_000,
  });
}

function invalidateSessionPublishing(queryClient: ReturnType<typeof useQueryClient>, editionId: string | undefined | null, sessionId: string) {
  queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
  queryClient.invalidateQueries({ queryKey: ['programme-session-detail', editionId, sessionId] });
  queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
  queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
  queryClient.invalidateQueries({ queryKey: ['programme-publishing-history', editionId, sessionId] });
}

export function useSchedulePublishMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string; scheduledPublishAt: string }>({
    mutationFn: async ({ sessionId, scheduledPublishAt }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.schedulePublish(accessToken, editionId, sessionId, scheduledPublishAt);
    },
    onSuccess: (_, variables) => {
      invalidateSessionPublishing(queryClient, editionId, variables.sessionId);
    },
  });
}

export function useCancelScheduledPublishMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string }>({
    mutationFn: async ({ sessionId }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.cancelScheduledPublish(accessToken, editionId, sessionId);
    },
    onSuccess: (_, variables) => {
      invalidateSessionPublishing(queryClient, editionId, variables.sessionId);
    },
  });
}

export function usePublishNowMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string }>({
    mutationFn: async ({ sessionId }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.publishNow(accessToken, editionId, sessionId);
    },
    onSuccess: (_, variables) => {
      invalidateSessionPublishing(queryClient, editionId, variables.sessionId);
    },
  });
}

export function useUnpublishSessionMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<SessionRecord, Error, { sessionId: string; reason?: string }>({
    mutationFn: async ({ sessionId, reason }) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.unpublishSession(accessToken, editionId, sessionId, reason);
    },
    onSuccess: (_, variables) => {
      invalidateSessionPublishing(queryClient, editionId, variables.sessionId);
    },
  });
}

export function useApplySessionDelayMutation(editionId: string | undefined | null) {
  const queryClient = useQueryClient();
  const { accessToken } = useSession();

  return useMutation<
    import('../api/programme-types').ApplySessionDelayResult,
    Error,
    import('../api/programme-types').ApplySessionDelayInput
  >({
    mutationFn: async (input) => {
      if (!accessToken || !editionId) throw new Error('Authentication required');
      return programmeApi.applySessionDelay(accessToken, editionId, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-schedule', editionId] });
      queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
    },
  });
}

