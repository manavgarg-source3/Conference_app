import { NextResponse } from 'next/server';
import { getFirebaseWebConfigurationStatus } from '@/features/participant-web/services/firebase-web-config';

export const dynamic = 'force-dynamic';

/**
 * Generates the single unified Participant PWA Service Worker (`/sw.js`, scope `/`).
 * Combines:
 * 1. Step 2A static asset caching & /offline navigation fallback (never caches /api/* or auth requests)
 * 2. Step 2L Firebase Cloud Messaging background push reception + validated /app/* deep-link click routing
 */
export function buildServiceWorkerScript(firebaseConfig: Record<string, string> | null): string {
  const serializedConfig = firebaseConfig ? JSON.stringify(firebaseConfig) : 'null';

  return `/* Unified Participant PWA + Firebase Cloud Messaging Service Worker */
const CACHE_NAME = 'conference-pwa-static-v2';
const OFFLINE_URL = '/offline';

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/vendor/firebase/firebase-app-compat.js',
  '/vendor/firebase/firebase-messaging-compat.js',
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_STATIC_PARTICIPANT_PATHS = new Set([
  '/app',
  '/app/schedule',
  '/app/people',
  '/app/attendance',
  '/app/announcements',
  '/app/notifications',
  '/app/certificates',
  '/app/helpdesk',
  '/app/surveys',
  '/app/venues',
  '/app/profile',
]);

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function normalizeSafeAppRoute(rawRoute) {
  if (typeof rawRoute !== 'string') return null;
  let trimmed = rawRoute.trim();
  if (!trimmed) return null;

  // Allow same-origin full URLs returned via fcmOptions.link by reducing them to pathname+search
  if (/^https?:\\/\\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin !== self.location.origin) {
        return null;
      }
      trimmed = parsed.pathname + parsed.search;
    } catch {
      return null;
    }
  }

  if (
    trimmed.startsWith('//') ||
    trimmed.includes('://') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ||
    trimmed.includes('..')
  ) {
    return null;
  }

  const normalized = trimmed.replace(/^\\/+/, '');
  const parts = normalized.split('?');
  const cleanPath = (parts[0] || '').split('#')[0] || '';
  if (!cleanPath || cleanPath.startsWith('dashboard') || cleanPath.startsWith('admin')) {
    return null;
  }

  const withAppPrefix = cleanPath === 'app' || cleanPath.startsWith('app/') ? '/' + cleanPath : '/app/' + cleanPath;
  if (ALLOWED_STATIC_PARTICIPANT_PATHS.has(withAppPrefix)) {
    if (withAppPrefix === '/app/notifications' && parts[1]) {
      try {
        const sp = new URLSearchParams(parts[1]);
        const nid = sp.get('notificationId');
        if (nid && isValidUuid(nid)) {
          return '/app/notifications?notificationId=' + encodeURIComponent(nid.trim());
        }
      } catch {
        // Ignore query parse failures
      }
    }
    return withAppPrefix;
  }

  const sessionMatch = /^(?:app\\/)?(?:schedule|sessions)\\/([^/]+)$/.exec(cleanPath);
  if (sessionMatch && isValidUuid(sessionMatch[1])) {
    return '/app/schedule/' + encodeURIComponent(sessionMatch[1].trim());
  }

  const announcementMatch = /^(?:app\\/)?announcements\\/([^/]+)$/.exec(cleanPath);
  if (announcementMatch && isValidUuid(announcementMatch[1])) {
    return '/app/announcements/' + encodeURIComponent(announcementMatch[1].trim());
  }

  const ticketMatch = /^(?:app\\/)?(?:helpdesk|tickets)\\/([^/]+)$/.exec(cleanPath);
  if (ticketMatch && ticketMatch[1] !== 'new' && isValidUuid(ticketMatch[1])) {
    return '/app/helpdesk/' + encodeURIComponent(ticketMatch[1].trim());
  }

  const surveyMatch = /^(?:app\\/)?surveys\\/([^/]+)$/.exec(cleanPath);
  if (surveyMatch && isValidUuid(surveyMatch[1])) {
    return '/app/surveys/' + encodeURIComponent(surveyMatch[1].trim());
  }

  const venueMatch = /^(?:app\\/)?venues\\/([^/]+)$/.exec(cleanPath);
  if (venueMatch && isValidUuid(venueMatch[1])) {
    return '/app/venues/' + encodeURIComponent(venueMatch[1].trim());
  }

  const certificateMatch = /^(?:app\\/)?certificates\\/([^/]+)$/.exec(cleanPath);
  if (certificateMatch && isValidUuid(certificateMatch[1])) {
    return '/app/certificates/' + encodeURIComponent(certificateMatch[1].trim());
  }

  if (/^(?:app\\/)?(?:transport|venues)(?:\\/|$)/.test(cleanPath)) return '/app/venues';
  if (/^(?:app\\/)?(?:support|helpdesk|tickets)(?:\\/|$)/.test(cleanPath)) return '/app/helpdesk';
  if (/^(?:app\\/)?surveys(?:\\/|$)/.test(cleanPath)) return '/app/surveys';
  if (/^(?:app\\/)?certificates(?:\\/|$)/.test(cleanPath)) return '/app/certificates';
  if (/^(?:app\\/)?attendance(?:\\/|$)/.test(cleanPath)) return '/app/attendance';
  if (/^(?:app\\/)?announcements(?:\\/|$)/.test(cleanPath)) return '/app/announcements';
  if (/^(?:app\\/)?(?:schedule|sessions)(?:\\/|$)/.test(cleanPath)) return '/app/schedule';
  if (/^(?:app\\/)?notifications(?:\\/|$)/.test(cleanPath)) return '/app/notifications';

  return null;
}

function resolveNotificationTargetPath(rawNotificationData) {
  const root = rawNotificationData && typeof rawNotificationData === 'object' ? rawNotificationData : {};
  const fcmMsg = root.FCM_MSG && typeof root.FCM_MSG === 'object' ? root.FCM_MSG : root;
  const msgData = fcmMsg.data && typeof fcmMsg.data === 'object' ? fcmMsg.data : {};
  const notifData =
    fcmMsg.notification && typeof fcmMsg.notification.data === 'object'
      ? fcmMsg.notification.data
      : {};

  const candidatePath =
    normalizeSafeAppRoute(notifData.webPath) ||
    normalizeSafeAppRoute(msgData.webPath) ||
    normalizeSafeAppRoute(msgData.route) ||
    normalizeSafeAppRoute(fcmMsg.fcmOptions && fcmMsg.fcmOptions.link) ||
    normalizeSafeAppRoute(root.webPath);

  if (candidatePath) return candidatePath;

  const entityType = typeof msgData.entityType === 'string' ? msgData.entityType.trim().toLowerCase() : '';
  const entityId = typeof msgData.entityId === 'string' ? msgData.entityId.trim() : '';

  if (entityType === 'announcement') {
    return isValidUuid(entityId) ? '/app/announcements/' + encodeURIComponent(entityId) : '/app/announcements';
  }
  if (entityType === 'session') {
    return isValidUuid(entityId) ? '/app/schedule/' + encodeURIComponent(entityId) : '/app/schedule';
  }
  if (entityType === 'certificate') {
    return isValidUuid(entityId) ? '/app/certificates/' + encodeURIComponent(entityId) : '/app/certificates';
  }
  if (entityType === 'support') {
    return isValidUuid(entityId) ? '/app/helpdesk/' + encodeURIComponent(entityId) : '/app/helpdesk';
  }
  if (entityType === 'transport') return '/app/venues';

  const notificationId =
    (typeof msgData.notificationId === 'string' && msgData.notificationId) ||
    (typeof notifData.notificationId === 'string' && notifData.notificationId) ||
    (typeof root.notificationId === 'string' && root.notificationId) ||
    '';

  if (isValidUuid(notificationId)) {
    return '/app/notifications?notificationId=' + encodeURIComponent(notificationId.trim());
  }

  return '/app/notifications';
}

// Register notificationclick BEFORE initializing Firebase messaging so we enforce allowlisted
// internal /app/* navigation cleanly on both cold-start and warm windows (stopImmediatePropagation
// prevents Firebase compat's built-in handler from opening unvalidated paths or failing on localhost).
self.addEventListener('notificationclick', (event) => {
  if (event.action) return;
  event.stopImmediatePropagation();
  event.notification.close();

  const targetPath = resolveNotificationTargetPath(event.notification && event.notification.data);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      let participantClient = null;
      for (const client of windowClients) {
        try {
          const clientUrl = new URL(client.url);
          if (
            clientUrl.origin === self.location.origin &&
            clientUrl.pathname.startsWith('/app')
          ) {
            participantClient = client;
            if (client.visibilityState === 'visible') {
              break;
            }
          }
        } catch {
          // Ignore invalid client URLs
        }
      }

      if (participantClient) {
        const focused = await participantClient.focus();
        const activeClient = focused || participantClient;
        try {
          activeClient.postMessage({
            type: 'PARTICIPANT_NOTIFICATION_CLICK',
            targetPath,
          });
        } catch {
          if (typeof activeClient.navigate === 'function') {
            await activeClient.navigate(targetUrl).catch(() => undefined);
          }
        }
        return activeClient;
      }

      if (typeof self.clients.openWindow === 'function') {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache non-GET requests, API responses, auth endpoints, or cross-origin requests.
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    request.headers.has('Authorization')
  ) {
    return;
  }

  // Navigation requests: network-first, falling back cleanly to /offline when disconnected.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(OFFLINE_URL)) || Response.error();
      }),
    );
    return;
  }

  // Cache-first only for immutable Next static bundles, PWA assets, and vendored Firebase compat libs.
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/vendor/firebase/') ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      }),
    );
  }
});

// Initialize Firebase Messaging synchronously at top level when web config is available.
const FIREBASE_WEB_CONFIG = ${serializedConfig};
if (FIREBASE_WEB_CONFIG && FIREBASE_WEB_CONFIG.apiKey && FIREBASE_WEB_CONFIG.projectId) {
  try {
    importScripts('/vendor/firebase/firebase-app-compat.js', '/vendor/firebase/firebase-messaging-compat.js');
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_WEB_CONFIG);
    if (firebase.messaging && typeof firebase.messaging.isSupported === 'function') {
      if (firebase.messaging.isSupported()) {
        const messaging = firebase.messaging(app);
        messaging.onBackgroundMessage((payload) => {
          // Firebase compat SDK automatically calls registration.showNotification when payload.notification
          // is present; only render manually for data-only background pushes to avoid duplicate banners.
          if (payload && payload.notification) {
            return;
          }
          const data = payload && payload.data ? payload.data : {};
          const title = typeof data.title === 'string' && data.title ? data.title : 'Conference Update';
          const body = typeof data.body === 'string' ? data.body : '';
          const webPath = resolveNotificationTargetPath({ data });
          const notificationId = typeof data.notificationId === 'string' ? data.notificationId : undefined;
          return self.registration.showNotification(title, {
            body,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-192.png',
            tag: notificationId ? 'notif-' + notificationId : undefined,
            data: {
              webPath,
              notificationId,
              route: data.route,
              entityType: data.entityType,
              entityId: data.entityId,
            },
          });
        });
      }
    }
  } catch (err) {
    // Keep PWA service worker functional even if push messaging initialization fails in unsupported environments.
  }
}
`;
}

export function GET() {
  const status = getFirebaseWebConfigurationStatus();
  const script = buildServiceWorkerScript(
    status.config ? (status.config as unknown as Record<string, string>) : null,
  );

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Service-Worker-Allowed': '/',
    },
  });
}
