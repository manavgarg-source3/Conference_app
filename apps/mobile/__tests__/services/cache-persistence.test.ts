import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, Query } from '@tanstack/react-query';
import {
  shouldDehydrateQuery,
  cachePersistenceService,
  CACHE_STORAGE_KEY,
  CACHE_BUSTER,
  CACHE_MAX_AGE,
} from '../../src/services/cache-persistence.service';

describe('Cache Persistence Service', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage as any).__resetStore();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          gcTime: CACHE_MAX_AGE,
        },
      },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  describe('shouldDehydrateQuery', () => {
    it('allows successful queries to be dehydrated to disk', () => {
      const mockQuery = {
        queryKey: ['conferences', 'user-123'],
        state: { status: 'success' },
      } as unknown as Query;

      expect(shouldDehydrateQuery(mockQuery)).toBe(true);
    });

    it('rejects failed or pending queries from disk persistence', () => {
      const failedQuery = {
        queryKey: ['conferences', 'user-123'],
        state: { status: 'error' },
      } as unknown as Query;

      const pendingQuery = {
        queryKey: ['conferences', 'user-123'],
        state: { status: 'pending' },
      } as unknown as Query;

      expect(shouldDehydrateQuery(failedQuery)).toBe(false);
      expect(shouldDehydrateQuery(pendingQuery)).toBe(false);
    });

    it('strictly blacklists sensitive authentication tokens and credentials from unencrypted storage', () => {
      const tokenQuery = {
        queryKey: ['auth-token'],
        state: { status: 'success' },
      } as unknown as Query;

      const credsQuery = {
        queryKey: ['session-credential', 'refresh'],
        state: { status: 'success' },
      } as unknown as Query;

      const scannerQuery = {
        queryKey: ['scanner-token'],
        state: { status: 'success' },
      } as unknown as Query;

      expect(shouldDehydrateQuery(tokenQuery)).toBe(false);
      expect(shouldDehydrateQuery(credsQuery)).toBe(false);
      expect(shouldDehydrateQuery(scannerQuery)).toBe(false);
    });

    it('rejects queries with malformed or empty query keys', () => {
      const emptyQuery = {
        queryKey: [],
        state: { status: 'success' },
      } as unknown as Query;

      expect(shouldDehydrateQuery(emptyQuery)).toBe(false);
    });
  });

  describe('cache clearing and tenant isolation', () => {
    it('clearAllCache removes storage key and clears query client cache', async () => {
      await AsyncStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify({ buster: CACHE_BUSTER, clientState: {} }));
      const clearSpy = jest.spyOn(queryClient, 'clear');

      await cachePersistenceService.clearAllCache(queryClient);

      expect(clearSpy).toHaveBeenCalled();
      const stored = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
      expect(stored).toBeNull();
    });

    it('clearUserCache removes user-specific queries and wipes persisted cache on logout', async () => {
      await AsyncStorage.setItem(CACHE_STORAGE_KEY, 'cached-data');
      const removeQueriesSpy = jest.spyOn(queryClient, 'removeQueries');

      await cachePersistenceService.clearUserCache(queryClient, 'user-456');

      expect(removeQueriesSpy).toHaveBeenCalledWith({ queryKey: ['user', 'user-456'] });
      expect(removeQueriesSpy).toHaveBeenCalledWith({ queryKey: ['memberships', 'user-456'] });
      const stored = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
      expect(stored).toBeNull();
    });

    it('handles corrupted storage data without crashing', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('Disk read error'));

      const isAvailable = await cachePersistenceService.isCacheAvailable();
      expect(isAvailable).toBe(false);
    });

    it('returns true when cache data is available in storage', async () => {
      await AsyncStorage.setItem(CACHE_STORAGE_KEY, 'valid-data');

      const isAvailable = await cachePersistenceService.isCacheAvailable();
      expect(isAvailable).toBe(true);
    });
  });
});
