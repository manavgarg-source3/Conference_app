import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useBookmarks,
  getBookmarksStorageKey,
  getPendingQueueStorageKey,
} from '../../../src/features/schedule/hooks/useBookmarks';
import { scheduleApi } from '../../../src/api/schedule.api';
import * as AuthContextModule from '../../../src/features/auth/AuthContext';
import { networkService } from '../../../src/services/network.service';

jest.mock('../../../src/api/schedule.api');
jest.mock('../../../src/services/network.service');

describe('useBookmarks Hook', () => {
  let queryClient: QueryClient;
  let activeRenderer: ReactTestRenderer.ReactTestRenderer | null = null;
  let mockServerBookmarks: Array<{ sessionId: string; bookmarkedAt: string }> = [];

  const mockUser = {
    id: 'usr-123',
    email: 'participant@test.com',
    name: 'Test Participant',
    status: 'ACTIVE',
    emailVerified: true,
  };
  const conferenceId = 'conf-edition-456';

  let hookResult: ReturnType<typeof useBookmarks>;

  const TestComponent: React.FC<{ editionId: string }> = ({ editionId }) => {
    hookResult = useBookmarks(editionId);
    return null;
  };

  const waitFor = async (predicate: () => boolean, timeout = 2000) => {
    const start = Date.now();
    while (!predicate()) {
      if (Date.now() - start > timeout) {
        throw new Error('Timed out waiting for predicate');
      }
      await ReactTestRenderer.act(async () => {
        await new Promise<void>((r) => {
          setTimeout(() => r(), 20);
        });
      });
    }
  };

  const renderBookmarksHook = async (editionId: string = conferenceId) => {
    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(
        <QueryClientProvider client={queryClient}>
          <TestComponent editionId={editionId} />
        </QueryClientProvider>
      );
    });
    return activeRenderer!;
  };

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });

    mockServerBookmarks = [
      { sessionId: 'sess-1', bookmarkedAt: '2027-02-15T09:00:00.000Z' },
    ];

    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      memberships: [],
      selectedMembership: null,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    (networkService.getStatus as jest.Mock).mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
      isOffline: false,
    });

    (networkService.subscribe as jest.Mock).mockReturnValue(() => {});

    (scheduleApi.getBookmarks as jest.Mock).mockImplementation(async () => [
      ...mockServerBookmarks,
    ]);

    (scheduleApi.addBookmark as jest.Mock).mockImplementation(
      async (_confId: string, sessionId: string) => {
        const item = { sessionId, bookmarkedAt: new Date().toISOString() };
        mockServerBookmarks.push(item);
        return { sessionId, bookmarkedAt: item.bookmarkedAt, action: 'created' };
      }
    );

    (scheduleApi.removeBookmark as jest.Mock).mockImplementation(
      async (_confId: string, sessionId: string) => {
        mockServerBookmarks = mockServerBookmarks.filter(
          (b) => b.sessionId !== sessionId
        );
        return { sessionId, action: 'deleted' };
      }
    );

    AsyncStorage.clear();
  });

  afterEach(() => {
    if (activeRenderer) {
      ReactTestRenderer.act(() => {
        activeRenderer!.unmount();
      });
      activeRenderer = null;
    }
    queryClient.clear();
    jest.clearAllMocks();
  });

  it('fetches bookmarks on mount and updates bookmarkedSessionIds set', async () => {
    await renderBookmarksHook();
    await waitFor(() => hookResult.isBookmarked('sess-1'));

    expect(hookResult.isBookmarked('sess-1')).toBe(true);
    expect(hookResult.isBookmarked('sess-2')).toBe(false);
    expect(scheduleApi.getBookmarks).toHaveBeenCalledWith(conferenceId);

    // Verify written to AsyncStorage with scoped key
    const cacheKey = getBookmarksStorageKey(mockUser.id, conferenceId);
    const cachedData = await AsyncStorage.getItem(cacheKey);
    expect(cachedData).toBeTruthy();
    expect(JSON.parse(cachedData!)).toEqual([
      { sessionId: 'sess-1', bookmarkedAt: '2027-02-15T09:00:00.000Z' },
    ]);
  });

  it('optimistically adds a bookmark, updates cache and synchronizes with server', async () => {
    await renderBookmarksHook();
    await waitFor(() => hookResult.isBookmarked('sess-1'));

    await ReactTestRenderer.act(async () => {
      await hookResult.toggleBookmark('sess-2');
    });
    await waitFor(() => hookResult.isBookmarked('sess-2'));

    expect(hookResult.isBookmarked('sess-2')).toBe(true);
    expect(scheduleApi.addBookmark).toHaveBeenCalledWith(conferenceId, 'sess-2');
  });

  it('optimistically removes a bookmark and calls delete endpoint', async () => {
    await renderBookmarksHook();
    await waitFor(() => hookResult.isBookmarked('sess-1'));

    await ReactTestRenderer.act(async () => {
      await hookResult.toggleBookmark('sess-1');
    });
    await waitFor(() => !hookResult.isBookmarked('sess-1'));

    expect(hookResult.isBookmarked('sess-1')).toBe(false);
    expect(scheduleApi.removeBookmark).toHaveBeenCalledWith(conferenceId, 'sess-1');
  });

  it('stores operation in pending queue when offline and does not call API', async () => {
    (networkService.getStatus as jest.Mock).mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
      isOffline: true,
    });

    await renderBookmarksHook();
    await waitFor(() => hookResult.isBookmarked('sess-1'));
    jest.clearAllMocks();

    await ReactTestRenderer.act(async () => {
      await hookResult.toggleBookmark('sess-3');
    });

    // Optimistically bookmarked
    expect(hookResult.isBookmarked('sess-3')).toBe(true);
    // API not called because offline
    expect(scheduleApi.addBookmark).not.toHaveBeenCalled();

    // Check pending queue in AsyncStorage
    const queueKey = getPendingQueueStorageKey(mockUser.id, conferenceId);
    const queueData = await AsyncStorage.getItem(queueKey);
    expect(queueData).toBeTruthy();
    const queue = JSON.parse(queueData!);
    expect(queue).toHaveLength(1);
    expect(queue[0].sessionId).toBe('sess-3');
    expect(queue[0].action).toBe('ADD');
  });

  it('cancels out opposing operations in pending queue when toggled twice offline', async () => {
    (networkService.getStatus as jest.Mock).mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
      isOffline: true,
    });

    await renderBookmarksHook();
    await waitFor(() => hookResult.isBookmarked('sess-1'));

    // 1st toggle: ADD sess-4
    await ReactTestRenderer.act(async () => {
      await hookResult.toggleBookmark('sess-4');
    });
    expect(hookResult.isBookmarked('sess-4')).toBe(true);

    // 2nd toggle: REMOVE sess-4 (opposing action cancels it out)
    await ReactTestRenderer.act(async () => {
      await hookResult.toggleBookmark('sess-4');
    });
    expect(hookResult.isBookmarked('sess-4')).toBe(false);

    const queueKey = getPendingQueueStorageKey(mockUser.id, conferenceId);
    const queueData = await AsyncStorage.getItem(queueKey);
    const queue = queueData ? JSON.parse(queueData) : [];
    expect(queue).toHaveLength(0);
  });
});
