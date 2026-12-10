/**
 * Centralized application configuration.
 *
 * When deploying your backend to a VM / production domain, update PRODUCTION_API_URL
 * to your permanent HTTPS endpoint (e.g. 'https://api.yourdomain.com/api/v1')
 * and rebuild the release APK/AAB.
 */
export const APP_CONFIG = {
  PRODUCTION_API_URL: 'https://annie-witnesses-dogs-nascar.trycloudflare.com/api/v1',
  REQUEST_TIMEOUT_MS: 15000,
} as const;
