'use client';

import {
  participantNotificationsApi,
  type ParticipantDeviceTokenSummary,
} from '../api/participant-notifications';
import { getFirebaseWebConfigurationStatus } from './firebase-web-config';

const WEB_DEVICE_ID_KEY = 'participant_pwa_web_device_id';
const WEB_PUSH_OPTIN_KEY = 'participant_pwa_web_push_optin';
const SW_READY_TIMEOUT_MS = 10_000;

export interface WebPushOptInRecord {
  userId: string;
  deviceId: string;
  enabled: boolean;
  updatedAt: string;
}

export type WebPushCompatibilityResult =
  | { supported: true }
  | {
      supported: false;
      reason: 'ios-install-required' | 'insecure-context' | 'unsupported-browser';
      title: string;
      description: string;
    };

export interface ForegroundPushMessage {
  notificationId?: string;
  title: string;
  body: string;
  type?: string;
  route?: string;
  webPath?: string;
  entityType?: string;
  entityId?: string;
  conferenceEditionId?: string;
}

export type EnableWebPushOutcome =
  | { status: 'enabled'; device: ParticipantDeviceTokenSummary }
  | { status: 'denied' }
  | { status: 'ios-install-required'; title: string; description: string }
  | { status: 'unsupported'; title: string; description: string }
  | { status: 'misconfigured'; missingVariables: string[]; message: string };

function createRandomDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `web-${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `web-${timePart}-${randomPart}`;
}

export function getOrCreateWebDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(WEB_DEVICE_ID_KEY)?.trim();
    if (existing && existing.length >= 6 && existing.length <= 128) {
      return existing;
    }
    const created = createRandomDeviceId();
    window.localStorage.setItem(WEB_DEVICE_ID_KEY, created);
    return created;
  } catch {
    return createRandomDeviceId();
  }
}

export function readExistingWebDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(WEB_DEVICE_ID_KEY)?.trim();
    return existing && existing.length > 0 ? existing : null;
  } catch {
    return null;
  }
}

export function readWebPushOptIn(): WebPushOptInRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEB_PUSH_OPTIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WebPushOptInRecord>;
    if (
      typeof parsed?.userId === 'string' &&
      typeof parsed?.deviceId === 'string' &&
      typeof parsed?.enabled === 'boolean'
    ) {
      return {
        userId: parsed.userId,
        deviceId: parsed.deviceId,
        enabled: parsed.enabled,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeWebPushOptIn(record: WebPushOptInRecord | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!record) {
      window.localStorage.removeItem(WEB_PUSH_OPTIN_KEY);
      return;
    }
    window.localStorage.setItem(WEB_PUSH_OPTIN_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  return navStandalone || displayStandalone;
}

export function detectWebPushCompatibilitySync(): WebPushCompatibilityResult {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      reason: 'unsupported-browser',
      title: 'Push Notifications Unavailable',
      description: 'Push notifications can only be enabled in a browser session.',
    };
  }

  if (!window.isSecureContext) {
    return {
      supported: false,
      reason: 'insecure-context',
      title: 'HTTPS Required for Push Notifications',
      description: 'Browser push notifications require a secure HTTPS connection.',
    };
  }

  if (isIosDevice() && !isStandalonePwa()) {
    return {
      supported: false,
      reason: 'ios-install-required',
      title: 'Add to Home Screen Required on iOS',
      description:
        'On iPhone and iPad, tap Share and choose Add to Home Screen, then open the installed app to enable notifications.',
    };
  }

  const hasBrowserApis =
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  if (!hasBrowserApis) {
    return {
      supported: false,
      reason: 'unsupported-browser',
      title: 'Browser Does Not Support Web Push',
      description:
        'Use an up-to-date Chrome, Edge, Firefox, or installed Safari Home Screen app to receive push alerts.',
    };
  }

  return { supported: true };
}

export async function checkFullWebPushSupport(): Promise<WebPushCompatibilityResult> {
  const syncCheck = detectWebPushCompatibilitySync();
  if (!syncCheck.supported) return syncCheck;

  try {
    const messagingMod = await import('firebase/messaging');
    const firebaseSupported = await messagingMod.isSupported();
    if (!firebaseSupported) {
      return {
        supported: false,
        reason: 'unsupported-browser',
        title: 'Push Messaging Unsupported in This Mode',
        description:
          'Push messaging is disabled in private/restricted browser contexts or unsupported WebViews.',
      };
    }
    return { supported: true };
  } catch {
    return {
      supported: false,
      reason: 'unsupported-browser',
      title: 'Push Messaging Unavailable',
      description: 'Unable to initialize browser messaging in this environment.',
    };
  }
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';

  let browser = 'Web Browser';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) browser = 'Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = 'Safari';

  let platform = 'Desktop';
  if (isIosDevice()) {
    platform = isStandalonePwa() ? 'iOS PWA' : 'iOS';
  } else if (/Android/i.test(ua)) {
    platform = 'Android';
  } else if (/Windows/i.test(ua)) {
    platform = 'Windows';
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    platform = 'macOS';
  } else if (/Linux/i.test(ua)) {
    platform = 'Linux';
  }

  return `${browser} · ${platform}`.slice(0, 120);
}

async function getFirebaseMessagingClient() {
  const status = getFirebaseWebConfigurationStatus();
  if (!status.isCoreConfigured || !status.config) {
    return { status, messaging: null };
  }

  const appMod = await import('firebase/app');
  const messagingMod = await import('firebase/messaging');

  const app =
    appMod.getApps().length > 0
      ? appMod.getApp()
      : appMod.initializeApp(status.config);

  const messaging = messagingMod.getMessaging(app);
  return { status, messaging, messagingMod };
}

async function ensureActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Service Worker API is not available in this browser.');
  }

  await navigator.serviceWorker.register('/sw.js', { scope: '/' });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error('Service worker activation timed out. Please reload and try again.'));
    }, SW_READY_TIMEOUT_MS);
  });

  const registration = await Promise.race([navigator.serviceWorker.ready, timeoutPromise]);
  return registration;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

/**
 * Explicitly enables Web Push for the authenticated participant after user interaction.
 * Requests browser Notification permission if `default`, obtains an FCM token with VAPID key,
 * and registers the token on `/api/v1/me/devices/register` (`platform: 'WEB'`).
 */
export async function enableBrowserWebPush(params: {
  userId: string;
}): Promise<EnableWebPushOutcome> {
  const compat = await checkFullWebPushSupport();
  if (!compat.supported) {
    if (compat.reason === 'ios-install-required') {
      return {
        status: 'ios-install-required',
        title: compat.title,
        description: compat.description,
      };
    }
    return {
      status: 'unsupported',
      title: compat.title,
      description: compat.description,
    };
  }

  const configStatus = getFirebaseWebConfigurationStatus();
  if (!configStatus.isConfigured || !configStatus.vapidKey) {
    return {
      status: 'misconfigured',
      missingVariables: configStatus.missingVariables,
      message: `Missing Web Push configuration: ${configStatus.missingVariables.join(', ')}.`,
    };
  }

  const currentPermission = getBrowserNotificationPermission();
  if (currentPermission === 'denied') {
    return { status: 'denied' };
  }

  let permission: NotificationPermission =
    currentPermission === 'granted' ? 'granted' : 'default';
  if (permission === 'default') {
    permission = await window.Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { status: 'denied' };
  }

  const registration = await ensureActiveServiceWorkerRegistration();
  const client = await getFirebaseMessagingClient();
  if (!client.messaging || !client.messagingMod) {
    return {
      status: 'misconfigured',
      missingVariables: client.status.missingVariables,
      message: 'Firebase messaging configuration is incomplete.',
    };
  }

  const token = await client.messagingMod.getToken(client.messaging, {
    vapidKey: configStatus.vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token || token.trim().length < 10) {
    throw new Error('Browser did not return a valid Firebase push token.');
  }

  const deviceId = getOrCreateWebDeviceId();
  if (!deviceId) {
    throw new Error('Could not assign a browser installation identifier.');
  }

  const device = await participantNotificationsApi.registerWebPushDevice({
    token,
    deviceId,
    deviceName: getBrowserDeviceLabel(),
    appVersion: 'pwa-web',
  });

  writeWebPushOptIn({
    userId: params.userId,
    deviceId,
    enabled: true,
    updatedAt: new Date().toISOString(),
  });

  return { status: 'enabled', device };
}

/**
 * Quietly refreshes/re-registers the current browser FCM token when the user
 * already opted in and browser permission is already granted. Never prompts permission.
 */
export async function syncExistingWebPushToken(params: {
  userId: string;
}): Promise<ParticipantDeviceTokenSummary | null> {
  if (getBrowserNotificationPermission() !== 'granted') return null;

  const compat = await checkFullWebPushSupport();
  if (!compat.supported) return null;

  const configStatus = getFirebaseWebConfigurationStatus();
  if (!configStatus.isConfigured || !configStatus.vapidKey) return null;

  const optIn = readWebPushOptIn();
  const deviceId = readExistingWebDeviceId();
  if (!optIn?.enabled || optIn.userId !== params.userId || !deviceId) {
    return null;
  }

  const registration = await ensureActiveServiceWorkerRegistration();
  const client = await getFirebaseMessagingClient();
  if (!client.messaging || !client.messagingMod) return null;

  const token = await client.messagingMod.getToken(client.messaging, {
    vapidKey: configStatus.vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token || token.trim().length < 10) return null;

  return participantNotificationsApi.registerWebPushDevice({
    token,
    deviceId,
    deviceName: getBrowserDeviceLabel(),
    appVersion: 'pwa-web',
  });
}

/**
 * Disables Web Push for the current browser session:
 * deactivates the backend device registration and removes the browser FCM token.
 */
export async function disableBrowserWebPush(params: {
  userId?: string;
}): Promise<void> {
  const deviceId = readExistingWebDeviceId();
  if (deviceId) {
    await participantNotificationsApi.unregisterDevice(deviceId);
  }

  try {
    const compat = await checkFullWebPushSupport();
    if (compat.supported) {
      const client = await getFirebaseMessagingClient();
      if (client.messaging && client.messagingMod) {
        await client.messagingMod.deleteToken(client.messaging).catch(() => undefined);
      }
    }
  } catch {
    // Ignore local FCM token deletion failure once backend registration is deactivated.
  }

  if (params.userId && deviceId) {
    writeWebPushOptIn({
      userId: params.userId,
      deviceId,
      enabled: false,
      updatedAt: new Date().toISOString(),
    });
  } else {
    writeWebPushOptIn(null);
  }
}

/**
 * Unregisters only the current browser's Web Push token before clearing auth on logout.
 * Never deletes unrelated mobile/other-browser devices and never blocks logout on network errors.
 */
export async function unregisterWebPushOnLogout(): Promise<void> {
  const deviceId = readExistingWebDeviceId();
  if (!deviceId) {
    writeWebPushOptIn(null);
    return;
  }

  await participantNotificationsApi.unregisterDevice(deviceId).catch(() => undefined);

  try {
    const compat = detectWebPushCompatibilitySync();
    if (compat.supported && getBrowserNotificationPermission() === 'granted') {
      const client = await getFirebaseMessagingClient();
      if (client.messaging && client.messagingMod) {
        await client.messagingMod.deleteToken(client.messaging).catch(() => undefined);
      }
    }
  } catch {
    // Never block logout
  }

  writeWebPushOptIn(null);
}

/**
 * Attaches Firebase foreground `onMessage` listener when messaging is initialized and granted.
 * Returns a synchronous unsubscribe function.
 */
export async function subscribeForegroundWebPush(
  onMessageReceived: (message: ForegroundPushMessage) => void,
): Promise<() => void> {
  if (getBrowserNotificationPermission() !== 'granted') {
    return () => {};
  }

  const compat = await checkFullWebPushSupport();
  if (!compat.supported) {
    return () => {};
  }

  const client = await getFirebaseMessagingClient();
  if (!client.messaging || !client.messagingMod) {
    return () => {};
  }

  const unsubscribe = client.messagingMod.onMessage(client.messaging, (payload) => {
    const data = (payload.data ?? {}) as Record<string, string | undefined>;
    const title =
      payload.notification?.title ??
      data.title ??
      'New Conference Notification';
    const body =
      payload.notification?.body ??
      data.body ??
      '';

    onMessageReceived({
      title,
      body,
      ...(data.notificationId ? { notificationId: data.notificationId } : {}),
      ...(data.type ? { type: data.type } : {}),
      ...(data.route ? { route: data.route } : {}),
      ...(data.webPath ? { webPath: data.webPath } : {}),
      ...(data.entityType ? { entityType: data.entityType } : {}),
      ...(data.entityId ? { entityId: data.entityId } : {}),
      ...(data.conferenceEditionId ? { conferenceEditionId: data.conferenceEditionId } : {}),
    });
  });

  return unsubscribe;
}
