import { PermissionsAndroid, Platform } from 'react-native';
import {
  getMessaging,
  requestPermission as firebaseRequestPermission,
  hasPermission as firebaseHasPermission,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';

export type PermissionStatus = 'GRANTED' | 'DENIED' | 'PROVISIONAL' | 'UNDETERMINED';

export class NotificationPermissionService {
  /**
   * Check if notifications are currently authorized
   */
  static async checkPermission(): Promise<PermissionStatus> {
    try {
      if (Platform.OS === 'android') {
        if (typeof Platform.Version === 'number' && Platform.Version >= 33) {
          const hasAndroidPermission = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
          );
          return hasAndroidPermission ? 'GRANTED' : 'DENIED';
        }
        return 'GRANTED';
      }

      if (Platform.OS === 'ios') {
        const authStatus = await firebaseHasPermission(getMessaging());
        return this.mapFirebaseStatus(authStatus);
      }

      return 'UNDETERMINED';
    } catch {
      return 'UNDETERMINED';
    }
  }

  /**
   * Request push notification permission from the participant
   */
  static async requestPermission(): Promise<PermissionStatus> {
    try {
      if (Platform.OS === 'android') {
        if (typeof Platform.Version === 'number' && Platform.Version >= 33) {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            {
              title: 'Conference Notifications',
              message:
                'Allow notifications to receive real-time schedule changes, room updates, and emergency announcements.',
              buttonPositive: 'Allow',
              buttonNegative: 'Not Now',
            }
          );
          return granted === PermissionsAndroid.RESULTS.GRANTED ? 'GRANTED' : 'DENIED';
        }
        return 'GRANTED';
      }

      if (Platform.OS === 'ios') {
        const authStatus = await firebaseRequestPermission(getMessaging(), {
          alert: true,
          badge: true,
          sound: true,
          provisional: false,
        });
        return this.mapFirebaseStatus(authStatus);
      }

      return 'UNDETERMINED';
    } catch {
      return 'DENIED';
    }
  }

  private static mapFirebaseStatus(status: number): PermissionStatus {
    switch (status) {
      case AuthorizationStatus.AUTHORIZED:
        return 'GRANTED';
      case AuthorizationStatus.PROVISIONAL:
        return 'PROVISIONAL';
      case AuthorizationStatus.DENIED:
        return 'DENIED';
      case AuthorizationStatus.NOT_DETERMINED:
      default:
        return 'UNDETERMINED';
    }
  }
}
