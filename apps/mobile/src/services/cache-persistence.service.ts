import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query, QueryClient } from '@tanstack/react-query';

export const CACHE_STORAGE_KEY = 'CONFERENCE_APP_REACT_QUERY_CACHE';
export const CACHE_BUSTER = 'v1.0.0';
export const CACHE_MAX_AGE = 1000 * 60 * 60 * 24; // 24 hours

/**
 * Creates the TanStack Query async storage persister configured with
 * 24h retention and version-busting.
 */
export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: CACHE_STORAGE_KEY,
  throttleTime: 1000,
});

/**
 * Filter defining which queries are eligible for offline disk persistence.
 * Prevents error states and sensitive or ephemeral queries from being stored.
 */
export const shouldDehydrateQuery = (query: Query): boolean => {
  // Only persist queries that succeeded
  if (query.state.status !== 'success') {
    return false;
  }

  const queryKey = query.queryKey;
  if (!Array.isArray(queryKey) || queryKey.length === 0) {
    return false;
  }

  const rootKey = String(queryKey[0]);

  // Blacklist any potentially sensitive or strictly transient query scopes
  const blacklistedScopes = ['auth-token', 'session-credential', 'scanner-token'];
  if (blacklistedScopes.includes(rootKey)) {
    return false;
  }

  return true;
};

export const persistOptions = {
  persister: asyncStoragePersister,
  maxAge: CACHE_MAX_AGE,
  buster: CACHE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery,
  },
};

/**
 * Cache management helpers for multi-tenant and multi-user isolation.
 */
export const cachePersistenceService = {
  async clearAllCache(queryClient?: QueryClient): Promise<void> {
    try {
      if (queryClient) {
        queryClient.clear();
      }
      const allKeys = await AsyncStorage.getAllKeys();
      const conferenceKeys = allKeys.filter(
        (key) =>
          key.startsWith('CONFERENCE_APP_') ||
          key.startsWith('REACT_QUERY_OFFLINE_CACHE')
      );
      if (conferenceKeys.length > 0) {
        if (typeof (AsyncStorage as unknown as { removeMany?: (k: string[]) => Promise<void> }).removeMany === 'function') {
          await (AsyncStorage as unknown as { removeMany: (k: string[]) => Promise<void> }).removeMany(conferenceKeys);
        } else {
          await Promise.all(conferenceKeys.map((k) => AsyncStorage.removeItem(k)));
        }
      }
    } catch {
      // Storage error gracefully caught
    }
  },

  async clearUserCache(queryClient: QueryClient, userId?: string): Promise<void> {
    try {
      if (userId) {
        // Remove all queries matching user scope
        queryClient.removeQueries({ queryKey: ['user', userId] });
        queryClient.removeQueries({ queryKey: ['memberships', userId] });
        queryClient.removeQueries({ queryKey: ['bookmarks', userId] });

        const allKeys = await AsyncStorage.getAllKeys();
        const userKeys = allKeys.filter((key) => key.includes(userId));
        if (userKeys.length > 0) {
          if (typeof (AsyncStorage as unknown as { removeMany?: (k: string[]) => Promise<void> }).removeMany === 'function') {
            await (AsyncStorage as unknown as { removeMany: (k: string[]) => Promise<void> }).removeMany(userKeys);
          } else {
            await Promise.all(userKeys.map((k) => AsyncStorage.removeItem(k)));
          }
        }
      } else {
        queryClient.clear();
      }
      await AsyncStorage.removeItem(CACHE_STORAGE_KEY);
    } catch {
      // Storage error gracefully caught
    }
  },

  async isCacheAvailable(): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
      return Boolean(data);
    } catch {
      return false;
    }
  },
};
