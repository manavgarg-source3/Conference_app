'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  participantNotificationsApi,
  type ParticipantDeviceTokenSummary,
} from '../api/participant-notifications';
import { ParticipantApiError } from '../api/participant-client';
import { getFirebaseWebConfigurationStatus } from '../services/firebase-web-config';
import {
  checkFullWebPushSupport,
  detectWebPushCompatibilitySync,
  disableBrowserWebPush,
  enableBrowserWebPush,
  getBrowserNotificationPermission,
  readExistingWebDeviceId,
  readWebPushOptIn,
  syncExistingWebPushToken,
  type WebPushCompatibilityResult,
} from '../services/firebase-web-push';

export type WebPushUiStatus =
  | 'loading'
  | 'enabled'
  | 'not-enabled'
  | 'permission-required'
  | 'permission-denied'
  | 'enabling'
  | 'disabling'
  | 'unsupported'
  | 'ios-install-required'
  | 'misconfigured'
  | 'error';

export const participantWebDeviceQueryKeys = {
  devices: (userId?: string) => ['participant', 'notifications', 'web-devices', userId] as const,
};

export interface ParticipantWebPushState {
  status: WebPushUiStatus;
  statusLabel: string;
  title: string;
  description: string;
  errorMessage: string | null;
  missingVariables: string[];
  canEnable: boolean;
  canDisable: boolean;
  isBusy: boolean;
  activeDevice: ParticipantDeviceTokenSummary | null;
  allDevicesCount: number;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useParticipantWebPush(userId: string | undefined): ParticipantWebPushState {
  const queryClient = useQueryClient();
  const [compat, setCompat] = useState<WebPushCompatibilityResult>(() =>
    detectWebPushCompatibilitySync(),
  );
  const [compatChecked, setCompatChecked] = useState(false);
  const [isEnabling, setIsEnabling] = useState(false);
  const [isDisabling, setIsDisabling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permissionRevision, setPermissionRevision] = useState(0);
  const syncedUserRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkFullWebPushSupport().then((result) => {
      if (!active) return;
      setCompat(result);
      setCompatChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const devicesQuery = useQuery<ParticipantDeviceTokenSummary[]>({
    queryKey: participantWebDeviceQueryKeys.devices(userId),
    queryFn: ({ signal }) => participantNotificationsApi.listRegisteredDevices(signal),
    enabled: Boolean(userId && compatChecked && compat.supported),
    staleTime: 60_000,
    retry: (failureCount, err) => {
      if (err instanceof ParticipantApiError && (err.status === 401 || err.status === 403)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  const configStatus = useMemo(() => getFirebaseWebConfigurationStatus(), []);
  const browserDeviceId = readExistingWebDeviceId();
  const permission = getBrowserNotificationPermission();
  void permissionRevision;

  const activeDevice = useMemo(() => {
    if (!devicesQuery.data || !browserDeviceId) return null;
    return (
      devicesQuery.data.find(
        (d) => d.platform === 'WEB' && d.deviceId === browserDeviceId && d.isActive,
      ) ?? null
    );
  }, [browserDeviceId, devicesQuery.data]);

  // Silent background token sync ONLY when permission === 'granted' AND this user previously opted in.
  useEffect(() => {
    if (!userId || !compatChecked || !compat.supported || !configStatus.isConfigured) {
      return;
    }
    if (permission !== 'granted') return;
    if (syncedUserRef.current === userId) return;

    const optIn = readWebPushOptIn();
    const shouldSync =
      (optIn?.enabled && optIn.userId === userId) || Boolean(activeDevice);
    if (!shouldSync) return;

    syncedUserRef.current = userId;
    void syncExistingWebPushToken({ userId })
      .then((syncedDevice) => {
        if (syncedDevice) {
          void queryClient.invalidateQueries({
            queryKey: participantWebDeviceQueryKeys.devices(userId),
          });
        }
      })
      .catch(() => {
        // Silent token refresh failure never blocks UI; status accurately shows backend registration state.
      });
  }, [
    activeDevice,
    compat.supported,
    compatChecked,
    configStatus.isConfigured,
    permission,
    queryClient,
    userId,
  ]);

  const enable = useCallback(async () => {
    if (!userId || isEnabling || isDisabling) return;
    setActionError(null);
    setIsEnabling(true);
    try {
      const outcome = await enableBrowserWebPush({ userId });
      setPermissionRevision((n) => n + 1);

      if (outcome.status === 'enabled') {
        queryClient.setQueryData<ParticipantDeviceTokenSummary[]>(
          participantWebDeviceQueryKeys.devices(userId),
          (prev) => {
            const existing = prev ?? [];
            const withoutCurrent = existing.filter(
              (d) => !(d.platform === 'WEB' && d.deviceId === outcome.device.deviceId),
            );
            return [outcome.device, ...withoutCurrent];
          },
        );
        await queryClient.invalidateQueries({
          queryKey: participantWebDeviceQueryKeys.devices(userId),
        });
      } else if (outcome.status === 'misconfigured') {
        setActionError(outcome.message);
      } else if (outcome.status === 'ios-install-required' || outcome.status === 'unsupported') {
        setCompat({
          supported: false,
          reason:
            outcome.status === 'ios-install-required'
              ? 'ios-install-required'
              : 'unsupported-browser',
          title: outcome.title,
          description: outcome.description,
        });
      } else if (outcome.status === 'denied') {
        setActionError(
          'Notification permission was blocked by your browser. Allow notifications in browser site settings to enable alerts.',
        );
      }
    } catch (err) {
      const message =
        err instanceof ParticipantApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to register this browser for push notifications. Please try again.';
      setActionError(message);
    } finally {
      setIsEnabling(false);
    }
  }, [isDisabling, isEnabling, queryClient, userId]);

  const disable = useCallback(async () => {
    if (!userId || isEnabling || isDisabling) return;
    setActionError(null);
    setIsDisabling(true);
    try {
      await disableBrowserWebPush({ userId });
      await queryClient.invalidateQueries({
        queryKey: participantWebDeviceQueryKeys.devices(userId),
      });
    } catch (err) {
      const message =
        err instanceof ParticipantApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to unregister this browser right now. Please try again.';
      setActionError(message);
    } finally {
      setIsDisabling(false);
    }
  }, [isDisabling, isEnabling, queryClient, userId]);

  const refresh = useCallback(async () => {
    setActionError(null);
    setPermissionRevision((n) => n + 1);
    const updatedCompat = await checkFullWebPushSupport();
    setCompat(updatedCompat);
    setCompatChecked(true);
    if (userId) {
      await devicesQuery.refetch();
    }
  }, [devicesQuery, userId]);

  const derived = useMemo((): {
    status: WebPushUiStatus;
    statusLabel: string;
    title: string;
    description: string;
    canEnable: boolean;
    canDisable: boolean;
  } => {
    if (isEnabling) {
      return {
        status: 'enabling',
        statusLabel: 'Enabling',
        title: 'Enabling Push Notifications…',
        description: 'Confirm the browser prompt and wait for device registration to complete.',
        canEnable: false,
        canDisable: false,
      };
    }

    if (isDisabling) {
      return {
        status: 'disabling',
        statusLabel: 'Disabling',
        title: 'Disabling Push Notifications…',
        description: 'Removing this browser from push notifications for your account.',
        canEnable: false,
        canDisable: false,
      };
    }

    if (!compat.supported) {
      return {
        status: compat.reason === 'ios-install-required' ? 'ios-install-required' : 'unsupported',
        statusLabel:
          compat.reason === 'ios-install-required' ? 'Home Screen Required' : 'Unsupported',
        title: compat.title,
        description: compat.description,
        canEnable: false,
        canDisable: false,
      };
    }

    if (!configStatus.isConfigured) {
      return {
        status: 'misconfigured',
        statusLabel: 'Config Required',
        title: 'Web Push Configuration Incomplete',
        description: `Missing environment variables: ${configStatus.missingVariables.join(', ')}. Configure Firebase Web Push credentials to activate alerts.`,
        canEnable: false,
        canDisable: false,
      };
    }

    if (permission === 'denied') {
      return {
        status: 'permission-denied',
        statusLabel: 'Blocked',
        title: 'Browser Permission Blocked',
        description:
          'Notifications are blocked for this site. Open your browser site settings, allow Notifications, and tap Check Again.',
        canEnable: false,
        canDisable: Boolean(activeDevice),
      };
    }

    if (!compatChecked || (userId && devicesQuery.isLoading)) {
      return {
        status: 'loading',
        statusLabel: 'Checking',
        title: 'Checking Push Notification Status',
        description: 'Verifying browser support and registered device state.',
        canEnable: false,
        canDisable: false,
      };
    }

    if (userId && devicesQuery.isError) {
      return {
        status: 'error',
        statusLabel: 'Error',
        title: 'Could Not Verify Push Registration',
        description:
          devicesQuery.error instanceof ParticipantApiError
            ? devicesQuery.error.message
            : 'Unable to check your registered notification devices right now.',
        canEnable: false,
        canDisable: false,
      };
    }

    if (actionError) {
      return {
        status: 'error',
        statusLabel: 'Failed',
        title: 'Push Registration Failed',
        description: actionError,
        canEnable: true,
        canDisable: Boolean(activeDevice),
      };
    }

    if (permission === 'granted' && activeDevice) {
      return {
        status: 'enabled',
        statusLabel: 'Enabled',
        title: 'Push Notifications Enabled',
        description: `Active on ${activeDevice.deviceName || 'this browser'}. Alerts open directly to announcements, sessions, and updates.`,
        canEnable: false,
        canDisable: true,
      };
    }

    if (permission === 'default') {
      return {
        status: 'permission-required',
        statusLabel: 'Not Enabled',
        title: 'Enable Push Notifications',
        description:
          'Receive instant schedule changes, announcements, and urgent organizer alerts even when this tab is in the background.',
        canEnable: Boolean(userId),
        canDisable: false,
      };
    }

    return {
      status: 'not-enabled',
      statusLabel: 'Not Enabled',
      title: 'Push Notifications Not Registered',
      description:
        'Browser permission is granted, but this browser is not currently registered for push alerts on your account.',
      canEnable: Boolean(userId),
      canDisable: false,
    };
  }, [
    actionError,
    activeDevice,
    compat,
    compatChecked,
    configStatus.isConfigured,
    configStatus.missingVariables,
    devicesQuery.error,
    devicesQuery.isError,
    devicesQuery.isLoading,
    isDisabling,
    isEnabling,
    permission,
    userId,
  ]);

  return {
    ...derived,
    errorMessage: actionError,
    missingVariables: configStatus.missingVariables,
    isBusy: isEnabling || isDisabling,
    activeDevice,
    allDevicesCount: devicesQuery.data?.length ?? 0,
    enable,
    disable,
    refresh,
  };
}
