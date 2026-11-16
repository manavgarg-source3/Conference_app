import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import {
  getNetworkStatusFromState,
  initNetworkMonitoring,
  networkService,
} from '../../src/services/network.service';

describe('Network Monitoring Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo as any).__reset();
  });

  describe('getNetworkStatusFromState', () => {
    it('identifies fully online connection with internet reachability', () => {
      const status = getNetworkStatusFromState({
        isConnected: true,
        isInternetReachable: true,
        type: 'wifi',
        details: null,
      } as any);

      expect(status.isConnected).toBe(true);
      expect(status.isInternetReachable).toBe(true);
      expect(status.isOffline).toBe(false);
      expect(status.connectionType).toBe('wifi');
    });

    it('identifies disconnected network interface as offline', () => {
      const status = getNetworkStatusFromState({
        isConnected: false,
        isInternetReachable: false,
        type: 'none',
        details: null,
      } as any);

      expect(status.isConnected).toBe(false);
      expect(status.isOffline).toBe(true);
    });

    it('identifies connected Wi-Fi without internet reachability (captive portal / congested venue) as offline', () => {
      const status = getNetworkStatusFromState({
        isConnected: true,
        isInternetReachable: false,
        type: 'wifi',
        details: null,
      } as any);

      expect(status.isConnected).toBe(true);
      expect(status.isInternetReachable).toBe(false);
      expect(status.isOffline).toBe(true);
    });

    it('treats pending reachability (null) as online if connected to prevent false offline flickering', () => {
      const status = getNetworkStatusFromState({
        isConnected: true,
        isInternetReachable: null,
        type: 'cellular',
        details: null,
      } as any);

      expect(status.isConnected).toBe(true);
      expect(status.isOffline).toBe(false);
    });
  });

  describe('initNetworkMonitoring and TanStack onlineManager', () => {
    it('subscribes NetInfo and synchronizes state with onlineManager', () => {
      const setOnlineSpy = jest.spyOn(onlineManager, 'setOnline');
      initNetworkMonitoring();

      // Trigger transition to offline
      (NetInfo as any).__triggerChange({
        isConnected: false,
        isInternetReachable: false,
        type: 'none',
      });

      expect(setOnlineSpy).toHaveBeenCalledWith(false);

      // Trigger transition back to online
      (NetInfo as any).__triggerChange({
        isConnected: true,
        isInternetReachable: true,
        type: 'wifi',
      });

      expect(setOnlineSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('networkService.getStatus and subscribe', () => {
    it('fetches current network status', async () => {
      const status = await networkService.getStatus();
      expect(status.isConnected).toBe(true);
      expect(status.isOffline).toBe(false);
    });

    it('notifies subscribers on network transitions and allows unsubscribing', () => {
      const listener = jest.fn();
      const unsubscribe = networkService.subscribe(listener);

      (NetInfo as any).__triggerChange({
        isConnected: false,
        isInternetReachable: false,
        type: 'none',
      });

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ isOffline: true, isConnected: false })
      );

      unsubscribe();
      listener.mockClear();

      (NetInfo as any).__triggerChange({
        isConnected: true,
        isInternetReachable: true,
        type: 'wifi',
      });

      expect(listener).not.toHaveBeenCalled();
    });
  });
});
