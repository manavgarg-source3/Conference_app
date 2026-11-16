import { useState, useEffect } from 'react';
import { networkService, NetworkStatus } from '../../services/network.service';

export const useNetworkStatus = (): NetworkStatus => {
  const [status, setStatus] = useState<NetworkStatus>({
    isConnected: true,
    isInternetReachable: true,
    isOffline: false,
    connectionType: 'unknown',
  });

  useEffect(() => {
    let mounted = true;

    networkService.getStatus().then((initialStatus) => {
      if (mounted) {
        setStatus(initialStatus);
      }
    });

    const unsubscribe = networkService.subscribe((newStatus) => {
      if (mounted) {
        setStatus(newStatus);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return status;
};
