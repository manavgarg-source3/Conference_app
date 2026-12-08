import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { AuthProvider } from '../features/auth/AuthContext';
import { PermissionProvider } from '../features/auth/PermissionContext';
import { RootNavigator } from '../navigation';
import { OfflineBanner } from '../components';
import { queryClient } from '../services/query-client.service';
import { persistOptions } from '../services/cache-persistence.service';
import { initNetworkMonitoring } from '../services/network.service';
import { AppThemeProvider, useAppTheme } from '../theme';

const AppContent: React.FC = () => {
  const { isDark } = useAppTheme();

  useEffect(() => {
    const unsubscribe = initNetworkMonitoring();
    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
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
          <PermissionProvider>
            <OfflineBanner />
            <RootNavigator />
          </PermissionProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
};

export const App: React.FC = () => (
  <AppThemeProvider>
    <AppContent />
  </AppThemeProvider>
);

export default App;
