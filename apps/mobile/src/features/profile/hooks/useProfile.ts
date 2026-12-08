import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profileApi } from '../../../api/profile.api';
import { ProfileOfflineService } from '../services/profile-offline.service';
import { useNetworkStatus } from '../../network/useNetworkStatus';
import { useAuth } from '../../auth/AuthContext';
import type {
  MyProfileResponse,
  UpdateProfilePayload,
} from '../../../types/profile';

export const PROFILE_QUERY_KEY = (editionId?: string) => ['my-profile', editionId || 'global'] as const;

export function useProfile(conferenceEditionId?: string) {
  const queryClient = useQueryClient();
  const { isConnected } = useNetworkStatus();
  const { user } = useAuth();
  const userId = user?.id || '';

  const [hasPendingQueue, setHasPendingQueue] = useState(false);

  // Check pending offline queue
  const checkQueue = useCallback(async () => {
    if (!userId) return;
    const queued = await ProfileOfflineService.getQueuedUpdate(userId, conferenceEditionId);
    setHasPendingQueue(Boolean(queued));
  }, [userId, conferenceEditionId]);

  useEffect(() => {
    checkQueue();
  }, [checkQueue]);

  // Auto-sync when reconnecting
  useEffect(() => {
    if (isConnected && userId && hasPendingQueue) {
      ProfileOfflineService.syncPendingUpdate(userId, conferenceEditionId).then((res) => {
        if (res) {
          queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY() });
          queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY(conferenceEditionId) });
          setHasPendingQueue(false);
        }
      });
    }
  }, [isConnected, userId, hasPendingQueue, conferenceEditionId, queryClient]);

  // Query profile
  const {
    data: profile,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery<MyProfileResponse>({
    queryKey: PROFILE_QUERY_KEY(conferenceEditionId),
    queryFn: () => profileApi.getProfile(conferenceEditionId),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Update profile mutation
  const updateMutation = useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      if (!isConnected) {
        // Enqueue offline
        await ProfileOfflineService.enqueueUpdate(userId, payload);
        setHasPendingQueue(true);
        return null;
      }
      return profileApi.updateProfile(payload);
    },
    onSuccess: (res) => {
      if (res) {
        ProfileOfflineService.clearDraft(userId, conferenceEditionId);
        queryClient.setQueryData(PROFILE_QUERY_KEY(conferenceEditionId), res);
        queryClient.invalidateQueries({ queryKey: ['conferences'] });
      }
    },
  });

  // Upload photo mutation
  const uploadPhotoMutation = useMutation({
    mutationFn: async (params: { photoBase64?: string; mimeType?: 'image/jpeg' | 'image/png' | 'image/webp'; photoUrl?: string }) => {
      return profileApi.uploadPhoto(params);
    },
    onSuccess: (res) => {
      queryClient.setQueryData<MyProfileResponse>(
        PROFILE_QUERY_KEY(conferenceEditionId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            user: { ...old.user, avatarUrl: res.avatarUrl },
          };
        }
      );
    },
  });

  // Remove photo mutation
  const removePhotoMutation = useMutation({
    mutationFn: async () => {
      return profileApi.removePhoto();
    },
    onSuccess: () => {
      queryClient.setQueryData<MyProfileResponse>(
        PROFILE_QUERY_KEY(conferenceEditionId),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            user: { ...old.user, avatarUrl: null },
          };
        }
      );
    },
  });

  return {
    profile,
    isLoading,
    isRefetching,
    refetch,
    error,
    updateProfile: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateError: updateMutation.error,
    uploadPhoto: uploadPhotoMutation.mutateAsync,
    isUploadingPhoto: uploadPhotoMutation.isPending,
    removePhoto: removePhotoMutation.mutateAsync,
    isRemovingPhoto: removePhotoMutation.isPending,
    hasPendingQueue,
    saveDraft: (draft: Partial<UpdateProfilePayload>) => ProfileOfflineService.saveDraft(userId, draft, conferenceEditionId),
    getDraft: () => ProfileOfflineService.getDraft(userId, conferenceEditionId),
    clearDraft: () => ProfileOfflineService.clearDraft(userId, conferenceEditionId),
  };
}
