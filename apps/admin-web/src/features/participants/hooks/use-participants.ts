'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { participantApi } from '../api/participant-api';
import type {
  CreateParticipantCategoryInput,
  CreateParticipantInput,
  CreatedParticipant,
  ParticipantCategoryRecord,
  ParticipantDirectoryFilters,
  ParticipantDirectoryPage,
  ParticipantDetailRecord,
  ParticipantImportReport,
  ParticipantImportRowInput,
  UpdateParticipantCategoryInput,
  UpdateParticipantProfileInput,
} from '../api/participant-types';

export function useParticipantsQuery(
  conferenceEditionId: string | undefined | null,
  filters: ParticipantDirectoryFilters,
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('participant.read');

  return useQuery<ParticipantDirectoryPage, Error>({
    queryKey: ['participants', conferenceEditionId, filters],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return participantApi.list(accessToken, conferenceEditionId, filters, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && canRead),
    staleTime: 30_000,
  });
}

export function useNextRegistrationIdQuery(
  conferenceEditionId: string | undefined | null,
  enabled = true,
) {
  const { accessToken, hasPermission } = useSession();
  const canCreate = hasPermission('participant.create');

  return useQuery<{ prefix: string; previewRegistrationId: string }, Error>({
    queryKey: ['next-registration-id', conferenceEditionId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return participantApi.previewNextRegistrationId(accessToken, conferenceEditionId, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && canCreate && enabled),
    staleTime: 10_000,
  });
}

export function useParticipantCategoriesQuery(
  conferenceEditionId: string | undefined | null,
  options: { search?: string; includeInactive?: boolean } = {},
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('participant.read');

  return useQuery<ParticipantCategoryRecord[], Error>({
    queryKey: ['participant-categories', conferenceEditionId, options],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return participantApi.listCategories(accessToken, conferenceEditionId, options, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && canRead),
    staleTime: 60_000,
  });
}

export function useCreateCategoryMutation(conferenceEditionId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantCategoryRecord, Error, CreateParticipantCategoryInput>({
    mutationFn: (input) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.createCategory(accessToken, conferenceEditionId, input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participant-categories', conferenceEditionId] });
    },
  });
}

export function useUpdateCategoryMutation(conferenceEditionId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantCategoryRecord, Error, { categoryId: string; input: UpdateParticipantCategoryInput }>({
    mutationFn: ({ categoryId, input }) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.updateCategory(accessToken, conferenceEditionId, categoryId, input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participant-categories', conferenceEditionId] });
      void queryClient.invalidateQueries({ queryKey: ['participants', conferenceEditionId] });
    },
  });
}

export function useDeleteCategoryMutation(conferenceEditionId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (categoryId) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.deleteCategory(accessToken, conferenceEditionId, categoryId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['participant-categories', conferenceEditionId] });
    },
  });
}

export function useParticipantDetailQuery(
  conferenceEditionId: string | undefined | null,
  membershipId: string | undefined | null,
) {
  const { accessToken, hasPermission } = useSession();
  const canRead = hasPermission('participant.read');

  return useQuery<ParticipantDetailRecord, Error>({
    queryKey: ['participant-detail', conferenceEditionId, membershipId],
    queryFn: async ({ signal }) => {
      if (!accessToken || !conferenceEditionId || !membershipId) {
        throw new Error('Authentication, conference edition and membership identifier required.');
      }
      return participantApi.detail(accessToken, conferenceEditionId, membershipId, signal);
    },
    enabled: Boolean(accessToken && conferenceEditionId && membershipId && canRead),
    staleTime: 60_000,
  });
}

function invalidateParticipantCaches(queryClient: ReturnType<typeof useQueryClient>, editionId: string, membershipId?: string) {
  void queryClient.invalidateQueries({ queryKey: ['participants', editionId] });
  void queryClient.invalidateQueries({ queryKey: ['next-registration-id', editionId] });
  if (membershipId) void queryClient.invalidateQueries({ queryKey: ['participant-detail', editionId, membershipId] });
}

export function useUpdateParticipantProfileMutation(conferenceEditionId: string, membershipId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantDetailRecord, Error, UpdateParticipantProfileInput>({
    mutationFn: (input) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.updateProfile(accessToken, conferenceEditionId, membershipId, input);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId, membershipId),
  });
}

export function useResendParticipantInvitationMutation(conferenceEditionId: string, membershipId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.resendInvitation(accessToken, conferenceEditionId, membershipId);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId, membershipId),
  });
}

export function useRevokeAccountMutation(conferenceEditionId: string, membershipId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantDetailRecord, Error, string>({
    mutationFn: (reason) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.revokeAccount(accessToken, conferenceEditionId, membershipId, reason);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId, membershipId),
  });
}

export function useReactivateAccountMutation(conferenceEditionId: string, membershipId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantDetailRecord, Error, string | undefined>({
    mutationFn: (reason) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.reactivateAccount(accessToken, conferenceEditionId, membershipId, reason);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId, membershipId),
  });
}

export function useRevokeParticipantMembershipMutation(conferenceEditionId: string, membershipId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantDetailRecord, Error, string>({
    mutationFn: (reason) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.revokeMembership(accessToken, conferenceEditionId, membershipId, reason);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId, membershipId),
  });
}

export function useImportParticipantsMutation(conferenceEditionId: string) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();
  return useMutation<ParticipantImportReport, Error, { idempotencyKey: string; rows: ParticipantImportRowInput[] }>({
    mutationFn: ({ idempotencyKey, rows }) => {
      if (!accessToken) throw new Error('Authentication required.');
      return participantApi.importBatch(accessToken, conferenceEditionId, idempotencyKey, rows);
    },
    onSuccess: () => invalidateParticipantCaches(queryClient, conferenceEditionId),
  });
}

export function useCreateParticipantMutation(conferenceEditionId: string | undefined | null) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  return useMutation<CreatedParticipant, Error, CreateParticipantInput>({
    mutationFn: async (input: CreateParticipantInput) => {
      if (!accessToken || !conferenceEditionId) {
        throw new Error('Authentication and conference edition context required.');
      }
      return participantApi.create(accessToken, conferenceEditionId, input);
    },
    onSuccess: () => {
      if (conferenceEditionId) {
        invalidateParticipantCaches(queryClient, conferenceEditionId);
        void queryClient.invalidateQueries({ queryKey: ['participant-categories', conferenceEditionId] });
      }
    },
  });
}
