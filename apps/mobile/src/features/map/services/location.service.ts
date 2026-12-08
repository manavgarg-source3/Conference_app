import { Linking, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export type LocationPermissionStatus =
  | 'not_requested'
  | 'granted'
  | 'denied'
  | 'permanently_denied'
  | 'services_disabled'
  | 'unavailable'
  | 'timeout';

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
}

export interface LocationFetchResult {
  status: LocationPermissionStatus;
  location: DeviceLocation | null;
  message?: string;
}

async function requestAndroidPermission(): Promise<LocationPermissionStatus> {
  if (Platform.OS !== 'android') return 'granted';

  const fineAlready = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  const coarseAlready = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );
  if (fineAlready || coarseAlready) {
    return 'granted';
  }

  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);

  const fine = result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const coarse = result[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION];

  if (
    fine === PermissionsAndroid.RESULTS.GRANTED ||
    coarse === PermissionsAndroid.RESULTS.GRANTED
  ) {
    return 'granted';
  }

  if (
    fine === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ||
    coarse === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
  ) {
    return 'permanently_denied';
  }

  return 'denied';
}

export const locationService = {
  async requestForegroundLocation(): Promise<LocationFetchResult> {
    try {
      const permStatus = await requestAndroidPermission();
      if (permStatus !== 'granted') {
        return {
          status: permStatus,
          location: null,
          message:
            permStatus === 'permanently_denied'
              ? 'Location permission is permanently denied. Enable it in device settings to see your distance.'
              : 'Location permission was denied. Grant location access to see your current distance to the venue.',
        };
      }

      return await new Promise<LocationFetchResult>((resolve) => {
        Geolocation.getCurrentPosition(
          (position) => {
            resolve({
              status: 'granted',
              location: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracyMeters:
                  typeof position.coords.accuracy === 'number'
                    ? Math.round(position.coords.accuracy)
                    : null,
              },
            });
          },
          (error) => {
            // Standard GeolocationPositionError codes: 1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT
            if (error.code === 1) {
              resolve({
                status: 'denied',
                location: null,
                message: 'Location permission is required to calculate your distance.',
              });
            } else if (error.code === 3) {
              resolve({
                status: 'timeout',
                location: null,
                message: 'Location request timed out. Make sure GPS is enabled and try again.',
              });
            } else {
              resolve({
                status: 'services_disabled',
                location: null,
                message: 'Location services appear disabled or unavailable on this device.',
              });
            }
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 15000,
          },
        );
      });
    } catch {
      return {
        status: 'unavailable',
        location: null,
        message: 'Unable to access device location services.',
      };
    }
  },

  async openAppLocationSettings(): Promise<void> {
    await Linking.openSettings().catch(() => {});
  },
};
