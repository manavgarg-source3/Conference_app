import { useQuery } from '@tanstack/react-query';
import { announcementApi } from '../../../api/announcement.api';
import { useAuth } from '../../auth/AuthContext';
import { announcementQueryKeys } from './useAnnouncements';

export function useUnreadCount(conferenceEditionId: string) {
  const { user } = useAuth();
  const userId = user?.id || 'anonymous';

  const query = useQuery<number>({
    queryKey: announcementQueryKeys.unreadCount(conferenceEditionId, userId),
    queryFn: () => announcementApi.getUnreadCount(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && user?.id),
    staleTime: 1000 * 30, // 30 seconds
    refetchInterval: 1000 * 60, // Poll every 60 seconds while active
  });

  return {
    ...query,
    unreadCount: query.data ?? 0,
  };
}
