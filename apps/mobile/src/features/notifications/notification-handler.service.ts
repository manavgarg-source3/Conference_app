import {
  getMessaging,
  getInitialNotification,
  onNotificationOpenedApp,
  onMessage,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { NativeModules, Platform } from 'react-native';
import { queryClient } from '../../services/query-client.service';
import { NotificationNavigationService } from './notification-navigation.service';
import { getChannelIdForType } from './notification-channels.service';

export type ForegroundNotificationListener = (message: RemoteMessage) => void;

export class NotificationHandlerService {
  private static foregroundListeners: Set<ForegroundNotificationListener> = new Set();
  private static isInitialized = false;

  /**
   * Register background message handler for headless tasks
   */
  static registerBackgroundHandler(): void {
    setBackgroundMessageHandler(getMessaging(), async (remoteMessage: RemoteMessage) => {
      // In background, native notification is automatically displayed by FCM
      if (remoteMessage.data) {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      }
    });
  }

  /**
   * Initialize notification listeners for foreground, background transition, and cold start
   */
  static initializeListeners(): () => void {
    if (this.isInitialized) {
      return () => {};
    }
    this.isInitialized = true;

    // 1. Check if the app was opened from a terminated (killed) state
    getInitialNotification(getMessaging())
      .then((remoteMessage: RemoteMessage | null) => {
        if (remoteMessage) {
          this.handleNotificationTap(remoteMessage);
        }
      })
      .catch((err: unknown) => {
        console.warn('[FCM] Error checking initial notification:', err);
      });

    // 2. Handle notification click when app is running in background
    const unsubscribeOnNotificationOpenedApp = onNotificationOpenedApp(
      getMessaging(),
      (remoteMessage: RemoteMessage) => {
        this.handleNotificationTap(remoteMessage);
      }
    );

    // 3. Handle messages received while the app is in the foreground
    const unsubscribeOnMessage = onMessage(
      getMessaging(),
      async (remoteMessage: RemoteMessage) => {
        // FCM does not render notification payloads while the app is foregrounded.
        // Ask the Android notification manager to show the same high-priority alert.
        if (Platform.OS === 'android') {
          const dataTitle = remoteMessage.data?.title;
          const dataBody = remoteMessage.data?.body;
          const dataType = remoteMessage.data?.type;
          const title = remoteMessage.notification?.title || (typeof dataTitle === 'string' ? dataTitle : undefined);
          const body = remoteMessage.notification?.body || (typeof dataBody === 'string' ? dataBody : undefined);
          if (title && body) {
            try {
              NativeModules.ForegroundNotification?.display(
                title,
                body,
                getChannelIdForType(typeof dataType === 'string' ? dataType : 'GENERAL'),
              );
            } catch (err) {
              console.warn('[FCM] Could not display foreground notification:', err);
            }
          }
        }

        // Invalidate queries so unread badge and lists update automatically
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });

        // Invalidate target query caches based on type
        if (remoteMessage.data?.type === 'ANNOUNCEMENT') {
          queryClient.invalidateQueries({ queryKey: ['announcements'] });
        } else if (remoteMessage.data?.type === 'SCHEDULE_UPDATE') {
          queryClient.invalidateQueries({ queryKey: ['schedule'] });
        } else if (remoteMessage.data?.type === 'SUPPORT_TICKET') {
          queryClient.invalidateQueries({ queryKey: ['helpdesk'] });
        } else if (remoteMessage.data?.type === 'CERTIFICATE') {
          queryClient.invalidateQueries({ queryKey: ['certificates'] });
        }

        // Notify registered listeners
        this.foregroundListeners.forEach((listener) => {
          try {
            listener(remoteMessage);
          } catch (err) {
            console.warn('[FCM] Error in foreground listener:', err);
          }
        });
      }
    );

    return () => {
      unsubscribeOnNotificationOpenedApp();
      unsubscribeOnMessage();
      this.isInitialized = false;
    };
  }

  /**
   * Handle user tapping on a notification
   */
  static handleNotificationTap(remoteMessage: RemoteMessage): void {
    if (!remoteMessage) return;

    const data = remoteMessage.data || {};
    const type = data.type as string;
    const conferenceEditionId = data.conferenceEditionId as string;

    NotificationNavigationService.handleNotificationNavigation({
      type,
      conferenceEditionId,
      ...data,
    });
  }

  /**
   * Subscribe a component to foreground notification arrivals
   */
  static subscribeToForegroundNotifications(
    listener: ForegroundNotificationListener
  ): () => void {
    this.foregroundListeners.add(listener);
    return () => {
      this.foregroundListeners.delete(listener);
    };
  }
}
