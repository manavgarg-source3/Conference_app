import { NotificationPermissionService } from './notification-permission.service';
import { NotificationRegistrationService } from './notification-registration.service';
import { NotificationHandlerService } from './notification-handler.service';
import { notificationApi } from '../../api/notification.api';
import type { NotificationRecord, NotificationFilterParams, NotificationStats } from '../../types/notification';

export class NotificationService {
  private static cleanupListeners: (() => void) | null = null;

  /**
   * Complete initialization of push notification infrastructure
   */
  static async initialize(userId: string): Promise<boolean> {
    try {
      // 1. Request/Verify notification permission
      const status = await NotificationPermissionService.checkPermission();
      if (status !== 'GRANTED') {
        const reqStatus = await NotificationPermissionService.requestPermission();
        if (reqStatus !== 'GRANTED') {
          console.log('[FCM] Notification permission not granted');
          return false;
        }
      }

      // 2. Register FCM device token with backend
      const registered = await NotificationRegistrationService.registerDeviceWithBackend(userId);

      // 3. Setup event listeners
      if (!this.cleanupListeners) {
        this.cleanupListeners = NotificationHandlerService.initializeListeners();
      }

      return registered;
    } catch (err) {
      console.warn('[FCM] Notification initialization failed:', err);
      return false;
    }
  }

  /**
   * Handle user logout: clean listeners and unregister device
   */
  static async cleanupOnLogout(): Promise<void> {
    if (this.cleanupListeners) {
      this.cleanupListeners();
      this.cleanupListeners = null;
    }
    await NotificationRegistrationService.unregisterOnLogout();
  }

  /**
   * Fetch in-app notifications
   */
  static async getNotifications(params?: NotificationFilterParams) {
    return notificationApi.getNotifications(params);
  }

  /**
   * Get unread count
   */
  static async getUnreadCount(conferenceEditionId?: string): Promise<NotificationStats> {
    return notificationApi.getUnreadCount(conferenceEditionId);
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string): Promise<NotificationRecord> {
    return notificationApi.markAsRead(notificationId);
  }

  /**
   * Mark all as read
   */
  static async markAllAsRead(conferenceEditionId?: string) {
    return notificationApi.markAllAsRead(conferenceEditionId);
  }
}
