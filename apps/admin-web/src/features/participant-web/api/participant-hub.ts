import { useQuery } from '@tanstack/react-query';
import { participantRequest } from './participant-client';

export const participantHubApi = {
  getAnnouncementUnreadCount(conferenceEditionId: string, signal?: AbortSignal) {
    return participantRequest<number>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/announcements/unread-count`,
      { method: 'GET', signal },
    );
  },

  async getNotificationUnreadCount(conferenceEditionId: string, signal?: AbortSignal) {
    const query = conferenceEditionId
      ? `?conferenceEditionId=${encodeURIComponent(conferenceEditionId)}`
      : '';
    const res = await participantRequest<{ success: true; unreadCount: number }>(
      `/me/notifications/unread-count${query}`,
      { method: 'GET', unwrapEnvelope: false, signal },
    );
    return typeof res.unreadCount === 'number' ? res.unreadCount : 0;
  },
};

export function useParticipantHubCounts(conferenceEditionId: string | undefined) {
  const announcementsQuery = useQuery({
    queryKey: ['participant', 'announcements', 'unread-count', conferenceEditionId],
    queryFn: ({ signal }) =>
      participantHubApi.getAnnouncementUnreadCount(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId),
    staleTime: 30_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['participant', 'notifications', 'unread-count', conferenceEditionId],
    queryFn: ({ signal }) =>
      participantHubApi.getNotificationUnreadCount(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId),
    staleTime: 30_000,
  });

  return {
    announcementUnreadCount: announcementsQuery.data ?? 0,
    notificationUnreadCount: notificationsQuery.data ?? 0,
    refetchAll: async () => {
      await Promise.allSettled([
        announcementsQuery.refetch(),
        notificationsQuery.refetch(),
      ]);
    },
  };
}
