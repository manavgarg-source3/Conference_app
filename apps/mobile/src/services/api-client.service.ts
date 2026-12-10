import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_CONFIG } from '../config/app.config';
import { secureStorage } from './secure-storage.service';

const DEFAULT_PORT = 4000;
const BACKEND_MODE_KEY = '@conference/backend-mode';
export type BackendMode = 'local' | 'ngrok';
export const NGROK_BASE_URL = APP_CONFIG.PRODUCTION_API_URL;
export const getLocalBaseUrl = (): string => Platform.OS === 'android'
  ? `http://10.0.2.2:${DEFAULT_PORT}/api/v1`
  : `http://localhost:${DEFAULT_PORT}/api/v1`;
export const getBaseUrl = (): string => NGROK_BASE_URL;

export const getBackendMode = async (): Promise<BackendMode> => {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    return 'ngrok';
  }
  return (await AsyncStorage.getItem(BACKEND_MODE_KEY)) === 'local' ? 'local' : 'ngrok';
};

export const setBackendMode = async (mode: BackendMode): Promise<void> => {
  await AsyncStorage.setItem(BACKEND_MODE_KEY, mode);
};

export const apiClient = axios.create({
  baseURL: getBaseUrl(),
  timeout: APP_CONFIG.REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

let onLogoutCallback: (() => void) | null = null;
export const setOnLogoutCallback = (cb: () => void) => {
  onLogoutCallback = cb;
};

// Request Interceptor: Attach Bearer access token
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const backendMode = await getBackendMode();
    const resolvedBaseUrl = backendMode === 'ngrok' ? NGROK_BASE_URL : getLocalBaseUrl();
    config.baseURL = resolvedBaseUrl;
    if (resolvedBaseUrl.includes('ngrok')) {
      config.headers.set('ngrok-skip-browser-warning', 'true');
    }
    if (config.url?.startsWith('/api/v1')) {
      config.url = config.url.replace(/^\/api\/v1/, '');
    }
    const { accessToken } = await secureStorage.getTokens();
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Refresh token on 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
      _backendRetry?: boolean;
    };

    // A local development server can temporarily rate-limit the emulator.
    // Retry that request once through the public tunnel so login and API calls
    // remain usable while the local limit window expires.
    if (
      originalRequest &&
      error.response?.status === 429 &&
      !originalRequest._backendRetry &&
      originalRequest.baseURL === getLocalBaseUrl()
    ) {
      originalRequest._backendRetry = true;
      await setBackendMode('ngrok');
      return apiClient(originalRequest);
    }

    if (!originalRequest || !error.response || error.response.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Skip refreshing if the failed call is the login or refresh endpoint itself
    if (originalRequest.url?.includes('/auth/login') || originalRequest.url?.includes('/auth/refresh')) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then(() => apiClient(originalRequest))
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const { refreshToken } = await secureStorage.getTokens();
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      // Call native refresh endpoint
      const refreshResponse = await axios.post(`${originalRequest.baseURL || apiClient.defaults.baseURL}/auth/refresh`, {
        refreshToken,
      });

      const { accessToken: newAccessToken, refreshToken: newRefreshToken } = refreshResponse.data.data;
      await secureStorage.saveTokens(newAccessToken, newRefreshToken);

      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      }

      processQueue(null);
      return apiClient(originalRequest);
    } catch (refreshErr) {
      processQueue(refreshErr instanceof Error ? refreshErr : new Error('Refresh failed'));
      await secureStorage.clearTokens();
      if (onLogoutCallback) {
        onLogoutCallback();
      }
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);

