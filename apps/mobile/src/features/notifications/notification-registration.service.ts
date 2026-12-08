import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getMessaging,
  getToken,
  deleteToken,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { notificationApi } from '../../api/notification.api';
import type { DevicePlatform, RegisterDevicePayload } from '../../types/notification';

const STORAGE_KEYS = {
  FCM_TOKEN: 'fcm_device_token',
  DEVICE_ID: 'device_unique_identifier',
  REGISTERED_USER_ID: 'fcm_registered_user_id',
};

export class NotificationRegistrationService {
  private static tokenRefreshUnsubscribe: (() => void) | null = null;

  /**
   * Generates or retrieves a persistent client-side device identifier
   */
  static async getOrCreateDeviceId(): Promise<string> {
    try {
      let deviceId = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (!deviceId) {
        deviceId =
          'device_' +
          Date.now().toString(36) +
          '_' +
          Math.random().toString(36).substring(2, 10);
        await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
      }
      return deviceId;
    } catch {
      return 'device_fallback_' + Date.now();
    }
  }

  /**
   * Retrieves the current FCM registration token
   */
  static async getFcmToken(): Promise<string | null> {
    try {
      const token = await getToken(getMessaging());
      return token;
    } catch (err) {
      console.warn('[FCM] Failed to get FCM token:', err);
      return null;
    }
  }

  /**
   * Registers or updates device token with the backend
   */
  static async registerDeviceWithBackend(userId: string): Promise<boolean> {
    try {
      const token = await this.getFcmToken();
      if (!token) {
        return false;
      }

      const deviceId = await this.getOrCreateDeviceId();
      const platform: DevicePlatform = Platform.OS === 'ios' ? 'IOS' : 'ANDROID';
      const deviceName =
        Platform.OS === 'android'
          ? (Platform.constants as any)?.Model || 'Android Device'
          : 'Apple Device';
      const appVersion = '1.0.0';

      const payload: RegisterDevicePayload = {
        token,
        platform,
        deviceName,
        appVersion,
        deviceId,
      };

      await notificationApi.registerDevice(payload);
      await AsyncStorage.setItem(STORAGE_KEYS.FCM_TOKEN, token);
      await AsyncStorage.setItem(STORAGE_KEYS.REGISTERED_USER_ID, userId);

      // Start listening to token rotations
      this.listenToTokenRotation();
      return true;
    } catch (err) {
      console.warn('[FCM] Error registering device with backend:', err);
      return false;
    }
  }

  /**
   * Listen for token rotation events from Firebase
   */
  static listenToTokenRotation(): void {
    if (this.tokenRefreshUnsubscribe) {
      this.tokenRefreshUnsubscribe();
    }

    this.tokenRefreshUnsubscribe = onTokenRefresh(getMessaging(), async (newToken: string) => {
      try {
        const storedToken = await AsyncStorage.getItem(STORAGE_KEYS.FCM_TOKEN);
        if (storedToken !== newToken) {
          const deviceId = await this.getOrCreateDeviceId();
          const platform: DevicePlatform = Platform.OS === 'ios' ? 'IOS' : 'ANDROID';

          await notificationApi.registerDevice({
            token: newToken,
            platform,
            deviceId,
          });

          await AsyncStorage.setItem(STORAGE_KEYS.FCM_TOKEN, newToken);
        }
      } catch (err) {
        console.warn('[FCM] Error refreshing rotated token:', err);
      }
    });
  }

  /**
   * Unregister token on user logout
   */
  static async unregisterOnLogout(): Promise<void> {
    try {
      if (this.tokenRefreshUnsubscribe) {
        this.tokenRefreshUnsubscribe();
        this.tokenRefreshUnsubscribe = null;
      }

      const token = await AsyncStorage.getItem(STORAGE_KEYS.FCM_TOKEN);
      const deviceId = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);

      const identifier = token || deviceId;
      if (identifier) {
        try {
          await notificationApi.unregisterDevice(identifier);
        } catch {
          // Ignore unregister errors if network fails during logout
        }
      }

      // Delete the FCM instance token on device
      try {
        await deleteToken(getMessaging());
      } catch {
        // Safe fallback
      }

      await AsyncStorage.removeItem(STORAGE_KEYS.FCM_TOKEN);
      await AsyncStorage.removeItem(STORAGE_KEYS.REGISTERED_USER_ID);
    } catch (err) {
      console.warn('[FCM] Error unregistering token on logout:', err);
    }
  }
}
