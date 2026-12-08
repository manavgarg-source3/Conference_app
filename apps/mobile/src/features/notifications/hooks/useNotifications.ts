import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '../../../api/notification.api';
import { NotificationHandlerService } from '../notification-handler.service';
import type {
  NotificationFilterParams,
  NotificationRecord,
  NotificationStats,
} from '../../../types/notification';

export function useNotificationsList(params?: NotificationFilterParams) {
  return useQuery({
    queryKey: ['notifications', params],
    queryFn: () => notificationApi.getNotifications(params),
    staleTime: 1000 * 30, // 30 seconds
  });
}

export function useUnreadNotificationCount(conferenceEditionId?: string) {
  return useQuery<NotificationStats>({
    queryKey: ['notifications', 'unread-count', conferenceEditionId],
    queryFn: () => notificationApi.getUnreadCount(conferenceEditionId),
    staleTime: 1000 * 30, // 30 seconds
    refetchInterval: 1000 * 60, // Poll every minute as fallback
  });
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => notificationApi.markAsRead(notificationId),
    onSuccess: (updatedRecord) => {
      // Update cache
      queryClient.setQueriesData<{
        notifications: NotificationRecord[];
        total: number;
        unreadCount: number;
      }>({ queryKey: ['notifications'] }, (old) => {
        if (!old) return old;
        return {
          ...old,
          unreadCount: Math.max(0, old.unreadCount - 1),
          notifications: old.notifications.map((n) =>
            n.id === updatedRecord.id ? { ...n, isRead: true, readAt: updatedRecord.readAt } : n
          ),
        };
      });

      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
  });
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conferenceEditionId?: string) =>
      notificationApi.markAllAsRead(conferenceEditionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
  });
}

export function useForegroundNotification(onMessage?: (msg: any) => void) {
  useEffect(() => {
    if (!onMessage) return;
    const unsubscribe = NotificationHandlerService.subscribeToForegroundNotifications(onMessage);
    return () => {
      unsubscribe();
    };
  }, [onMessage]);
}
