import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profileApi } from '../../../api/profile.api';
import type { ActiveSession } from '../../../types/profile';

export const SESSIONS_QUERY_KEY = ['active-sessions'] as const;

export function useAccountSecurity() {
  const queryClient = useQueryClient();

  const {
    data: sessions = [],
    isLoading: isLoadingSessions,
    refetch: refetchSessions,
    error: sessionsError,
  } = useQuery<ActiveSession[]>({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: () => profileApi.getActiveSessions(),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  const changePasswordMutation = useMutation({
    mutationFn: async ({ current, next }: { current: string; next: string }) => {
      return profileApi.changePassword(current, next);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return profileApi.revokeSession(sessionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: async () => {
      return profileApi.logoutAll();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });

  return {
    sessions,
    isLoadingSessions,
    refetchSessions,
    sessionsError,
    changePassword: changePasswordMutation.mutateAsync,
    isChangingPassword: changePasswordMutation.isPending,
    revokeSession: revokeSessionMutation.mutateAsync,
    isRevokingSession: revokeSessionMutation.isPending,
    logoutAll: logoutAllMutation.mutateAsync,
    isLoggingOutAll: logoutAllMutation.isPending,
  };
}
