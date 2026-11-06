'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { speakerApi } from '../api/speaker-api';
import type {
  CreateSpeakerFromMemberInput,
  CreatedExternalSpeakerResponse,
  EligibleMemberRecord,
  InviteExternalSpeakerInput,
  SpeakerDirectoryFilters,
  SpeakerDirectoryResponse,
  SpeakerRecord,
  TransitionSpeakerStatusInput,
  UpdateSpeakerProfileInput,
} from '../api/speaker-types';

export function useSpeakersQuery(
  conferenceEditionId: string | undefined | null,
  filters: SpeakerDirectoryFilters,
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('speaker.read') || hasPermission('speaker.manage');

  return useQuery<SpeakerDirectoryResponse, Error>({
    queryKey: ['speakers', conferenceEditionId, filters],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return speakerApi.list(accessToken, conferenceEditionId, filters, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && canRead),
    staleTime: 30_000,
  });
}

export function useSpeakerDetailQuery(
  conferenceEditionId: string | undefined | null,
  speakerId: string | undefined | null,
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('speaker.read') || hasPermission('speaker.manage');

  return useQuery<SpeakerRecord, Error>({
    queryKey: ['speaker-detail', conferenceEditionId, speakerId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId || !speakerId) {
        throw new Error('Authentication, conference edition and speaker identifier required.');
      }
      return speakerApi.detail(accessToken, conferenceEditionId, speakerId, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && speakerId && canRead),
    staleTime: 60_000,
  });
}

export function useEligibleMembersQuery(
  conferenceEditionId: string | undefined | null,
  search?: string,
) {
  const { accessToken, hasPermission } = useSession();
  const canCreate = hasPermission('speaker.create') || hasPermission('speaker.manage');

  return useQuery<EligibleMemberRecord[], Error>({
    queryKey: ['eligible-members', conferenceEditionId, search],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return speakerApi.eligibleMembers(accessToken, conferenceEditionId, search, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && canCreate),
    staleTime: 10_000,
  });
}

function invalidateSpeakerCaches(queryClient: ReturnType<typeof useQueryClient>, editionId: string, speakerId?: string) {
  void queryClient.invalidateQueries({ queryKey: ['speakers', editionId] });
  void queryClient.invalidateQueries({ queryKey: ['eligible-members', editionId] });
  if (speakerId) void queryClient.invalidateQueries({ queryKey: ['speaker-detail', editionId, speakerId] });
}

export function useCreateSpeakerFromMemberMutation(conferenceEditionId: string | undefined | null) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<SpeakerRecord, Error, CreateSpeakerFromMemberInput>({
    mutationFn: async (input) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return speakerApi.createFromMember(accessToken, conferenceEditionId, input);
    },
    onSuccess: (data) => {
      if (conferenceEditionId) {
        invalidateSpeakerCaches(queryClient, conferenceEditionId, data.id);
      }
    },
  });
}

export function useInviteExternalSpeakerMutation(conferenceEditionId: string | undefined | null) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<CreatedExternalSpeakerResponse, Error, InviteExternalSpeakerInput>({
    mutationFn: async (input) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return speakerApi.inviteExternal(accessToken, conferenceEditionId, input);
    },
    onSuccess: (data) => {
      if (conferenceEditionId) {
        invalidateSpeakerCaches(queryClient, conferenceEditionId, data.speakerId);
      }
    },
  });
}

export function useUpdateSpeakerProfileMutation(
  conferenceEditionId: string | undefined | null,
  speakerId: string | undefined | null,
) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<SpeakerRecord, Error, UpdateSpeakerProfileInput>({
    mutationFn: async (input) => {
      if (!accessToken || !conferenceEditionId || !speakerId) {
        throw new Error('Authentication, conference edition and speaker identifier required.');
      }
      return speakerApi.update(accessToken, conferenceEditionId, speakerId, input);
    },
    onSuccess: (data) => {
      if (conferenceEditionId) {
        invalidateSpeakerCaches(queryClient, conferenceEditionId, data.id);
      }
    },
  });
}

export function useTransitionSpeakerStatusMutation(
  conferenceEditionId: string | undefined | null,
  speakerId: string | undefined | null,
) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<SpeakerRecord, Error, TransitionSpeakerStatusInput>({
    mutationFn: async (input) => {
      if (!accessToken || !conferenceEditionId || !speakerId) {
        throw new Error('Authentication, conference edition and speaker identifier required.');
      }
      return speakerApi.transitionStatus(accessToken, conferenceEditionId, speakerId, input);
    },
    onSuccess: (data) => {
      if (conferenceEditionId) {
        invalidateSpeakerCaches(queryClient, conferenceEditionId, data.id);
      }
    },
  });
}

export function useResendSpeakerInvitationMutation(
  conferenceEditionId: string | undefined | null,
  speakerId: string | undefined | null,
) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<{ status: 'SENT'; expiresAt: string }, Error, void>({
    mutationFn: async () => {
      if (!accessToken || !conferenceEditionId || !speakerId) {
        throw new Error('Authentication, conference edition and speaker identifier required.');
      }
      return speakerApi.resendInvitation(accessToken, conferenceEditionId, speakerId);
    },
    onSuccess: () => {
      if (conferenceEditionId && speakerId) invalidateSpeakerCaches(queryClient, conferenceEditionId, speakerId);
    },
  });
}

