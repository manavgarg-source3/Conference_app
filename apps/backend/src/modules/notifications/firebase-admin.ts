import { initializeApp, getApps, cert, applicationDefault, type App, type Credential } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import fs from 'node:fs';
import { env } from '../../config/env.js';

let appInstance: App | null = null;
let isMock = false;

export function initializeFirebaseAdmin(): { app: App | null; isMock: boolean } {
  if (appInstance) {
    return { app: appInstance, isMock };
  }

  // In test environment or when FCM is disabled, operate in mock fallback mode
  if (env.NODE_ENV === 'test' || !env.FCM_ENABLED) {
    isMock = true;
    return { app: null, isMock: true };
  }

  try {
    const existingApps = getApps();
    if (existingApps.length > 0 && existingApps[0]) {
      appInstance = existingApps[0];
      return { app: appInstance, isMock: false };
    }

    let credential: Credential | undefined;

    if (env.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(env.FIREBASE_SERVICE_ACCOUNT_PATH)) {
      const fileContent = fs.readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf-8');
      const serviceAccount = JSON.parse(fileContent);
      credential = cert(serviceAccount);
    } else if (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
      credential = cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      credential = applicationDefault();
    }

    if (!credential) {
      // Safe fallback: credentials not configured yet
      isMock = true;
      return { app: null, isMock: true };
    }

    appInstance = initializeApp({
      credential,
      projectId: env.FIREBASE_PROJECT_ID,
    });
    isMock = false;
    return { app: appInstance, isMock: false };
  } catch (err) {
    // Fail safely, do not crash backend
    console.warn('[FirebaseAdmin] Failed to initialize Firebase Admin SDK, operating in mock fallback mode:', err);
    isMock = true;
    return { app: null, isMock: true };
  }
}

export function getFirebaseMessaging(): Messaging | null {
  const { app, isMock: mockMode } = initializeFirebaseAdmin();
  if (mockMode || !app) {
    return null;
  }
  return getMessaging(app);
}

export function isFirebaseConfigured(): boolean {
  const { app, isMock: mockMode } = initializeFirebaseAdmin();
  return Boolean(app && !mockMode);
}

// For unit testing: allows overriding or resetting the Firebase Admin singleton
export function _resetFirebaseAdminForTesting(mockApp?: App | null): void {
  appInstance = mockApp ?? null;
  isMock = !mockApp;
}
