export interface FirebaseWebConfig {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface FirebaseWebConfigurationStatus {
  isConfigured: boolean;
  isCoreConfigured: boolean;
  isVapidConfigured: boolean;
  missingVariables: string[];
  config: FirebaseWebConfig | null;
  vapidKey: string | null;
}

function readTrimmed(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Reads public Firebase Web SDK configuration from Next.js `NEXT_PUBLIC_FIREBASE_*`
 * environment variables. Property accesses are intentionally explicit so Next.js
 * inlines them into browser bundles during build and dev.
 */
export function getFirebaseWebConfigurationStatus(): FirebaseWebConfigurationStatus {
  const apiKey = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
  const authDomain = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN);
  const projectId = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const storageBucket = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID);
  const appId = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_APP_ID);
  const measurementId = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID);
  const vapidKey = readTrimmed(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY);

  const missingVariables: string[] = [];
  if (!apiKey) missingVariables.push('NEXT_PUBLIC_FIREBASE_API_KEY');
  if (!projectId) missingVariables.push('NEXT_PUBLIC_FIREBASE_PROJECT_ID');
  if (!messagingSenderId) missingVariables.push('NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID');
  if (!appId) missingVariables.push('NEXT_PUBLIC_FIREBASE_APP_ID');
  if (!vapidKey) missingVariables.push('NEXT_PUBLIC_FIREBASE_VAPID_KEY');

  const isCoreConfigured = Boolean(apiKey && projectId && messagingSenderId && appId);
  const isVapidConfigured = Boolean(vapidKey);
  const isConfigured = isCoreConfigured && isVapidConfigured;

  const config: FirebaseWebConfig | null = isCoreConfigured
    ? {
        apiKey,
        projectId,
        messagingSenderId,
        appId,
        ...(authDomain ? { authDomain } : {}),
        ...(storageBucket ? { storageBucket } : {}),
        ...(measurementId ? { measurementId } : {}),
      }
    : null;

  return {
    isConfigured,
    isCoreConfigured,
    isVapidConfigured,
    missingVariables,
    config,
    vapidKey: vapidKey || null,
  };
}
