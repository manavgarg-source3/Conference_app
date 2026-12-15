'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ParticipantApiError } from '../api/participant-client';
import {
  participantProfileApi,
  type ActiveSessionRecord,
  type MyProfileResponse,
  type UpdateProfilePayload,
  type UploadPhotoPayload,
} from '../api/participant-profile';

export const participantProfileQueryKeys = {
  all: (userId?: string) => ['participant', 'profile', userId] as const,
  detail: (userId?: string, editionId?: string) =>
    ['participant', 'profile', userId, editionId ?? 'default'] as const,
  sessions: (userId?: string) => ['participant', 'sessions', userId] as const,
};

function shouldRetryProfileQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantProfile(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  return useQuery<MyProfileResponse>({
    queryKey: participantProfileQueryKeys.detail(userId, conferenceEditionId),
    queryFn: ({ signal }) =>
      participantProfileApi.getProfile(conferenceEditionId, signal),
    enabled: Boolean(userId),
    staleTime: 30_000,
    retry: shouldRetryProfileQuery,
  });
}

export function useUpdateParticipantProfile(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  onSynced?: () => Promise<void>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      participantProfileApi.updateProfile(payload),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        participantProfileQueryKeys.detail(userId, conferenceEditionId),
        updated,
      );
      queryClient.invalidateQueries({
        queryKey: participantProfileQueryKeys.all(userId),
      });
      if (onSynced) {
        await onSynced().catch(() => undefined);
      }
    },
  });
}

export function useUploadParticipantPhoto(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  onSynced?: () => Promise<void>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UploadPhotoPayload) =>
      participantProfileApi.uploadPhoto(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: participantProfileQueryKeys.all(userId),
      });
      if (onSynced) {
        await onSynced().catch(() => undefined);
      }
    },
  });
}

export function useRemoveParticipantPhoto(
  userId: string | undefined,
  onSynced?: () => Promise<void>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => participantProfileApi.removePhoto(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: participantProfileQueryKeys.all(userId),
      });
      if (onSynced) {
        await onSynced().catch(() => undefined);
      }
    },
  });
}

export function useParticipantActiveSessions(userId: string | undefined) {
  return useQuery<ActiveSessionRecord[]>({
    queryKey: participantProfileQueryKeys.sessions(userId),
    queryFn: ({ signal }) => participantProfileApi.getActiveSessions(signal),
    enabled: Boolean(userId),
    staleTime: 15_000,
    retry: shouldRetryProfileQuery,
  });
}

export function useChangeParticipantPassword(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => participantProfileApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantProfileQueryKeys.sessions(userId),
      });
    },
  });
}

export function useRevokeParticipantSession(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => participantProfileApi.revokeSession(sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantProfileQueryKeys.sessions(userId),
      });
    },
  });
}
