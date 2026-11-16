import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  isOffline: boolean;
  connectionType: string;
}

export const getNetworkStatusFromState = (state: NetInfoState): NetworkStatus => {
  const isConnected = Boolean(state.isConnected);
  const isInternetReachable = state.isInternetReachable;
  // Consider offline if not connected or internet reachability explicitly false
  const isOffline = !isConnected || isInternetReachable === false;

  return {
    isConnected,
    isInternetReachable,
    isOffline,
    connectionType: state.type,
  };
};

/**
 * Initializes synchronization between React Native NetInfo and TanStack Query's onlineManager.
 * Automatically updates TanStack Query so active queries revalidate upon network return.
 */
export const initNetworkMonitoring = (): (() => void) => {
  onlineManager.setEventListener((setOnline) => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const isOnline = Boolean(state.isConnected && state.isInternetReachable !== false);
      setOnline(isOnline);
    });
    return unsubscribe;
  });

  // Return teardown to unsubscribe NetInfo listener if needed
  return () => {
    // NetInfo event listener subscription is managed by TanStack onlineManager
  };
};

export const networkService = {
  async getStatus(): Promise<NetworkStatus> {
    const state = await NetInfo.fetch();
    return getNetworkStatusFromState(state);
  },

  subscribe(listener: (status: NetworkStatus) => void): () => void {
    const unsubscribe = NetInfo.addEventListener((state) => {
      listener(getNetworkStatusFromState(state));
    });
    return unsubscribe;
  },
};
