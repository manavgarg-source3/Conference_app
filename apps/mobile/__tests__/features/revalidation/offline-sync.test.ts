import { QueryClient, onlineManager } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { initNetworkMonitoring } from '../../../src/services/network.service';

describe('Offline Synchronization & Revalidation Flow', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo as any).__reset();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          staleTime: 0, // Stale immediately to test revalidation triggers
        },
      },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('keeps cached conference query data available when query execution is offline', async () => {
    // Populate query cache manually
    const queryKey = ['conferences', 'u-1'];
    const cachedData = [{ id: 'ed-1', name: 'Global Tech Summit 2026' }];
    queryClient.setQueryData(queryKey, cachedData);

    // Simulate offline state
    onlineManager.setOnline(false);

    // Read cached query without network
    const data = queryClient.getQueryData(queryKey);
    expect(data).toEqual(cachedData);
  });

  it('automatically signals onlineManager when network connectivity is restored', async () => {
    const onlineSpy = jest.spyOn(onlineManager, 'setOnline');
    initNetworkMonitoring();

    // Disconnect
    (NetInfo as any).__triggerChange({
      isConnected: false,
      isInternetReachable: false,
      type: 'none',
    });
    expect(onlineSpy).toHaveBeenCalledWith(false);

    // Reconnect
    (NetInfo as any).__triggerChange({
      isConnected: true,
      isInternetReachable: true,
      type: 'wifi',
    });
    expect(onlineSpy).toHaveBeenCalledWith(true);
  });

  it('retains usable cached data when a background revalidation fails with network error', async () => {
    const queryKey = ['programme', 'session-101'];
    const initialSession = { id: 'session-101', title: 'Keynote Speech' };
    queryClient.setQueryData(queryKey, initialSession);

    // Failed refetch query
    const fetcher = jest.fn().mockRejectedValue(new Error('Network disconnected'));

    try {
      await queryClient.fetchQuery({
        queryKey,
        queryFn: fetcher,
      });
    } catch {
      // Background revalidation failure expected
    }

    // Previous usable cached data must still be intact
    const preservedData = queryClient.getQueryData(queryKey);
    expect(preservedData).toEqual(initialSession);
  });
});
