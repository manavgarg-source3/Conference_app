import { apiClient } from '../services/api-client.service';
import type {
  DeviceTokenRecord,
  NotificationFilterParams,
  NotificationRecord,
  NotificationStats,
  RegisterDevicePayload,
} from '../types/notification';

export const notificationApi = {
  /**
   * Register or rotate a device FCM token with the backend
   */
  async registerDevice(payload: RegisterDevicePayload): Promise<DeviceTokenRecord> {
    const res = await apiClient.post<{ success: boolean; device: DeviceTokenRecord }>(
      '/api/v1/me/devices/register',
      payload
    );
    return res.data.device;
  },

  /**
   * List all registered devices for the current participant
   */
  async listDevices(): Promise<DeviceTokenRecord[]> {
    const res = await apiClient.get<{ success: boolean; devices: DeviceTokenRecord[] }>(
      '/api/v1/me/devices'
    );
    return res.data.devices;
  },

  /**
   * Unregister a device token (e.g. on logout or revoke)
   */
  async unregisterDevice(identifier: string): Promise<void> {
    await apiClient.delete(`/api/v1/me/devices/${encodeURIComponent(identifier)}`);
  },

  /**
   * Fetch in-app notifications with optional filtering
   */
  async getNotifications(
    params?: NotificationFilterParams
  ): Promise<{ notifications: NotificationRecord[]; total: number; unreadCount: number }> {
    const res = await apiClient.get<{
      success: boolean;
      items: Array<Omit<NotificationRecord, 'isRead'> & { readAt: string | null }>;
      total: number;
      unreadCount: number;
    }>('/api/v1/me/notifications', { params });
    return {
      notifications: res.data.items.map((item) => ({ ...item, isRead: Boolean(item.readAt) })),
      total: res.data.total,
      unreadCount: res.data.unreadCount,
    };
  },

  /**
   * Get unread notifications count
   */
  async getUnreadCount(conferenceEditionId?: string): Promise<NotificationStats> {
    const res = await apiClient.get<{ success: boolean } & NotificationStats>(
      '/api/v1/me/notifications/unread-count',
      { params: conferenceEditionId ? { conferenceEditionId } : undefined }
    );
    return { unreadCount: res.data.unreadCount };
  },

  /**
   * Mark a single notification as read
   */
  async markAsRead(notificationId: string): Promise<NotificationRecord> {
    const res = await apiClient.post<{
      success: boolean;
      notification: Omit<NotificationRecord, 'isRead'>;
    }>(
      `/api/v1/me/notifications/${notificationId}/read`
    );
    return { ...res.data.notification, isRead: Boolean(res.data.notification.readAt) };
  },

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(conferenceEditionId?: string): Promise<{ count: number }> {
    const res = await apiClient.post<{ success: boolean; updatedCount: number }>(
      '/api/v1/me/notifications/read-all',
      conferenceEditionId ? { conferenceEditionId } : {}
    );
    return { count: res.data.updatedCount };
  },
};
