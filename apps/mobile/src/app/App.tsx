import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { AuthProvider } from '../features/auth/AuthContext';
import { RootNavigator } from '../navigation';
import { OfflineBanner } from '../components';
import { queryClient } from '../services/query-client.service';
import { persistOptions } from '../services/cache-persistence.service';
import { initNetworkMonitoring } from '../services/network.service';

export const App: React.FC = () => {
  useEffect(() => {
    const unsubscribe = initNetworkMonitoring();
    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
        onSuccess={() => {
          // Cache restored successfully from storage
        }}
        onError={() => {
          // Corrupted or incompatible cache gracefully recovered
        }}
      >
        <AuthProvider>
          <OfflineBanner />
          <RootNavigator />
        </AuthProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
};

export default App;
